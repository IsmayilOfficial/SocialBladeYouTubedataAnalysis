"""Small, quota-conscious client for the official YouTube Data API v3."""
from __future__ import annotations

import re
from urllib.parse import urlparse
import requests

BASE_URL = "https://www.googleapis.com/youtube/v3"


class YouTubeAPIError(RuntimeError):
    """A safe, user-displayable YouTube API error."""


def _request(endpoint: str, params: dict, timeout: int = 15) -> dict:
    try:
        response = requests.get(f"{BASE_URL}/{endpoint}", params=params, timeout=timeout)
    except requests.RequestException as exc:
        raise YouTubeAPIError("Could not reach YouTube. Check your internet connection and try again.") from exc
    try:
        payload = response.json()
    except ValueError as exc:
        raise YouTubeAPIError("YouTube returned an unreadable response. Please try again.") from exc
    if not response.ok:
        reason = payload.get("error", {}).get("errors", [{}])[0].get("reason", "")
        message = payload.get("error", {}).get("message", "YouTube API request failed.")
        if reason in {"keyInvalid", "keyExpired"}:
            message = "The API key is invalid or expired. Check your Google Cloud credentials."
        elif reason == "quotaExceeded":
            message = "The YouTube API daily quota has been reached. Try again after the quota resets."
        elif response.status_code == 403:
            message = "The API key lacks access or the YouTube Data API v3 is not enabled for its Google Cloud project."
        raise YouTubeAPIError(message)
    return payload


def _parse_channel_reference(value: str) -> tuple[str, str]:
    """Return (lookup_kind, lookup_value) for channel ID, @handle, or URL."""
    value = value.strip()
    if not value:
        raise YouTubeAPIError("Enter a YouTube channel URL, channel ID, or @handle.")
    if value.startswith("@"):
        return "forHandle", value[1:]
    if "://" in value or value.startswith("www."):
        parsed = urlparse(value if "://" in value else f"https://{value}")
        host = parsed.netloc.lower()
        if not (host.endswith("youtube.com") or host.endswith("youtube-nocookie.com")):
            raise YouTubeAPIError("Please enter a youtube.com channel URL, channel ID, or @handle.")
        parts = [part for part in parsed.path.split("/") if part]
        if not parts:
            raise YouTubeAPIError("That URL does not appear to contain a channel reference.")
        if parts[0] == "channel" and len(parts) > 1:
            return "id", parts[1]
        if parts[0].startswith("@"):
            return "forHandle", parts[0][1:]
        if parts[0] in {"c", "user"} and len(parts) > 1:
            return "forHandle", parts[1]
        raise YouTubeAPIError("Use a channel URL such as youtube.com/@handle or youtube.com/channel/UC…")
    if value.startswith("UC") and re.fullmatch(r"UC[\w-]{20,}", value):
        return "id", value
    return "search", value


def get_channel(reference: str, api_key: str) -> dict:
    """Resolve a channel reference and return its current public channel statistics."""
    if not api_key or not api_key.strip():
        raise YouTubeAPIError("Add your YouTube Data API key in the sidebar first.")
    kind, value = _parse_channel_reference(reference)
    common = {"part": "snippet,statistics,contentDetails", "key": api_key.strip(), "maxResults": 1}
    if kind == "search":
        found = _request("search", {"part": "snippet", "type": "channel", "q": value,
                                    "maxResults": 1, "key": api_key.strip()})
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
