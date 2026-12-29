# Remove the Notes section

Goal: drop the Notes section (scratchpad, notebooks, ticket notes and to-dos, AI briefings) so Yesterlog stays focused on logging time by ticket. Personal notes are local time entries and stay.

## Decisions
- Removed: the `notes` view, nav item, Labs flag, styles, demo data, AI briefing prompt, and the `lexical` dependencies.
- Removed with it, because only Notes used them: live PR details and task updates (`fetchBitbucketPullRequestDetails`, `setBitbucketPullRequestTaskState`) and the issue comments in `fetchJiraIssueDetails`. Yesterlog no longer writes to Bitbucket.
- Saved notes are not deleted. The `workspaceNotes` and `noteNotebooks` stores, the version 14 → 15 re-keying and the backup format stay as they are, so full backups still carry them and old backups still restore. The database version does not change.
- `#/notes` is no longer a route and opens the default view. A stored `labs.notes` flag is ignored.

## Pending
- A readable export (Markdown) of saved notes is not part of this change. Until then they are only reachable in the full JSON backup.

## Verification
- `npm run test` (1107 passed), `npm run build`, renderer E2E (15 passed). Checked in the browser: no Notes in the sidebar or Labs, `#/notes` opens Week for a profile with old `labs.notes: true`, no page errors.
