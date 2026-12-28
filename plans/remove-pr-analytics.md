# Remove PR analytics

## Goal
Narrow the product to fast time logging: drop the PR analytics tab under Review and
everything only it used.

## Decisions
- Review keeps **Sessions** and **Effort**. A stored `reviewTab` of `pr-analytics` falls back
  to Sessions.
- Removed: the view, its domain logic, AI review-flow analysis, demo data, IPC channels, the
  Bitbucket history sync (`electron/bitbucketAnalytics.ts`), styles, tests and docs.
- `bitbucketReviewResults` and its sync stay: Review, Day Reconstruction and week suggestions use them.
- The IndexedDB `prAnalytics` store and its backup validation stay, unused. Dropping the store
  means bumping the database version, and backups are only accepted from the same version, so
  existing backups would stop restoring. Data already saved is not deleted.

## Status
- Done. `npm run build`, `npm run test` (1105 passed) and `npm run e2e:renderer` (12 passed) green.
- Rendered demo checked at 1440 px and 390 px: Review shows Sessions and Effort, the old
  `reviewTab=pr-analytics` link opens Sessions, no overflow or console errors.
