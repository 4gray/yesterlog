# KPI duplicate pruning

## Goal
UI audit P2: KPI tiles repeat numbers the page header already shows. Rule: keep a tile only if its number is not in the header or it adds something (a trend, an action).

## Decisions
- Month: drop "Logged" (= header 29.9h / ring %) and "Gaps to fill" (= header pill "10 gaps"; "Jump to next gap" is the action). Keep "Weeks on target" and "Avg / full week".
- Review: drop "Selected" (= header "to log" figure; the Log button carries the count) and "Avg per session" (review time ÷ sessions, no action). Keep "Review time" and "PRs reviewed".
- Reports › Focus: drop "Deep-work share" (= header "92% deep work"). Keep "Longest focus block" and "Context switches".
- Unchanged: Summary (Billable tile adds the week-over-week delta), Trends, Code review, PR analytics: no tile repeats their header.
- Focus's dropped tile carried the definition ("blocks ≥ 45 min"); it moves into the header caption: "of active time in blocks of 45 min or more".

## Status
- Done. `npm run test` (1097 passed), `npm run build`; Month, Review and Reports › Focus checked in the browser at 1440 (dark) and 900 (light), no console errors.
- Noticed, out of scope: at 900px the Month header overflows (Recap / Jump to next gap buttons clipped on the right) and the month grid scrolls sideways. The header markup is untouched here, so this predates the change.
