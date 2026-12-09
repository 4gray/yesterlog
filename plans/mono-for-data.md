# Mono only for data

Goal: from the UI audit — monospace caps was used for almost everything (nav, buttons, field captions, KPI labels), so data and chrome looked alike, and sidebar labels failed contrast (3.2:1 dark, 3.3:1 light).

## Rule
- Monospace stays for data: ticket keys, times, durations, dates, sync timestamps, counts in tables.
- Interface text is sans, sentence case: navigation, buttons, pills, segmented controls, field captions, KPI labels.
- Small section kickers (page eyebrows with week/date, chart titles, rail labels) keep the mono caps style for now as the one deliberate "kicker" voice; revisit with the PageHeader work on Month / Review / Tickets.

## This change
- Sidebar: nav labels, Settings, Collapse in sans sentence case; inactive items use `--muted` (6.7:1 dark, 5.3:1 light); sync timestamp stays mono with `--muted`.
- Primitives: `secondary-button`, `ghost-button`, `.pill` (This week / Today), week Summary / Timeline switch, recap links, Add time, Jump to next gap.
- Field captions (`label > span`, `.field-group > span`) sans everywhere, not only in Settings.
- KPI labels (Month, Review, Reports Summary / Focus / Trends / Code review) sans sentence case in `--muted`.

- Also: Add Time / Quick log / dialog field labels (`.modal-label`) and Cancel / Delete / Done buttons; Reconstruct "Log time anyway" / "Set up AI"; Review "Sync".
- e2e selectors updated for the new nav, Summary / Timeline and KPI labels.

## Status
- Done. `npm run test` (1090 passed) and `npm run build` green. Verified Week (dark), Month and Reports (light), and the Add Time modal at 1440×900; sidebar label contrast measured 5.3:1 in light theme (6.7:1 dark).
- Not run: `npm run e2e:renderer` — Playwright's chromium-headless-shell-1228 is not installed locally (needs `npx playwright install`).
