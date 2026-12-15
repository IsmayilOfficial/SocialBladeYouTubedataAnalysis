# CreatorIQ — Quality Assurance Plan

This plan separates automated checks, manual product QA, security/privacy review, compatibility, performance, and stress testing. A green CI run is necessary but not a substitute for manual verification against YouTube and real browsers.

## 1. QA levels

| Level | Purpose | Automation |
|---|---|---|
| Static/type checks | Catch syntax, type, and build regressions | CI |
| Unit tests | Verify parsing, error mapping, calculations, and storage behavior | CI |
| HTTP smoke tests | Verify local server health and request validation | CI |
| Lightweight stress tests | Detect local health-route instability under concurrent requests | CI |
| Integration tests | Verify YouTube API response normalization without spending quota | Add mocked fixtures incrementally |
| Manual functional QA | Verify real UI workflows, themes, exports, and browser storage | Release checklist |
| Security/privacy QA | Verify key handling, input validation, secret-free logs/storage | Release checklist + future automation |
| Browser/device QA | Responsive and cross-browser behavior | Release checklist |
| Production load/soak | Real deployment behavior, memory, latency, rate limits | Staging/release process |

## 2. Automated commands

```bash
# Complete local web QA: type check, production build, HTTP smoke, local stress
npm run qa

# Individual web checks
npm run lint
npm run build
npm run qa:smoke
npm run qa:stress

# Python checks
python -m compileall -q app.py youtube_api.py snapshot_store.py tests
python -m unittest discover -s tests -v

# Python Streamlit launch (manual UI test)
streamlit run app.py
```

The smoke and stress scripts start a local server and use only the local `/api/health` and validation paths. They do not call YouTube, require an API key, measure production capacity, or validate external network performance.

## 3. Automated test coverage

### Python unit tests
- Channel ID, @handle, and supported URL parsing.
- Rejection of spoofed hosts, invalid schemes, unsupported paths, and malformed channel IDs.
- Missing API key behavior.
- Successful response mapping, hidden subscriber handling, and search-to-channel resolution using mocked responses.
- HTTP error translation and timeout handling.
- Snapshot persistence, channel isolation, optional subscribers, and secret exclusion.
- Concurrent SQLite writes with temporary databases.

### Web checks
- TypeScript strict type-check.
- Vite production build.
- HTTP health endpoint response.
- Missing API key and invalid request payload rejection.
- Invalid channel reference rejection before any upstream call.
- Concurrent local health requests with status/latency summary and a conservative failure threshold.

## 4. Manual functional QA checklist

Run this checklist before a release or major UI change.

### Channel lookup
- [ ] Lookup by exact channel ID.
- [ ] Lookup by @handle.
- [ ] Lookup by full YouTube channel URL.
- [ ] Lookup by channel name and verify the result is the intended channel.
- [ ] Empty input and whitespace-only input show helpful validation.
- [ ] Missing/invalid API key shows a safe actionable error.
- [ ] No-result channel shows a clear empty state.
- [ ] API quota/403, timeout, offline, and malformed upstream responses show useful errors.
- [ ] Hidden subscriber count is shown as unavailable, not zero.

### Dashboard and analytics
- [ ] Verify channel totals against the public YouTube channel response.
- [ ] Verify recent-video sample size and newest-first ordering.
- [ ] Check videos with hidden likes/comments.
- [ ] Verify all ratios and per-day calculations against hand-calculated examples.
- [ ] Check zero views, zero videos, missing publication date, and empty upload sample.
- [ ] Verify each comparison shows its sample size and does not overstate causality.
- [ ] Verify observed-growth calculations use the actual time between stored observations.
- [ ] Confirm no panel implies access to private YouTube Analytics.

### Local state and exports
- [ ] Repeat a channel lookup and verify the history adds a new observation.
- [ ] Reload the browser and confirm intended local features persist.
- [ ] Clear site data and verify the app recovers gracefully from missing state.
- [ ] Test malformed/old localStorage values and ensure the UI does not crash.
- [ ] Export CSV and JSON; open them in a spreadsheet/editor and check headers, encoding, line breaks, nulls, and timestamps.
- [ ] Confirm exports never contain the API key.
- [ ] Verify data for one channel does not appear in another channel's history/goals.

