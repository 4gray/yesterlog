# Self-filling week

## Goal

Show detected activity (commits, PR reviews, Jira touches) as translucent suggestion blocks inside the Week day columns, with an estimated duration and confidence, and accept them one at a time.

## Decisions

- Reuse the Reconstruct signals (`buildDaySignals`) and Today's ghost layer; no new sync, no model, no storage.
- Timeline: suggestions move to the nearest free slot, so they never cover logged time. Click accepts at the shown time; drag picks another time in the same day first.
- Summary: the same suggestions appear as compact cards in each day.
- Accepting opens the existing Add Time dialog, prefilled. Nothing is written to Jira until the user confirms there.
- A suggestion disappears once its ticket is logged that day; one without a ticket disappears once a worklog carries its description.
- Future, skipped, and non-working days get no suggestions.

## Pending

- "Accept all" for a day or week needs a batch Jira write. It waits for the user's explicit sign-off (see AGENTS.md).

## Verification

- [x] `npm run test`
- [x] `npm run e2e:renderer`
- [x] `npm run build`
- [x] Rendered check in demo mode, Summary and Timeline

Demo mode does not store logged entries, so a suggestion disappearing after acceptance is covered by unit tests only. Not yet checked against a real Jira account.
