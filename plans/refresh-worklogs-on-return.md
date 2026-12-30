# Refresh Worklogs On Return

## Goal

Time logged in Jira itself or from another device shows up in an open Yesterlog window without a manual Sync. This is a prerequisite for the phone companion, where Jira is the only thing both devices share.

## Decisions

- `useReturnRefresh` holds the rule the ticket pool already used: refresh on focus, visibility, or reconnect once data is 2 minutes old, and every 10 minutes while the window stays visible. Tickets and worklogs share it.
- The worklog refresh uses the existing delta sync and shows no message. A failure is only logged, so a flaky network does not raise an error on every focus.
- A failed attempt counts as an attempt, so focus events cannot hammer Jira.
- Reads only. Jira activity and Bitbucket keep their launch and manual sync.

## Verification

- `npm run test`: 1079 tests pass, including new ones for the stale check, silent failure, and the booting, demo and disconnected states.
- `npm run build` passes.
- Rendered check in Chromium with a stand-in Jira bridge: an entry added elsewhere appears after a focus once the week is 2.5 minutes old (one delta sync, no message), and a focus after 8 seconds sends nothing.
