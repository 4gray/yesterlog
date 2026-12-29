# Fast refresh sync

## Goal

Make the global "Sync now" action feel immediate (target: 5–10× faster) without running into Bitbucket's hourly API budget.

## Findings

- "Sync now" forced a `full` Jira worklog scan: one sequential request per issue with a worklog of mine in the ±90-day bulk-worklog window.
- The four stages (worklogs, tickets, Jira activity, Bitbucket reviews) ran strictly one after another and the sync affordance spun until the last one ended.
- Bitbucket sync listed pull requests three times per repository (one per state) and fetched activity for every pull request anyone touched since the week began, all sequentially, with no 429 handling.
- Bitbucket allows 1,000 `/2.0/repositories/...` requests per rolling hour for personal API tokens (scaled limits do not apply to them). Jira API-token traffic is only subject to per-endpoint burst limits.

## Decisions

- "Sync now" uses `auto` mode: delta when a baseline with a cursor exists, full scan otherwise. The explicit rescan stays available as the "Full resync" command.
- Worklogs, tickets, Jira activity and Bitbucket reviews start together. Only the worklog sync holds the visible syncing state; the rest finish in the background and report through their own snackbars. Activity and review sync coalesce overlapping requests for the same week and settings, so startup and repeated clicks do not double the API requests while another week still refreshes.
- Startup sync starts its stages together as well.
- A full scan fetches per-issue worklogs four at a time.
- Bitbucket: one filtered listing per repository (`q=updated_on >= weekStart`, all three states, `fields=+values.participants`) with a fallback to the unfiltered listing on HTTP 400; activity is only fetched for pull requests I authored or acted on; details of pull requests whose `updated_on` did not move are reused from an in-memory, per-session cache; short 429 pauses are retried and an exhausted hourly limit is reported.
- No storage or backup schema change.

## Pending work

- Confirm the `participants` payload against a live Bitbucket workspace (cannot be exercised without credentials); the sync falls back to fetching activity whenever the field is absent.
- Two-phase full scan (this week first, 90 days in the background) is deliberately out of scope.

## Verification

- See the pull request for the test, build and rendered-app results.
