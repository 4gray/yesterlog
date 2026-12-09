# UI audit: remaining visible bugs

## Goal
Fix the six small user-visible bugs left from the renderer UI audit (see `ui-audit-overlay-fixes.md`), one PR, no new dependencies. Avoid rules PR 64 (dead CSS) deletes.

## Decisions
1. Contrast: new `--on-purple` token in `base.css` (dark text in dark theme, white in light). `.review-log-button` and `.primary-button.is-recurring` (same white-on-purple problem) use it.
2. Light theme: `.reminder-card-label` → `--amber-soft`; notes tab count and toolbar hover → `color-mix(var(--text) 7%, transparent)`; toolbar divider/border → `--nw-line`; toolbar background (was a dark `rgba(8, 9, 12, .38)` that greyed the bar in light) → `color-mix(var(--bg-sunken) 55%, transparent)`; `.day-add.is-today` border → `var(--blue)`.
3. `Tooltip` portals its bubble to `document.body` and sets `aria-describedby` (via `useId`) on the wrapped element while shown.
4. Recap Export menu closes on outside pointerdown and Escape.
5. PR analytics dates use `APP_LOCALE`: `PrAnalyticsView` plus the two `en-GB` labels in `domain/prAnalytics.ts` and `domain/prAnalyticsPeriods.ts` that render on the same page.
6. Command palette rows get `tabIndex={-1}`; `Modal`'s focus trap skips `tabindex="-1"` elements so Tab stays on the input.

## Verification
- New tests: `Tooltip.test.tsx`, Recap Export menu, palette tab order; all three fail on the old code.
- Rendered (demo, Playwright against old and new dev servers): Log button contrast 2.11:1 → 8.4:1 dark, 5.24:1 light unchanged; reminder label, week today button, notes tabs and toolbar checked in both themes; Recon tooltip centred on its anchor (was 267px off) and portaled to body; Export closes on outside click and Escape; two Tabs keep focus in the palette input; PR analytics shows "Mar 30, 2026"; no console errors.
- `npm run test` (153 files, 1100 tests), `npm run build`, `npm run e2e:renderer` (15/15; two PR analytics date assertions updated to the en-US format) pass.
- Before/after crops: https://claude.ai/artifact/PmuZHVUkF96EMqGTEw8SZF
