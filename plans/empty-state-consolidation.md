# Empty state consolidation

## Goal
Every "nothing here" message renders through `EmptyState`, and view classes on it only position it instead of restyling its icon, title or hint.

## Decisions
- `EmptyState` gains `framed`: the dashed-border box that Reconstruct's rail, Settings → Recurring, the Review log dialog and the Add time day picker each drew on their own.
- Migrate the hand-rolled ones: Recap loading, Today recap card, Review log dialog list, PR analytics table, Add time day picker.
- Strip restyling overrides from existing `EmptyState` uses (Reconstruct rail icon/title/hint, Recap title size, Move worklog duplicate of the base style). Layout-only rules (min-height, padding-block, border-top) stay.
- Out of scope: Notes workspace (own `--nw-*` palette), the command palette's empty row (it sits inside a listbox), the absolutely positioned calendar hint, the Reports "no snapshot" inline label and ticket picker notes (they also carry loading/error text).

## Status
- [x] EmptyState `framed`
- [x] Migrations + CSS cleanup (7 view classes gone; `recap-empty` keeps only min-height)
- [x] test (1119), build, e2e (15/15; PR table check now finds the message by text)
- [x] Rendered Reconstruct rail empty state (dark); Recurring empty list not reachable in demo data, covered by unit tests
