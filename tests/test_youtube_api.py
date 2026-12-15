import unittest
from unittest.mock import patch

from youtube_api import YouTubeAPIError, _parse_channel_reference, get_channel


class ChannelReferenceTests(unittest.TestCase):
    def test_channel_id(self):
        self.assertEqual(_parse_channel_reference("UC" + "a" * 22), ("id", "UC" + "a" * 22))

    def test_handle_and_url(self):
        self.assertEqual(_parse_channel_reference("@creator"), ("forHandle", "creator"))
        self.assertEqual(_parse_channel_reference("https://www.youtube.com/@creator/videos"), ("forHandle", "creator"))
        self.assertEqual(_parse_channel_reference("https://youtube.com/channel/UC123"), ("id", "UC123"))
        self.assertEqual(_parse_channel_reference("https://youtube.com/c/CreatorName"), ("search", "CreatorName"))

    def test_rejects_non_youtube_url(self):
        with self.assertRaises(YouTubeAPIError):
            _parse_channel_reference("https://example.com/@creator")

    def test_requires_api_key(self):
        with self.assertRaises(YouTubeAPIError):
            get_channel("@creator", "")


if __name__ == "__main__":
    unittest.main()
