# Active work dock curation

## Goal
The bottom "My active work" dock misses tickets the user is actually working
on: tickets reassigned on review, recently finished tickets with no time
logged, tickets closed without a resolution, and anything not assigned to them.
It also only refreshes on launch, manual Sync, and after worklog writes.

## Decisions
- Still read-only Jira search (`GET /rest/api/3/search/jql`). No new write surface.
- `fetchAssignedTickets` (assigned scope only) adds dock signals:
  - Closed bucket uses `statusCategoryChangedDate >= -14d` so Done without a
    resolution still counts; falls back to the old `resolved` query on error.
  - `touched` = tickets with my worklogs in the last 14 days
    (`worklogAuthor = currentUser() AND worklogDate >= "-14d"`, then each
    candidate's worklogs are checked for one of mine in the window, because
    the JQL clauses match at issue level) plus
    `issue in updatedBy("<accountId>", "-14d")` (Jira rejects `currentUser()`
    inside `updatedBy()`). Each query is best-effort.
  - `hasMyWorklog` on Done candidates via one `key in (...) AND worklogAuthor = currentUser()` query.
  - Signals ride on `JiraTicket.activity` (optional, Jira-derived only).
- The all-accessible Tickets view request (`assignedOnly: false`) is unchanged.
- Ranking is pure (`rankDockTickets` in `src/components/activeWork.ts`), tiers:
  in progress → in review → done & never logged by me → other recent work →
  To Do. Within a tier: favorite, logged recently, then most recently updated.
  Unassigned tickets I only touched (no worklog) drop a tier unless in review
  or done, so other people's tickets I commented on stay out of the top.
- Done cards with no worklog of mine show "No time logged" instead of created age.
- Header count = in progress + in review only.
- Auto-refresh in `useTickets`: on window focus / visible if older than 2 min,
  and a 60 s check that refreshes when older than 10 min (covers sleep/wake).
  Skipped while offline, booting, demo, or unconfigured; attempts are throttled.
- No IndexedDB cache of the ticket pool for now (would need a DB version bump
  and backup changes); startup still loads on boot.

## Status
- [x] Main-process queries + tests (`electron/jira.ts`, `electron/jira.test.ts`)
- [x] Ranking + "No time logged" card hint + tests (`src/components/activeWork.ts`, `ActiveWorkDock.tsx`)
- [x] Auto-refresh (focus 2 min / idle 10 min, offline-aware) + tests (`src/app/useTickets.ts`)
- [x] Demo fixtures carry a reassigned review ticket and an unlogged Done ticket
- [x] `npm run test` (1135 passed), `npm run build`, `npm run e2e:renderer` (15 passed)
- [x] Demo renderer Week view: order in progress → review (incl. touched API-77) →
      DOC-19 "No time logged" → UX-31 dimmed done → To Do; no console errors
- Not verified against a live Jira site: `statusCategoryChangedDate` and
  `updatedBy()` support is assumed for Jira Cloud, with fallbacks if rejected.
