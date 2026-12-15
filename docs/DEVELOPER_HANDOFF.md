# CreatorIQ — Developer Handoff

Last reviewed: 2026-12-16

This document is the practical handoff for the next engineer. It explains the current product, architecture, implemented work, development workflow, constraints, and where to continue.

## 1. Product scope

CreatorIQ is a YouTube channel research and public-data analysis workspace. The primary web experience is a React dashboard served by an Express server. It uses the official YouTube Data API v3; it must not scrape YouTube pages or depend on SocialBlade.

The repository also contains a Python/Streamlit analytics application (`app.py`) for imported tabular datasets and a separate live channel lookup path. Treat this as a secondary/legacy application unless product direction explicitly promotes it.

### Non-negotiable data rules

- Use official YouTube Data API v3 responses and user-imported datasets only.
- Never scrape YouTube HTML, bypass access controls, or use SocialBlade as a hidden data source.
- Public counters are lifetime totals unless explicitly described otherwise.
- Never label lifetime views divided by video age as measured daily velocity.
- Never infer private YouTube Analytics data: impressions, CTR, watch time, retention, revenue, audience demographics, unique reach, or traffic sources.
- Hidden likes, comments, or subscriber counts are unavailable, not zero.
- Every derived metric must document its formula, sample size, time window, and limitations.
- Do not invent historical data or forecasts. Browser-local observations begin only when CreatorIQ starts collecting them.
- Do not commit API keys, tokens, cookies, user datasets, or local databases.

## 2. Technology stack

### Main web application
- React 19 + TypeScript 7
- Vite 8 build/dev tooling
- Express 5 server
- Tailwind CSS 4 through the Vite plugin
- lucide-react icons
- Node.js 22 in CI; npm scripts are the canonical entry points

### Python application and data layer
- Python 3.11 in CI
- Streamlit, pandas, Plotly, openpyxl
- requests for official YouTube Data API calls
- SQLite for collected channel snapshots

### Repository automation
- GitHub Actions workflow: `.github/workflows/validate.yml`
- Python standard-library `unittest`
- Node.js built-in test/runtime APIs for HTTP smoke and lightweight stress checks
- TypeScript compiler for strict type-checking

## 3. Repository map

| Path | Responsibility |
|---|---|
| `src/App.tsx` | Main React dashboard, feature panels, client-side analysis and local browser state |
| `src/index.css` | Premium glass styling, responsive layout, dark/light theme tokens |
| `src/main.tsx` | React application bootstrap |
| `server.ts` | Express server, health endpoint, YouTube API proxy/normalization, Vite middleware in development, static hosting in production |
| `youtube_api.py` | Python YouTube Data API client, channel-reference parsing and safe errors |
| `snapshot_store.py` | SQLite channel snapshot persistence |
| `app.py` | Secondary Streamlit dashboard for imported datasets and live lookup |
| `tests/` | Python unit and storage stress tests |
| `qa/` | Browser-independent HTTP smoke and local load checks |
| `docs/` | Developer handoff, QA plan, and roadmap |
| `.github/workflows/validate.yml` | Pull-request and push validation pipeline |
| `package.json` | Web development, build, type-check and QA commands |
| `requirements.txt` | Python dependencies |

## 4. Architecture and data flow

### React web application

1. A user enters a YouTube API key and channel reference in the dashboard.
2. The browser sends the lookup request to the same-origin Express endpoint `POST /api/youtube/channel`.
3. Express validates the request and resolves a channel reference (channel ID, @handle, or supported channel URL).
4. Express calls the official YouTube Data API v3 endpoints as needed: channel details, channel search for name-based lookup, uploads playlist items, and video statistics.
5. The server normalizes the response into a stable channel object and returns it to the browser.
6. The React app derives dashboard insights from the returned public sample and saves explicitly local features in browser storage.

The API key is supplied at runtime. Do not add it to environment defaults, local storage, cookies, database rows, logs, test fixtures, or committed files. The API proxy currently receives the key in the request body and forwards it to Google as a query parameter; avoid logging request bodies or full upstream URLs.

### Python live lookup and snapshots

- `youtube_api.py` parses references and calls the official API with a timeout.
- `snapshot_store.py` persists successful public channel snapshots to SQLite.
- `CREATORIQ_DB_PATH` can select a database path; otherwise the default is `creatoriq.db`.
- Only channel ID/name and public subscriber/view/video totals are stored. API keys and channel descriptions are not part of snapshot rows.

### Browser-local state

Several tools deliberately persist only in the current browser (for example channel history, saved video observations, alerts, goals, calendar items, and drafts). This data is not automatically synced to another browser/device and can be lost when site data is cleared. Keep storage keys versioned and provide migration/clear behavior when changing schemas.

## 5. Implemented product capabilities

The dashboard has grown beyond a basic channel lookup. The following capabilities are represented in the current product and README; preserve their scope and caveats when changing them:

