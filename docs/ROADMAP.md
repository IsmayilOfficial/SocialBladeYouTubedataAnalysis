# CreatorIQ — Future Roadmap

This roadmap is a proposal for future implementation. It is intentionally sequenced around reliability and trustworthy data before adding more analytics panels. It is not a promise that every item is already implemented.

## Product principles

1. Trustworthy public data before more metrics.
2. Make every calculation explainable and reproducible.
3. Preserve the premium glass UI, responsive behavior, and Dark/Light themes.
4. Keep API quota use conservative and visible.
5. Never simulate private YouTube Analytics or infer unavailable metrics.
6. Prefer secure, maintainable foundations over feature count.

## Sprint 0 — Handover and quality foundation (current)

- [x] Document architecture, existing capabilities, developer workflow, and constraints.
- [x] Define manual, automated, security, accessibility, and stress QA plans.
- [x] Add repeatable HTTP smoke and lightweight stress scripts.
- [x] Expand Python tests and concurrent SQLite coverage.
- [x] Run all checks in GitHub Actions.
- [ ] Add browser-driven E2E coverage in a later sprint.

## Sprint 1 — Testability and application boundaries

- Extract server request parsing and response normalization into small testable modules.
- Add fixture-based tests for YouTube channel, playlist, and video-statistics responses.
- Add React component tests for key metric cards, empty states, and error states.
- Add schema/version guards for localStorage data and migrations.
- Add a central metric definitions/reference page in the product.

## Sprint 2 — Reliability and security

- Add structured request IDs and safe server-side operational logs (never log API keys or full query URLs).
- Add configurable request rate limits and payload limits appropriate to deployment.
- Add safe retry/backoff only for transient upstream errors; do not retry quota/authorization failures.
- Add security headers and explicit deployment CORS/origin policy.
- Add dependency review, secret scanning, and automated vulnerability checks.
- Document backup/restore and persistence expectations for SQLite deployments.

## Sprint 3 — Better creator workflows

- Improve saved channel/watchlist management with explicit refresh actions and clear data freshness timestamps.
- Add saved report presets and reproducible report metadata (filters, date ranges, sample size).
- Add side-by-side video comparison history using observed snapshots only.
- Improve CSV/JSON export validation and offer a documented export schema.
- Add opt-in user-controlled backup/import for browser-local workspaces.

## Sprint 4 — Analytics clarity

- Add confidence/sample-size labels and explanatory tooltips consistently.
- Add time-window-aware comparisons only when snapshots support the exact interval.
- Separate lifetime-average rates from measured interval changes in naming and UI.
- Add robust outlier handling and transparent treatment of missing data.
- Consider additional official API fields only after checking API availability, quota cost, and policy constraints.

## Sprint 5 — UX polish and accessibility

- Add Playwright end-to-end journeys and axe accessibility checks.
- Review keyboard navigation, focus management, screen-reader labels, and reduced motion.
- Add visual regression screenshots for Dark/Light themes at mobile/tablet/desktop breakpoints.
- Improve loading skeletons and recoverable error states without hiding the source of a failure.

## Sprint 6 — Operational readiness

- Add staging environment smoke tests and release checklist automation.
- Establish latency/error budgets based on real hosting measurements.
- Add safe, bounded soak/load tests against staging only.
- Review multi-user isolation and storage architecture before any shared hosted deployment.
- Evaluate server-side persistence only with explicit privacy, access-control, and retention design.

## Ideas deliberately not planned without new evidence or product approval

- Scraping SocialBlade or YouTube HTML.
- Fabricating subscriber/view histories or estimating private daily analytics.
- Claiming to know impressions, CTR, retention, revenue, or audience demographics from public Data API responses.
- Unbounded polling or aggressive competitor refresh that burns API quota.
- Background email/push notifications without a secure user-account and consent model.
- Public multi-tenant storage without authentication, authorization, isolation, retention, and backup design.

## Suggested prioritization rule

For each new feature, write a short proposal containing: user problem, official data source, quota impact, metric formula, sample-size requirements, privacy/storage impact, UI states, tests, and acceptance criteria. Prioritize work that reduces uncertainty or improves reliability over another dashboard card.
