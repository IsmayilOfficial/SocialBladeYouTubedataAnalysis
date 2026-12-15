# CreatorIQ — YouTube Analytics

CreatorIQ is a focused YouTube channel analytics dashboard powered exclusively by the official **YouTube Data API v3**. The old SocialBlade scraping and HTML-inspection workflow has been removed from the web application.

## Developer documentation

- [Developer handoff](docs/DEVELOPER_HANDOFF.md) — architecture, data flow, existing features, tools, setup, engineering rules, and continuation guidance.
- [QA plan](docs/QA_PLAN.md) — automated checks, manual release checklist, security/privacy, accessibility, compatibility, and stress testing.
- [Future roadmap](docs/ROADMAP.md) — proposed work organized into implementation sprints.

## Quality checks

```bash
npm run qa                 # Type-check, production build, HTTP smoke, and local stress regression
npm run qa:python          # Python compile checks and unit/storage stress tests (after pip install -r requirements.txt)
```

The HTTP stress check is intentionally local and bounded; it does not load-test YouTube or claim production capacity.

## Features
- Bring your own YouTube Data API v3 key; each user enters their own key at runtime.
- Search channels by name, @handle, channel ID, or YouTube channel URL.
- Channel overview: subscribers (when public), lifetime views, video count, average lifetime views per upload, country, channel creation date, and channel metadata.
- Recent video performance for up to the latest 25 uploads: views, likes, comments, average views, average likes, average comments, and recent engagement rate.
- Relative views comparison for recent uploads.
- Competitor intelligence: compare 2–5 public channels by subscriber count, lifetime views, video count, average views across up to 25 recent uploads, recent engagement, and latest upload date.
- Historical growth tracking using browser-local snapshots for subscribers, lifetime views, and video totals.
- Top-performing recent video ranking based on public views, including per-video engagement where available.
- Expanded recent video analysis to up to 25 latest uploads.
- Responsive, premium glass dashboard UI with Dark and Light themes.

## Run locally
```bash
npm install
npm run dev
``
Open the local URL shown by Vite (normally http://localhost:3000).

For a production build:
```bash
npm run lint
npm run build
npm start
``

