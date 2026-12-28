# Move Code review and PR analytics from Reports into Review

> The PR analytics tab was later removed, see `remove-pr-analytics.md`.

## Goal
Reports is about time (Summary, Composition, Focus, Trends). The two Bitbucket pages
(weekly Code review report, PR analytics) move under the Review view, which is already
gated by the same Labs flag (`codeReview`) + Bitbucket connection.

## Decisions
- Review gets the same in-view tab strip as Reports: **Sessions** (existing log flow),
  **Effort** (former Reports › Code review), **PR analytics**.
- Tab strip extracted into a shared `ViewTabs` component (`.report-tabs` styling).
- `ReviewTab` state persisted like the report tab (`yesterlog.reviewTab`), demo deep-link
  `reviewTab=`. A stored `reportTab` of `reviews`/`pr-analytics` falls back to Summary.
- Reports Summary keeps its Code review teaser; its link now opens Review › Effort.
- Eyebrows read `REVIEW · …` instead of `REPORTS · …` on the moved pages.
- `isReportTabEnabled` no longer takes the Bitbucket flag (no Reports tab depends on it).
- E2E PR analytics tests and `capture-screenshots --review-tab` point at Review.

## Status
- Done. `npm run test` (1112 passed), `npm run build` green. Demo checked: Reports shows
  Summary/Composition/Focus/Trends; the Summary teaser opens Review › Effort; all three Review
  tabs render (1440 dark, 900 light), no overflow, no console errors.
- E2E not run locally (Playwright browser not installed).
