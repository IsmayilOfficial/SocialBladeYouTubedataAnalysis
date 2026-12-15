import unittest
from unittest.mock import Mock, patch

import requests

from youtube_api import YouTubeAPIError, _parse_channel_reference, _request, get_channel


VALID_ID = "UC" + "a" * 22


class ChannelReferenceTests(unittest.TestCase):
    def test_channel_id(self):
        self.assertEqual(_parse_channel_reference(VALID_ID), ("id", VALID_ID))

    def test_handle_and_url(self):
        self.assertEqual(_parse_channel_reference("@creator"), ("forHandle", "creator"))
        self.assertEqual(_parse_channel_reference("https://www.youtube.com/@creator/videos"), ("forHandle", "creator"))
        self.assertEqual(_parse_channel_reference("youtube.com/@creator"), ("forHandle", "creator"))
        self.assertEqual(_parse_channel_reference("www.youtube.com/channel/" + VALID_ID), ("id", VALID_ID))
        self.assertEqual(_parse_channel_reference("https://youtube.com/c/CreatorName"), ("search", "CreatorName"))

    def test_rejects_non_youtube_and_spoofed_hosts(self):
        for value in (
            "https://example.com/@creator",
            "https://youtube.com.evil.example/@creator",
            "https://notyoutube.com/@creator",
            "ftp://youtube.com/@creator",
        ):
            with self.subTest(value=value), self.assertRaises(YouTubeAPIError):
                _parse_channel_reference(value)

    def test_rejects_invalid_channel_id_in_url(self):
        with self.assertRaises(YouTubeAPIError):
            _parse_channel_reference("https://youtube.com/channel/UC123")

    def test_requires_api_key(self):
        with self.assertRaises(YouTubeAPIError):
            get_channel("@creator", "")

    def test_rejects_unrecognized_path(self):
        with self.assertRaises(YouTubeAPIError):
            _parse_channel_reference("youtube.com/watch?v=abc")


class APIErrorTests(unittest.TestCase):
    @patch("youtube_api.requests.get")
    def test_403_includes_actionable_reason(self, mocked_get):
        response = Mock()
        response.ok = False
        response.status_code = 403
        response.json.return_value = {
            "error": {
                "message": "API has not been used",
                "errors": [{"reason": "accessNotConfigured"}],
            }
        }
        mocked_get.return_value = response
        with self.assertRaisesRegex(YouTubeAPIError, "not enabled"):
            _request("channels", {})

    @patch("youtube_api.requests.get", side_effect=requests.Timeout)
    def test_network_timeout_has_safe_message(self, _mocked_get):
        with self.assertRaisesRegex(YouTubeAPIError, "Could not reach YouTube"):
            _request("channels", {})

    @patch("youtube_api.requests.get")
    def test_non_json_response_is_reported_safely(self, mocked_get):
        response = Mock()
        response.status_code = 502
        response.json.side_effect = ValueError("not JSON")
        mocked_get.return_value = response
        with self.assertRaisesRegex(YouTubeAPIError, "unreadable response"):
            _request("channels", {})


class ChannelMappingTests(unittest.TestCase):
    @patch("youtube_api._request")
    def test_maps_public_channel_fields(self, mocked_request):
        mocked_request.return_value = {
            "items": [{
                "id": VALID_ID,
                "snippet": {
                    "title": "Example Creator",
                    "description": "Public description",
                    "publishedAt": "2020-01-02T03:04:05Z",
                    "country": "US",
                    "customUrl": "@example",
                    "thumbnails": {"high": {"url": "https://example.test/thumb.jpg"}},
                },
                "statistics": {
                    "subscriberCount": "1234",
                    "viewCount": "56789",
                    "videoCount": "42",
                    "hiddenSubscriberCount": False,
                },
            }]
        }

        channel = get_channel(VALID_ID, "test-key")

        self.assertEqual(channel["channel_id"], VALID_ID)
        self.assertEqual(channel["channel"], "Example Creator")
        self.assertEqual(channel["subscribers"], 1234)
        self.assertEqual(channel["views"], 56789)
        self.assertEqual(channel["videos"], 42)
        self.assertEqual(channel["country"], "US")
        self.assertEqual(channel["thumbnail"], "https://example.test/thumb.jpg")
        self.assertTrue(channel["channel_url"].endswith(VALID_ID))
        mocked_request.assert_called_once()

    @patch("youtube_api._request")
    def test_hidden_subscribers_remain_unavailable(self, mocked_request):
        mocked_request.return_value = {
            "items": [{
                "id": VALID_ID,
                "snippet": {"title": "Hidden Creator"},
                "statistics": {
                    "viewCount": "100",
                    "videoCount": "2",
                    "hiddenSubscriberCount": True,
                },
            }]
        }
        channel = get_channel(VALID_ID, "test-key")
        self.assertIsNone(channel["subscribers"])
        self.assertEqual(channel["views"], 100)

    @patch("youtube_api._request")
    def test_name_search_resolves_channel_then_fetches_details(self, mocked_request):
        mocked_request.side_effect = [
            {"items": [{"id": {"channelId": VALID_ID}}]},
            {"items": [{
                "id": VALID_ID,
                "snippet": {"title": "Search Result"},
                "statistics": {"viewCount": "9", "videoCount": "1"},
            }]},
        ]
        channel = get_channel("Search Result", "test-key")
        self.assertEqual(channel["channel_id"], VALID_ID)
        self.assertEqual(mocked_request.call_count, 2)
        self.assertEqual(mocked_request.call_args.args[0], "channels")


if __name__ == "__main__":
    unittest.main()
