import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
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

    def test_channel_histories_are_isolated(self):
        with tempfile.TemporaryDirectory() as folder:
            db = Path(folder) / "history.sqlite"
            save_snapshot({"channel_id": "UCone", "channel": "One", "views": 10, "videos": 1}, db)
            save_snapshot({"channel_id": "UCtwo", "channel": "Two", "views": 20, "videos": 2}, db)
            self.assertEqual(len(get_snapshots("UCone", db)), 1)
            self.assertEqual(get_snapshots("UCtwo", db)[0]["views"], 20)

    def test_concurrent_writes_are_not_lost(self):
        with tempfile.TemporaryDirectory() as folder:
            db = Path(folder) / "concurrent.sqlite"

            def write_snapshot(index):
                save_snapshot({
                    "channel_id": "UCstress",
                    "channel": "Stress Test",
                    "subscribers": index,
                    "views": index * 10,
                    "videos": index % 50,
                }, db)

            with ThreadPoolExecutor(max_workers=8) as pool:
                list(pool.map(write_snapshot, range(160)))

            rows = get_snapshots("UCstress", db)
            self.assertEqual(len(rows), 160)
            self.assertEqual({row["views"] for row in rows}, {index * 10 for index in range(160)})


if __name__ == "__main__":
    unittest.main()