- Channel lookup and public channel overview.
- Recent-upload performance sample (up to the returned recent-video limit).
- Multi-channel competitor comparison.
- Channel snapshot history and period controls.
- Video rankings, relative-view outliers, and video comparison.
- Channel profile/data-coverage checklists.
- Publishing rhythm and upload-day comparisons.
- Title keyword/topic phrase exploration and mutually exclusive title-pattern categories.
- Video title and description drafting labs.
- Milestone goals, local alerts, content calendar, and template-based video ideas.
- Content strategy and transparent public-data channel health heuristic.
- Video growth/performance analysis based on lifetime totals and publication dates.
- Observed video counter changes between locally captured observations.
- CSV/JSON exports and report-building workflows.
- Premium glass presentation with Dark and Light themes.

Historical feature work was delivered through pull requests. Useful reference PRs include:
- [#20 Content Strategy Analyzer](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/20)
- [#21 Channel Health Score](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/21)
- [#22 Smart Content Calendar](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/22)
- [#23 Video Idea Generator](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/23)
- [#29 Video Growth & Performance Analyzer](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/29)
- [#30 Growth History Controls](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/30)
- [#31 Data Coverage & Availability](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/31)
- [#32 Title Pattern Analyzer](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/32)
- [#33 Observed Video Growth](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/33)
- [#34 Title Pattern Accuracy](https://github.com/IsmayilOfficial/SocialBladeYouTubedataAnalysis/pull/34)

PRs #31–#34 were merged to the default branch as of this handoff. Other older open PRs may contain overlapping work; inspect their diffs and status before reusing or closing anything.

## 6. Local development

Requirements:
- Node.js 22 recommended (matches CI)
- npm
- Python 3.11 for Python app/tests
- A YouTube Data API v3 key only when manually exercising live lookup

Install and run the main web app:

```bash
npm install
npm run dev
```

Open the local Vite URL (normally `http://localhost:3000`).

Run the Streamlit application separately:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
streamlit run app.py
```

Build and serve the web app:

```bash
npm run lint
npm run build
npm start
```

## 7. Developer tools and workflow used

The previous implementation workflow used:
- Git and GitHub branches/commits/pull requests for isolated changes and review.
- GitHub repository/API tooling to inspect files, create branches, commit updates, and open PRs.
- GitHub Actions to run repeatable Python and web validation.
- npm scripts, TypeScript compiler, Vite, Python `unittest`, and mocked HTTP responses for validation.
- Official YouTube API responses as the only live data source.

No SocialBlade scraping service, browser scraping tool, private YouTube Analytics integration, or API-key vault was introduced.

Recommended contribution flow:
1. Read this handoff, `docs/QA_PLAN.md`, and `docs/ROADMAP.md`.
2. Inspect current `master`, open PRs, and recent workflow results before editing.
3. Create a focused branch from the current default branch.
4. Keep UI changes responsive and preserve both Dark and Light themes.
5. Add/adjust tests in the same change as implementation.
6. Run `npm run qa` and Python tests locally.
7. Open a PR with scope, screenshots for UI changes, test evidence, data limitations, and rollback notes.
8. Do not merge without the repository owner's explicit instruction.

## 8. Engineering conventions

- Prefer small, composable functions for parsing, normalization, metric calculations, and storage.
- Keep network access behind explicit API client/server boundaries.
- Use request timeouts and actionable errors. Never expose API keys or raw secret-bearing URLs in logs.
- Validate all user-controlled input at the server boundary; client validation is supplementary.
- Keep API quota use visible and conservative. Channel-name search costs more quota than exact IDs/handles.
- Treat optional fields as nullable throughout the UI and exports.
- Label sample sizes and dates wherever metrics are compared.
- Use UTC for stored timestamps and explicitly label display timezone when presenting local dates.
- Version browser storage keys and handle malformed/old stored values defensively.
- Keep accessibility in mind: keyboard operation, visible focus, semantic labels, contrast, reduced motion.
- Do not introduce analytics SDKs, trackers, or third-party data services without explicit product/privacy review.

## 9. Known limitations and risks to understand before extending

- The main React interface and Python Streamlit interface are separate entry points with different state/persistence behavior.
- The React server currently starts with a fixed default port 3000; set `PORT` for automated checks or deployment.
- React dashboard state and historical observations stored in localStorage are browser/device-specific.
- The Python snapshot database is local SQLite; ephemeral hosting disks may reset it and a single local file is not a multi-tenant production data service.
- Recent video analysis is bounded by the API response sample, not a complete channel archive.
- Current public counters do not reveal when within an observation interval views were earned.
- A passing build does not prove the live Google API key, quota, restrictions, or upstream availability are correct.
- This repository has older open PRs; review for conflicts and duplicated features before further work.

## 10. Definition of done

A feature is ready for review only when:
- It has a clear user problem and documented data source.
- Metric formulas and limitations are stated in UI/docs.
- Loading, empty, unavailable, error, and success states are handled.
- It works at desktop and mobile widths and in both themes.
- Unit/integration checks cover normal, edge, and failure cases.
- `npm run qa` and the Python suite pass.
- The PR describes manual checks still required and does not claim unrun tests.
