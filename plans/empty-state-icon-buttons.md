# EmptyState adoption and icon-button sizes

## Goal
Finish two shared-primitive items from the UI audit (`ui-audit-overlay-fixes.md` → Pending): every hand-rolled empty block uses `EmptyState`, and icon-only buttons use one size scale. No new dependencies. PR 68 (Radix overlays) is open and touches RecapView, WeekView, TicketPicker, modal/recap/notes CSS, so edits there stay small and away from its hunks.

## Decisions
- `EmptyState` gains `compact` (one inline line for panels and lists: icon + title in a row, left-aligned, dim) and `tone="error"`. The centred block stays the default.
- Migrated: NotesList (`notes-empty`), PR analytics (`pa-empty`), Tickets (4 × `empty-note` with inline styles), Today rail and Reports reviews (`empty-note`), `ReportEmpty` (`report-empty`), recurring settings list (`recurring-empty-list`), Notes AI and PR panels (`notes-panel-empty`). Their CSS is deleted.
- Left alone on purpose: `cal-empty` (absolutely positioned inside the calendar grid), `notes-scope-empty` (rail hint), `review-summary-empty` (inline fact), `command-palette-empty` (listbox row), `modal-day-empty`, `move-worklog-empty`, `pa-table-empty` (table cell), `recap-brag-empty` and `recap-empty` (RecapView is in PR 68).
- Icon buttons: tokens `--icon-btn-sm: 22px` (in-row actions), `--icon-btn: 28px` (standalone, dialog close), `--icon-btn-lg: 32px` (header navigation) in `base.css`. Measured in the demo before: 18, 22, 25, 26, 27, 28, 30, 32, 34px.
  - sm: day-log-edit, ticket-star, notes-row-actions, notes-panel-close, notes section "+" (18 → 22).
  - md: day-add, day-skip, notes-icon-button, rec-icon-btn (26 → 28), recap-stepper, recap-icon-btn, week-tl-icon-button (25/27 → 28), modal-close, quicklog-close, dock-hide, `.icon-button`. The compact week grid's rec-icon-btn (24) → sm.
  - lg: week-nav-arrow, recon-step, recon-refresh (30 → 32), review-info-button (34 → 32).
  - Not icon buttons, left alone: checkboxes (notes-checkbox, review-check), the token reveal inside its input, `sync-button` (a 38px secondary button matching its neighbours).

## Verification
- `EmptyState.test.tsx` (block, compact with icon and action, error role).
- `npm run test` (154 files, 1103 tests), `npm run build`, `npm run e2e:renderer` (15/15) pass.
- Rendered (demo, old `main` vs this branch, Playwright, both themes): icon-only buttons measure only 22/28/32px apart from the listed exceptions; Notes archive, Tickets no-match and Reports trends baseline empty states checked; Week day header, week strip arrows, Recon toolbar and Review info button checked. No page errors.
- Not reachable in demo data, checked by type-check and tests only: PR analytics empty, recurring settings empty list, Today rail "Everything assigned is logged", Notes AI/PR panel empties, Tickets not-configured/loading/error.
