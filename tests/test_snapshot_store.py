import tempfile
import unittest
from pathlib import Path

from snapshot_store import get_all_snapshots, get_snapshots, save_snapshot


class SnapshotStoreTests(unittest.TestCase):
    def test_saves_and_reads_channel_history_without_secrets(self):
        with tempfile.TemporaryDirectory() as folder:
            db = Path(folder) / "history.sqlite"
            save_snapshot({
                "channel_id": "UCabc", "channel": "Demo Channel",
                "subscribers": 1234, "views": 5678, "videos": 90,
                "api_key": "must-never-be-stored"
            }, db)
            rows = get_snapshots("UCabc", db)
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["subscribers"], 1234)
            self.assertNotIn("api_key", rows[0])
            self.assertEqual(len(get_all_snapshots(db)), 1)

    def test_hidden_subscribers_are_supported(self):
        with tempfile.TemporaryDirectory() as folder:
            db = Path(folder) / "history.sqlite"
            save_snapshot({
                "channel_id": "UChidden", "channel": "Hidden",
                "subscribers": None, "views": 10, "videos": 2
            }, db)
            self.assertIsNone(get_snapshots("UChidden", db)[0]["subscribers"])


if __name__ == "__main__":
    unittest.main()