## Set up your YouTube API key
1. Open [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Select or create a Google Cloud project.
3. Enable **YouTube Data API v3** in API Library.
4. Create an API key and restrict it to YouTube Data API v3 where practical.
5. Open CreatorIQ, paste the key into **Your YouTube API key**, enter a channel reference, and click **Analyze channel**.

The key is held in the browser page's React state and sent to the server only for the lookup. It is not written to local storage, cookies, a database, logs, or the Git repository. Reloading the page clears the key. Never commit API keys or send them in public issues.

## Statistics and limitations
- Channel totals come from YouTube's public channel statistics.
- Recent video metrics cover up to the latest 25 uploads returned by the channel's uploads playlist.
- Likes and comments can be unavailable when the channel or video disables/hides them.
- Subscriber counts may be hidden by the channel owner.
- YouTube Data API v3 does not provide historical daily subscriber or view totals. The dashboard does not invent historical trends or forecasts.
- Channel-name search uses the YouTube Search endpoint, which consumes more quota than lookup by @handle or channel ID. Prefer an exact @handle or channel URL when possible.
- API quota and availability are controlled by Google Cloud and the key owner's project.

## Security notes
- Keep API keys private. If a key was exposed in a screenshot, chat, or public repository, revoke it and create a replacement.
- Restrict the key to YouTube Data API v3 and, for deployed applications, configure suitable application restrictions for your hosting setup.

## Request handling and interface
- The browser and server safely handle empty or non-JSON responses instead of calling `response.json()` blindly.
- Lookup errors show actionable messages for HTTP failures, empty responses, invalid upstream payloads, and timeouts.
- The interface uses a responsive frosted-glass layout with Dark and Light appearance modes.

## Competitor comparison
- Enter 2–5 channel references separated by commas or new lines in the Competitor Intelligence section.
- Exact `@handles` and channel IDs are preferred; channel-name search uses additional YouTube API quota.
- Requests are processed sequentially to avoid sending a burst of API requests.
- The comparison is a current snapshot. It does not claim subscriber growth rates because YouTube Data API v3 does not provide historical daily channel totals. Historical growth comparisons will require CreatorIQ to collect and retain snapshots over time.

## Historical growth tracking
- Every successful channel lookup, including competitor lookups, records a timestamped snapshot of public subscriber count (when visible), lifetime views, and video count.
- Snapshots are stored in the current browser's local storage, not on the server. The API key is never included.
- The history charts become meaningful after at least two lookups of the same channel at different times.
- History starts when the user begins using CreatorIQ; it cannot recreate historical statistics from before the first saved snapshot.
- Each channel retains up to 180 snapshots in that browser. Clearing browser site data or changing browsers/devices removes or separates this local history.

## Video intelligence
- CreatorIQ requests up to 25 latest uploads and ranks the five highest-viewed videos within that recent set.
- The ranking includes views and a simple public engagement ratio ((likes + comments) / views) when the relevant statistics are available.
- This is not an all-time channel ranking and does not provide private YouTube Analytics metrics such as watch time, revenue, or audience demographics.


## Exporting reports
- After analyzing a channel, use **Export CSV** to download a spreadsheet-friendly report containing the current channel totals, saved browser-local snapshots, and up to 25 recent video records.
- Use **Export JSON** to download the complete structured channel response together with the saved snapshot history and export timestamp.
- Exports are generated locally in the browser. They do not include the API key.

## Channel Profile Checklist
- Reviews four public channel metadata fields returned by YouTube: description, custom URL, thumbnail, and country.
- Shows whether each field is available and the public description character count when present.
- The availability count is a metadata checklist only. It is not an SEO score, brand-quality assessment, or prediction of channel performance.
- A missing field may be intentionally omitted by the channel owner or unavailable in the public response.


## Channel performance signals
- Compares average views across the latest returned uploads with the channel's lifetime views-per-upload baseline.
- Reports the observed public engagement ratio when required metrics are available.
- Estimates the average interval between publication dates in the recent-video sample.
- After multiple local snapshots, shows the change in lifetime views since the first saved snapshot.
- These are descriptive calculations, not predictions, official YouTube scores, or industry benchmarks.

## Recent title topic patterns
- Extracts recurring words from the titles of the latest returned public uploads.
- Shows repeated terms, frequency, and average views among matching uploads.
- Terms must appear in at least two recent titles; common filler words are excluded.
- This is a lightweight title-keyword exploration, not semantic topic classification, transcript analysis, or causal performance advice.


## Publishing rhythm
- Summarizes the median gap between consecutive dated uploads and the age of the latest upload.
- Displays monthly upload counts for the last six calendar months and links to the five latest dated uploads.
- Uses only the recent upload sample returned by YouTube (up to 25 videos); months with no returned uploads display zero and do not imply a complete archive.
- The metrics describe observed publishing activity and are not a recommended or predicted upload schedule.


## Upload-day performance comparison
- Groups recent dated uploads by weekday and displays the sample count and average public views for each day.
- Highlights the highest average only among weekdays with at least two videos in the returned sample.
- Uses UTC publication dates for consistent grouping; the recent sample is limited to up to 25 uploads.
- This is descriptive, not a recommendation or proof that a weekday causes better performance. Small samples and video age can affect averages.


## Video Comparison Studio
- Select two to four videos from the currently returned recent upload sample to compare side by side.
- Compare public views, likes, comments, publication dates, and the observed engagement ratio where metrics are available.
- View share is calculated only across the selected videos, not against the channel's total views.
- The panel defaults to the first two returned uploads and lets you change the selection; it does not make additional API requests.
- Metrics are current public lifetime counts and are not adjusted for video age. The sample is limited to up to 25 recent uploads; this is not an all-time channel comparison.


## Video View Outlier Insights
- Calculates the median public view count across the currently returned recent uploads and highlights the three highest and lowest relative view counts.
- Shows how many sampled videos are at least 1.5 times, or at most half, of the sample median.
- Requires at least three recent uploads and a non-zero median to show relative comparisons.
- Uses current public lifetime views and does not adjust for video age, topic, format, impressions, or promotion. These are descriptive signals, not quality judgments or causal explanations.


## Video Title Lab
- Provides an interactive title draft field with a live character counter and a simple YouTube-style text preview.
- Checks the 100-character title limit, word count, hashtag count, and repeated punctuation patterns.
- The title is analyzed locally in the browser and does not trigger an API request or change a published video.
- The preview is illustrative. These drafting checks are not ranking factors, SEO guarantees, or predictions of views.


## Video Description Lab
- Includes a multiline description editor with a live character counter using YouTube's 5,000-character description limit.
- Counts words, paragraphs, links, and hashtags, and checks for basic paragraph structure and common call-to-action wording.
- Saves the draft in the current browser's local storage so it remains available after a reload on that browser.
- Copy and clear controls operate locally. Draft text is not sent to the CreatorIQ server or YouTube and does not modify published videos.
- These are lightweight writing aids, not SEO scores, ranking signals, or predictions of views.


## Channel Milestone Tracker
- Lets viewers set personal targets for public subscriber totals, lifetime channel views, and published video count.
- Shows current totals, progress percentage, remaining amount, and a reached state when a target is met.
- Stores goals locally in the browser and isolates them by channel ID. Goals are not uploaded or shared.
- Handles channels with hidden subscriber counts without fabricating a value; view and video totals remain available from the public channel response.
- Uses the latest returned totals only. It does not forecast growth or estimate goal completion dates.


## Engagement Breakdown Analyzer
- Calculates weighted public likes and comments per 1,000 views across the latest returned uploads.
- Ranks up to five videos by combined likes and comments per 1,000 views when both public counts are available.
- Uses separate eligible samples for likes and comments; hidden metrics are excluded rather than treated as zero.
- Rates use current public lifetime counts, do not adjust for video age or impressions, and are not private YouTube Analytics engagement metrics or predictions.


## Content Strategy Analyzer
- Extracts repeated two- and three-word phrases from titles in the latest public upload sample.
- Compares each phrase group's median lifetime views with the median across the full returned sample.
- Shows public likes-plus-comments per 1,000 views only where both counts are visible.
- Links back to matching uploads so each observation can be checked against its source videos.
- Phrase comparisons require at least two matching uploads. They are exploratory title-based signals, not semantic topic analysis, search-demand estimates, causal conclusions, or forecasts. Views are lifetime totals and are not adjusted for video age.


## Channel Health Score
- Adds a transparent 0–100 CreatorIQ public-data readiness indicator.
- Breaks the score into recent activity, publishing consistency, public profile completeness, engagement data visibility, and locally saved historical tracking.
- Shows category-level point contributions and the largest available improvement opportunity.
- Uses only public channel/video fields and saved snapshots; no additional YouTube API calls.
- This is a documented product heuristic, not an official YouTube metric, creator-quality rating, or growth prediction. Hidden interaction counts are treated as unavailable.


## Video Growth & Performance Analyzer
- Calculates lifetime views per elapsed day for recent videos with valid upload dates.
- Shows sample median and mean rates and ranks the highest and lowest age-adjusted rates.
- Uses only public video counts and upload dates already loaded for the channel.
- This is a lifetime-average rate, not measured daily view velocity, a forecast, or private YouTube Analytics data.

## Smart Content Calendar
- Add, edit, and delete content ideas or planned uploads with a date, format (long-form, Shorts, or Live), status, and private notes.
- Browse a month grid, select a day, see its planned items, and review the next upcoming ideas and uploads.
- Calendar items are saved in the current browser's local storage. They are not synced across devices, sent to CreatorIQ, or published/scheduled on YouTube.
- The calendar is a planning workspace and does not imply access to YouTube Studio scheduling or private channel analytics.


## Video Idea Generator
- Generate title concepts for long-form videos, Shorts, and live streams using selectable educational, story, challenge, or curiosity angles.
- Topic suggestions are derived from recurring words in the recent public video-title sample already loaded by the app.
- Copy a title or save it as an Idea in the Smart Content Calendar (default target date: seven days ahead).
- The generator is template-based and runs locally; it is not a generative AI service and does not query search volume, transcripts, audience demographics, or private YouTube Analytics.


## Channel growth history controls
- Filter browser-local channel snapshots to the last 7, 30, or 90 days, or view all saved history.
- Compare the earliest and latest saved snapshot in the selected period for subscriber, lifetime-view, and published-video changes.
- Export the channel's complete saved snapshot history as CSV from the browser.
- Period changes are differences between saved lookup snapshots, not daily growth rates or forecasts. The history remains local to the current browser and is not uploaded.


## Data Coverage & Availability
- Shows the number of recent videos returned and the count of available upload dates, public likes, and public comments in that sample.
- Shows whether the public subscriber count is available and how many optional public profile fields are populated.
- Displays the number of channel-history snapshots saved locally in the current browser.
- Missing or restricted fields are identified as unavailable, not treated as zero. Coverage describes the returned sample and does not imply access to private YouTube Analytics.


## Title Pattern Analyzer
- Groups the latest returned uploads into mutually exclusive title-structure categories: question marks, numbers, brackets/parentheses, colon/dash, and no detected marker.
- Compares each group's median public lifetime views with the median across the full returned recent-video sample, showing the group size and suppressing comparisons for groups with fewer than two videos.
- Uses only titles and public view counts already loaded by the app; it makes no additional YouTube API requests.
- Results are descriptive observations, not evidence that a title structure causes more views. They are not adjusted for video age, topic, format, impressions, or promotion, and the sample is limited to up to 25 recent uploads.


## Observed Video Growth
- Saves public view, like, and comment counters for each recent video after successful channel and competitor lookups, using a separate browser-local history store.
- Compares the two latest observations for each video and reports the actual elapsed interval, view-count difference, and average views per day over that observed interval when available.
- Keeps up to 50 observations per video in the current browser and offers a CSV export of saved video observations.
- The tracker starts when CreatorIQ first captures a video; it cannot reconstruct prior daily counts, private YouTube Analytics, or changes while no snapshots are being collected. It only tracks videos returned in the recent-upload sample.
