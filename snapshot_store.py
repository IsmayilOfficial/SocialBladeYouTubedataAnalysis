"""Local SQLite storage for collected public channel snapshots."""
from __future__ import annotations

import os
import sqlite3
from contextlib import closing
from pathlib import Path

DEFAULT_DB = Path(os.environ.get("CREATORIQ_DB_PATH", "creatoriq.db"))


def _connect(db_path=None):
    path = Path(db_path) if db_path else DEFAULT_DB
    if str(path.parent) not in {"", "."}:
        path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path)
    connection.row_factory = sqlite3.Row
    connection.execute("""
        CREATE TABLE IF NOT EXISTS channel_snapshots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            channel_id TEXT NOT NULL,
            channel TEXT NOT NULL,
            captured_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
            subscribers INTEGER,
            views INTEGER NOT NULL,
            videos INTEGER NOT NULL
        )
    """)
    connection.execute("CREATE INDEX IF NOT EXISTS idx_snapshots_channel_time ON channel_snapshots(channel_id, captured_at)")
    return connection


def save_snapshot(channel: dict, db_path=None) -> None:
    """Persist one successful live lookup; API keys and descriptions are never stored."""
    with closing(_connect(db_path)) as conn:
        with conn:
            conn.execute(
                """INSERT INTO channel_snapshots
                   (channel_id, channel, subscribers, views, videos)
                   VALUES (?, ?, ?, ?, ?)""",
                (
                    channel["channel_id"],
                    channel["channel"],
                    channel.get("subscribers"),
                    int(channel.get("views", 0)),
                    int(channel.get("videos", 0)),
                ),
            )


def get_snapshots(channel_id: str, db_path=None):
    with closing(_connect(db_path)) as conn:
        rows = conn.execute(
            """SELECT captured_at, channel_id, channel, subscribers, views, videos
               FROM channel_snapshots WHERE channel_id = ?
               ORDER BY captured_at ASC""",
            (channel_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def get_all_snapshots(db_path=None):
    with closing(_connect(db_path)) as conn:
        rows = conn.execute(
            """SELECT captured_at, channel_id, channel, subscribers, views, videos
               FROM channel_snapshots ORDER BY captured_at DESC"""
        ).fetchall()
    return [dict(row) for row in rows]
