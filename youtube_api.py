"""Small, quota-conscious client for the official YouTube Data API v3."""
from __future__ import annotations

import re
from urllib.parse import urlparse

import requests

BASE_URL = "https://www.googleapis.com/youtube/v3"
YOUTUBE_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"}
CHANNEL_ID_RE = re.compile(r"UC[\w-]{20,}\Z")


class YouTubeAPIError(RuntimeError):
    """A safe, user-displayable YouTube API error."""


def _request(endpoint: str, params: dict, timeout: int = 15) -> dict:
    try:
        response = requests.get(f"{BASE_URL}/{endpoint}", params=params, timeout=timeout)
    except requests.RequestException as exc:
        raise YouTubeAPIError(
            "Could not reach YouTube. Check your internet connection and try again."
        ) from exc

    try:
        payload = response.json()
    except ValueError as exc:
        raise YouTubeAPIError(
            f"YouTube returned an unreadable response (HTTP {response.status_code})."
        ) from exc

    if not response.ok:
        error = payload.get("error") or {}
        errors = error.get("errors") or []
        reason = errors[0].get("reason", "") if errors and isinstance(errors[0], dict) else ""
        message = error.get("message") or "YouTube API request failed."
        messages = {
            "keyInvalid": "The API key is invalid. Create or select a valid key in Google Cloud.",
            "keyExpired": "The API key has expired. Create a replacement key in Google Cloud.",
            "quotaExceeded": "The YouTube API daily quota has been reached. Try again after the quota resets.",
            "dailyLimitExceeded": "The YouTube API daily quota has been reached. Try again after the quota resets.",
            "accessNotConfigured": "YouTube Data API v3 is not enabled for this Google Cloud project.",
            "ipRefererBlocked": "This API key is restricted to a different IP address or HTTP referrer. Review its key restrictions in Google Cloud.",
            "API_KEY_SERVICE_BLOCKED": "This API key is not allowed to use YouTube Data API v3. Review API restrictions in Google Cloud.",
            "forbidden": "YouTube denied this request. Check API enablement, key restrictions, and project access.",
        }
        if reason in messages:
            message = messages[reason]
        elif response.status_code == 403:
            message = (
                f"YouTube denied the request (403; reason: {reason or 'not supplied'}). "
                "Check that YouTube Data API v3 is enabled and that this key's API and "
                "application restrictions allow this request."
            )
        elif response.status_code == 400:
            message = f"YouTube rejected the request (400; reason: {reason or 'not supplied'}): {message}"
        else:
            message = f"YouTube API request failed (HTTP {response.status_code}; reason: {reason or 'not supplied'}): {message}"
        raise YouTubeAPIError(message)

    return payload


def _parse_channel_reference(value: str) -> tuple[str, str]:
    """Return (lookup_kind, lookup_value) for channel ID, @handle, name, or URL."""
    value = value.strip()
    if not value:
        raise YouTubeAPIError("Enter a YouTube channel URL, channel ID, or @handle.")

    if value.startswith("@"):
        handle = value[1:].strip()
        if not handle:
            raise YouTubeAPIError("Enter a non-empty YouTube @handle.")
        return "forHandle", handle

    # Accept normal pasted URLs even when the browser omitted https://.
    candidate = value
    if "://" not in candidate and (
        candidate.lower().startswith("youtube.com/")
        or candidate.lower().startswith("www.youtube.com/")
        or candidate.lower().startswith("m.youtube.com/")
        or candidate.lower().startswith("youtube-nocookie.com/")
        or candidate.lower().startswith("www.youtube-nocookie.com/")
    ):
        candidate = "https://" + candidate

    if "://" in candidate:
        parsed = urlparse(candidate)
        host = (parsed.hostname or "").lower()
        if parsed.scheme not in {"http", "https"} or host not in YOUTUBE_HOSTS or parsed.username or parsed.password:
            raise YouTubeAPIError("Please enter a valid youtube.com channel URL, channel ID, or @handle.")
        parts = [part for part in parsed.path.split("/") if part]
        if not parts:
            raise YouTubeAPIError("That YouTube URL does not contain a channel reference.")
        if parts[0] == "channel" and len(parts) > 1:
            channel_id = parts[1]
            if not CHANNEL_ID_RE.fullmatch(channel_id):
                raise YouTubeAPIError("That channel URL contains an invalid channel ID.")
            return "id", channel_id
        if parts[0].startswith("@") and len(parts[0]) > 1:
            return "forHandle", parts[0][1:]
        if parts[0] in {"c", "user"} and len(parts) > 1:
            return "search", parts[1]
        raise YouTubeAPIError(
            "Use a channel URL such as youtube.com/@handle or youtube.com/channel/UC…"
        )

    if CHANNEL_ID_RE.fullmatch(value):
        return "id", value
    if "/" in value or "://" in value:
        raise YouTubeAPIError("That does not look like a channel name, channel ID, or supported YouTube URL.")
    return "search", value


def get_channel(reference: str, api_key: str) -> dict:
    """Resolve a channel reference and return its current public channel statistics."""
    if not api_key or not api_key.strip():
        raise YouTubeAPIError("Add your YouTube Data API key in the sidebar first.")

    kind, value = _parse_channel_reference(reference)
    common = {"part": "snippet,statistics,contentDetails", "key": api_key.strip(), "maxResults": 1}
    if kind == "search":
        found = _request(
            "search",
            {"part": "snippet", "type": "channel", "q": value, "maxResults": 1, "key": api_key.strip()},
        )
        items = found.get("items", [])
        if not items:
            raise YouTubeAPIError(f"No channel found for “{value}”. Try its exact channel URL or ID.")
        channel_id = items[0].get("id", {}).get("channelId")
        if not channel_id:
            raise YouTubeAPIError("YouTube search did not return a channel ID.")
        params = {**common, "id": channel_id}
    elif kind == "forHandle":
        params = {**common, "forHandle": value}
    else:
        params = {**common, "id": value}

    payload = _request("channels", params)
    items = payload.get("items", [])
    if not items:
        raise YouTubeAPIError("Channel not found, or its details are unavailable.")

    item = items[0]
    snippet = item.get("snippet", {})
    stats = item.get("statistics", {})
    return {
        "channel_id": item.get("id", ""),
        "channel": snippet.get("title", "Unknown channel"),
        "description": snippet.get("description", ""),
        "published_at": snippet.get("publishedAt", ""),
        "country": snippet.get("country", "Not provided"),
        "custom_url": snippet.get("customUrl", ""),
        "subscribers": int(stats["subscriberCount"]) if stats.get("subscriberCount") else None,
        "views": int(stats.get("viewCount", 0)),
        "videos": int(stats.get("videoCount", 0)),
        "subscribers_hidden": stats.get("hiddenSubscriberCount", False),
        "thumbnail": snippet.get("thumbnails", {}).get("high", {}).get("url")
        or snippet.get("thumbnails", {}).get("default", {}).get("url"),
        "channel_url": f"https://www.youtube.com/channel/{item.get('id', '')}",
    }
