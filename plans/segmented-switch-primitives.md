# Segmented and Switch primitives

## Goal
Replace the hand-rolled single-choice toggles (~12 copies, 4 ARIA schemes) and the five copied `.switch` buttons with two shared components, so they look, focus and announce the same everywhere. Follows the UI audit in `plans/ui-audit-overlay-fixes.md`.

## Decisions
- `Segmented` (`src/components/Segmented.tsx`): `role="radiogroup"` of `role="radio"` buttons, roving tabindex, arrow keys move and select. Props: `label`, `value`, `options[{value,label,title?,disabled?}]`, `onChange`, `size` (sm/md/lg), `tone` (neutral / accent via `--segmented-accent`), `disabled`, `className`.
- One look: sunken track with a raised active segment (the Reports/PR Analytics style). Accent tone tints the active segment with `--segmented-accent` (blue by default; Review target uses purple), which also fixes the dark-text-on-purple contrast bug.
- `Switch` (`src/components/Switch.tsx`): `role="switch"` + `aria-checked`, keeps the `.switch` look, accent via `--switch-accent` (`.is-ai` uses `--ai`), adds a focus ring.
- Styles live in `src/styles/primitives.css`; the per-view copies are deleted.
- Not migrated (different controls, not segmented toggles): Add Time day chips, recurring event cards, Notes/Reports page tabs, Settings weekday chips.

## Call sites
Week view layout, Reports comparison window, PR Analytics author + group by, Review ownership filter + target + duration unit, custom duration unit (Add Time + QuickLog), Add Time estimate adjustment + bulk direction + note type, TicketPicker sort, Recap period, Settings theme. Switch: AI, center-on-now, reminders, recurring events, Labs.

## Verification
- [x] `npm run test` (152 files, 1097 tests, incl. new `Segmented.test.tsx`), `npm run build`, `npm run e2e:renderer` (15/15).
- [x] Rendered: Review (blue filter, purple target), Settings Theme (arrow keys switch theme) and Labs switches in light + dark, Week layout toggle, Add Time custom units and note type; no console errors.
- Track hugs its segments (`width: fit-content`); Review toggles and the Week switch keep their full-width mobile layout via `responsive.css`.
