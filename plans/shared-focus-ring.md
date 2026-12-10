# Shared focus ring

Goal: one keyboard focus style across the app (last UI-audit item).

## Decisions
- Two patterns, each with one definition:
  - **Controls** (buttons, links, summary, select, role=button/tab/switch/checkbox/radio, focusable [tabindex], checkboxes): `outline: var(--focus-outline)` plus `outline-offset: var(--focus-offset)`, shown on `:focus-visible` only. A global `:where(...)` rule in `primitives.css` has zero specificity, so a component can still move the offset (the segmented control uses an inset offset).
  - **Text fields**: the field gets `border-color: var(--blue)` and `box-shadow: var(--focus-ring)`. Contextual accents (recurring purple, the AI violet) stay.
- Tokens are in `base.css`: `--focus-color`, `--focus-outline`, `--focus-offset`.
- Remove per-component duplicates and odd variants:
  - 1px notes ring
  - 65% tickets mix
  - rgba ticket-key
  - 3px PR Analytics offset
  - `currentColor` timeline handle
- Fix controls that hid focus with no replacement: the command bar, the copy popover's "multiple days" toggle, and the settings token reveal.

## Status
- [x] CSS. This also removed the global `input:focus` halo from bare inputs inside wrapper fields (tickets search, PR search, notes composers, command palette). That halo drew a second frame inside the field.
- [x] `npm run test` (1119 passed), `npm run build`, `npm run e2e:renderer`: all pass.
- [x] Before/after sheets for dark and light (9 controls each).
- [ ] PR
