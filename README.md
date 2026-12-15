# CreatorIQ — YouTube Analytics

A modern analytics workspace built from the original SocialBlade YouTube data analysis notebook.

## Included
- Premium dark analytics interface.
- CSV and Excel import with common column-name normalization.
- Subscriber and view trend charts.
- Multi-channel comparison.
- Searchable data explorer and CSV/Excel exports.
- Clearly labelled synthetic sample dataset so the app can be explored without credentials.

## Run locally
```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
streamlit run app.py
```

## Import format
Recommended columns: `date`, `channel`, `subscribers`, `views`, `videos`. Common aliases such as `subscriber_count`, `view_count`, and `video_count` are recognized.

## Data integrity
Sample data is synthetic and explicitly labelled as sample data. This version does not scrape Social Blade: the original notebook's direct request was blocked by Cloudflare (HTTP 1020). A live-data integration should use the official YouTube Data API with a user-provided API key and documented quota handling.

## Project origin
This application modernizes the original Jupyter notebook while retaining its goal: understanding YouTube channel performance.
