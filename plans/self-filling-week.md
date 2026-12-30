# Self-filling week

## Goal

Show detected activity (commits, PR reviews, Jira touches) as translucent suggestion blocks inside the Week day columns, with an estimated duration and confidence, and accept them one at a time.

## Decisions

- Reuse the Reconstruct signals (`buildDaySignals`) and Today's ghost layer; no new sync, no model, no storage.
- Timeline: suggestions sit in free time near their activity, so they never cover logged time. Click accepts at the shown time; drag picks another time in the same day first.
- Summary: the same suggestions appear as compact cards in each day.
- Accepting opens the existing Add Time dialog, prefilled. Nothing is written to Jira until the user confirms there.
- A suggestion disappears once its ticket is logged that day; one without a ticket disappears once a worklog carries its description.
- One suggestion per ticket and day (per pull request without a ticket). Overlapping commits, PR activity, and Jira touches count once; durations are in quarter hours. A lone trace under 15 minutes is not offered.
- A suggestion moves at most two hours from its activity, stays within the hours the day has traces for, and never passes "now". If only a smaller gap is free it shrinks, down to half its estimate; otherwise it stays off the timeline and is listed as "No free time": in Today's rail, and in Week's Summary and review sheet, where it can be logged on its own. This replaced pushing leftovers into the evening and night.
- Settings → Tracking → Day timeline → "Suggest time entries" turns suggestions off in Today and Week. Reconstruct is unaffected.
- Future, skipped, and non-working days get no suggestions.

## Accept all

- The user signed off on the batch Jira write on 2026-12-29.
- One review sheet for a day or the whole week lists every entry with its ticket, description, time, and confidence. Only checked rows are written.
- Reuses `handleAddWorklogs`: one POST per entry, in order, stopping at the first error. The sheet then stays open with only the entries Jira has not taken.
- Suggestions without a ticket or a free slot are listed but can only be accepted one at a time.
- Suggestions wait for the week's Jira worklogs, so nothing already logged is offered or retried.
- Duration and time are not editable on the sheet; accept an entry on its own to change them.

## Verification

- [x] `npm run test`
- [x] `npm run e2e:renderer`
- [x] `npm run build`
- [x] Rendered check in demo mode, Summary and Timeline

Demo mode does not store logged entries, so a suggestion disappearing after acceptance is covered by unit tests only. Not yet checked against a real Jira account.
