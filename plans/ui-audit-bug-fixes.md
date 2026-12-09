# UI audit bug fixes

Goal: fix the concrete bugs found in the December 2026 UI/UX audit, without design changes.

## Decisions
- One fixed formatting locale, `APP_LOCALE = "en-US"` in `src/utils/locale.ts`, instead of the OS locale. en-US matches the existing month-first labels and the test fixtures; clock labels opt into 24h with `hourCycle: "h23"`.
- Add Time opens a fresh entry on the nearest free slot of the day (`nearestFreeStart` in `src/domain/dayCalendar.ts`), at open, on reset and when the duration changes. Edits, explicit `startedISO` prefills and bulk retrospective entries keep their requested start.
- Reconstruct with nothing placed: header shows accounted time, footer button reads "Log time manually" as a secondary button.
- Trends: a prior week with 0 tracked hours is no baseline (no "+100%").
- Settings `.switch-row` text no longer inherits the mono uppercase `label > span` caption style.

## Status
- Done: all five fixes, unit tests for `nearestFreeStart`, Reconstruct zero state, Trends zero baseline, Add Time free slot.
- Verified: `npm run test`, `npm run build`, rendered demo app (Today, Week + Add Time, Reconstruct, Reports → Trends, Settings → Tracking).
- Not in scope (audit follow-ups): Week "left" vs "to log" header numbers, Month duplicated KPIs, nav contrast, Notes titlebar/demo keys, Settings panel layout, Labs, unified page header.
