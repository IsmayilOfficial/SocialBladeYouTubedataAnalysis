# CreatorIQ — YouTube Analytics

A premium analytics workspace modernized from the original SocialBlade YouTube data analysis notebook.

## Features
- Dark and Light themes.
- Subscriber and view trend charts from imported history.
- Multi-channel comparison and a searchable data explorer.
- CSV and Excel imports and exports.
- Live public channel lookup through the official YouTube Data API v3.
- Channel lookup by channel name, @handle, channel ID, or YouTube channel URL.
- Clearly labelled synthetic sample data for exploring the dashboard without credentials.

## Run locally
```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
streamlit run app.py
```

## Live YouTube lookup
The web app includes a **Your YouTube API key** field. Every visitor can paste their own key and look up a public channel using its name, `@handle`, channel ID, or YouTube URL. The key stays in page memory, is sent only to the server for the lookup, is not written to disk or logged, and is not stored in the repository. It is cleared when the page is reloaded.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. Enable **YouTube Data API v3** for that project.
3. Create an API key. Restrict it to the YouTube Data API where practical.
4. Start CreatorIQ, open **Live channel lookup**, and enter the key in the password field in the sidebar.
5. Search using a channel name, `@handle`, channel ID, or supported YouTube channel URL.

The key is entered at runtime and is not stored in the repository. Never commit API keys to Git.

## Import format
Recommended columns: `date`, `channel`, `subscribers`, `views`, and `videos`. Common aliases such as `subscriber_count`, `view_count`, and `video_count` are recognized.

## Important data notes
- Sample data is synthetic and explicitly labelled as sample data.
- Live API lookups return current public channel totals. Each successful lookup is saved to a local SQLite database, so repeated visits build a history of snapshots and trend charts. The YouTube Data API itself does not provide historical daily totals.
- The SQLite database is created locally as `creatoriq.db` and is excluded from Git. Set `CREATORIQ_DB_PATH` to choose another path. Temporary hosting filesystems may be reset during redeployment.
- This app does not scrape Social Blade. The original notebook's direct request was blocked by Cloudflare (HTTP 1020).
- Subscriber counts may be hidden by a channel owner; in that case the app displays **Hidden**.

## Validation
GitHub Actions compiles the app and runs unit tests for YouTube channel reference parsing and API key validation.

## Project origin
CreatorIQ preserves the original project's goal—understanding YouTube channel performance—while turning the notebook experiment into an interactive application.
