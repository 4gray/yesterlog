# Interface redesign: "pencil and ink"

Goal: move the app to the approved mockups (design board, "Идея 4"): a compact one-row header, smaller day heads, Kanban columns and cards kept, the active-work dock as ticket stubs, a calmer palette where the only loud colour is time still owed.

## Decisions
- Staged over several PRs so each one can be checked in the running app.
- Sidebar keeps its icons; collapsed it is an icon-only rail (owner's request). Rows carry the ⌘-number. The sync status row is the "Sync now" control.
- Reports joins Labs (`labs.reports`). A fresh install shows Today, Week, Month, Reconstruct and Tickets; Reports, Review (`codeReview`) and Recap are off until switched on in Settings › Labs. Existing installs keep what they have: a missing flag still resolves to on, so nothing disappears on upgrade.
- Typeface: Archivo Variable, bundled through `@fontsource-variable/archivo` (no network). Figures use the condensed width.
- `--owed` marks hours missing against a target. For now it aliases `--red-soft`, so all 18 themes get a readable value without new theme tokens.
- The week layout switch keeps its "Summary / Timeline" labels.

## Stages
1. Done: Labs flag for Reports and focused defaults; sidebar; one-row week toolbar (replaces `WeekHeader` + `WeekViewStrip`); Archivo.
2. Pending: week day heads and cards (compact head, real cards, pencil-style drafts), today marker without blue.
3. Pending: active-work dock as ticket stubs.
4. Pending: Today and Month on the compact toolbar; Month as a ruled grid.
5. Pending: Log time dialog and Settings layout.

## Verification
- Stage 1: see the PR for test, build and e2e results; checked in the demo at 1440, 1000 and 700px, dark and light, sidebar expanded and collapsed.
