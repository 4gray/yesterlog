# UI audit fixes: overlays, Review selection, Week/Today numbers

## Goal
Fix the seven confirmed bugs from the ponytail-audit of the renderer UI (overlay behavior and number display), without adding a component library.

## Decisions
- `Modal.tsx` keeps a module-level stack of open panels; only the topmost handles Escape, Tab and the new `onSubmitShortcut` (⌘/Ctrl+Enter). AddTime and QuickLog moved their document-level ⌘Enter listeners onto it, so two stacked dialogs can never both submit.
- `Modal` reads `onClose`/`closeOnEscape`/`onSubmitShortcut` through a ref and runs its mount effect once, so parents passing inline closures no longer bounce focus.
- `isModalOpen()` (any `[aria-modal="true"]`) gates ⌘K (unless the palette itself is open), ⌘1–9 and ⌘⇧K, which covers hand-rolled dialogs (New note, Recap sources) too.
- TicketPicker owns Escape on its wrapper: first Escape in search clears the query, otherwise Escape closes only the picker.
- Review: selection follows all selectable sessions until the user edits it for that week; afterwards it is only pruned.
- Week tooltip rows use the per-day display slice of bulk worklogs; Today rounds total minutes before splitting into h/m.

## Pending (from the audit, not in this change)
- Shared primitives: Segmented, Switch, EmptyState, icon-button sizes, one focus ring.
- Dead CSS (~580 lines), theme contrast fixes (purple CTA, reminder label), New note / Recap drawer onto `Modal`.
- Radix vs UI SDK: revisit after primitives exist (React 19 now on main; UI SDK still beta).

## Verification
- `npm run test`: 151 files, 1093 tests pass (new `Modal.test.tsx`, Review selection test).
- `npm run build`: passes.
- Renderer (demo week): picker Escape closes only the picker; Escape closes the dialog and focus returns to "Add time"; ⌘K, ⌘⇧K and ⌘1 do nothing over Ticket details and work once it is closed; no console errors.
