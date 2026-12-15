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


if __name__ == "__main__":
    unittest.main()