### Visual and accessibility
- [ ] Check Dark and Light themes on every major panel.
- [ ] Check mobile, tablet, and desktop widths.
- [ ] Check no horizontal overflow, clipped dialogs, or inaccessible controls.
- [ ] Complete key workflows using keyboard only.
- [ ] Confirm focus indicators, labels, contrast, and readable error messages.
- [ ] Check reduced-motion preferences and avoid excessive animation.
- [ ] Verify loading, empty, error, and success states.

### Python/Streamlit application
- [ ] Launch `streamlit run app.py`.
- [ ] Import valid CSV and XLSX files.
- [ ] Import empty, malformed, duplicate-row, and missing-column files.
- [ ] Check date parsing, null metrics, and large numeric values.
- [ ] Verify charts, filters, comparison, and CSV/XLSX exports.
- [ ] Test live lookup with a restricted test API key and confirm snapshots persist.
- [ ] Restart the app and confirm the configured SQLite path behaves as expected.

## 5. Security and privacy QA

- [ ] Search repository and build artifacts for accidental API keys/tokens before release.
- [ ] Verify no API key is stored in localStorage, cookies, SQLite, exports, or logs.
- [ ] Inspect browser network requests and confirm the key is sent only to the intended same-origin lookup endpoint and official Google API.
- [ ] Confirm server request bodies and upstream query strings are never logged.
- [ ] Test oversized JSON bodies and invalid data types.
- [ ] Test hostile URLs, user-info URL tricks, unsupported schemes, and spoofed YouTube domains.
- [ ] Confirm CORS and deployment headers are deliberately configured for the target hosting environment.
- [ ] Review dependency advisories and update dependencies in a separate, tested change.
- [ ] Confirm imported CSV/XLSX content is treated as data, not executed as HTML/script.
- [ ] Confirm sample data is visibly labeled as synthetic.

## 6. Performance and stress testing

### CI lightweight stress test
The included stress test sends 500 concurrent/overlapping requests to the local health endpoint in controlled batches. It is a regression smoke test, not a benchmark or production capacity claim. It should fail on non-2xx responses or an excessive local p95 latency.

### Recommended staging tests
Run only against an isolated staging deployment:
- 1, 5, 10, 25, then 50 concurrent users.
- 5–15 minute steady-state soak.
- Repeated channel lookups with a test API key while monitoring quota consumption.
- Large imported CSV/XLSX files at expected product limits.
- Repeated localStorage save/load and large export scenarios.
- Observe p50/p95/p99 latency, error rate, CPU, memory, event-loop delay, and restart behavior.
- Verify rate limiting and abuse controls before exposing public endpoints.

Never run an uncontrolled stress test against YouTube's API or a third-party production service. Mock upstream calls for load testing the application server. Respect Google's quota and API terms.

## 7. Release gates

A release candidate should satisfy all of the following:
1. All GitHub Actions jobs pass on the exact commit being released.
2. Python unit and concurrent storage tests pass.
3. Type-check, production build, HTTP smoke, and local stress checks pass.
4. Manual checklist is completed on supported browsers and screen sizes.
5. API-key and privacy review is complete.
6. Known issues, limitations, rollback plan, and test evidence are recorded in the release/PR notes.

## 8. Future QA investments

Recommended next QA increments:
- Add a dedicated browser E2E framework (Playwright) for channel lookup UI, theme switching, local history, calendar, and exports.
- Add React component tests for metric edge cases and empty/error states.
- Add fixture-driven Express integration tests for successful YouTube payloads, quota errors, timeouts, and malformed JSON.
- Add accessibility automation (axe) and keyboard-navigation regression tests.
- Add coverage reporting and a modest coverage threshold after baseline coverage is measured.
- Add dependency and secret scanning in GitHub Actions.
- Add a staging-only k6 or autocannon profile once deployment limits and rate policies are documented.
