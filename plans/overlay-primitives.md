# Overlay primitives (Popover, Menu) and the headless-library choice

## Goal
One way to open, close and focus every overlay in the renderer. Replace the hand-rolled popovers and menus (each with its own click-outside, Escape and arrow-key code and no focus restore) with two shared wrappers, and move the two hand-rolled dialogs onto `Modal`. Follows `plans/ui-audit-overlay-fixes.md` and `plans/segmented-switch-primitives.md`.

## Decision: Radix Primitives under our own wrappers
Checked on 2026-12-09 (npm registry):

| | Radix Primitives | Vercel UI SDK (`@ui-sdk/react`) |
|---|---|---|
| Version | popover 1.3.4, dropdown-menu 2.2.4 (stable 1.x/2.x, published 2026-12-07) | `0.1.0-beta.24` (`latest` tag is still a beta) |
| Stability | semver-stable, years of production use | pre-1.0, docs say APIs may change |
| React 19 | peer `^16.8 … ^19.0` | peer `react >=19`, plus `@ui-sdk/core` |
| Size | popover 152 kB unpacked, small per-primitive deps (floating-ui, focus-scope, dismissable-layer) | `@ui-sdk/react` alone 3.6 MB unpacked + core |
| Scope | exactly the pieces we need, installable one by one | full component kit; we would use a sliver |

Chosen: `@radix-ui/react-popover`, `@radix-ui/react-dropdown-menu` and (second pass) `@radix-ui/react-tooltip` 1.4.4, only used inside `Popover.tsx`, `Menu.tsx`, `HoverCard.tsx` and `Tooltip.tsx`, so no view imports Radix directly. All three share one `DismissableLayer`/`Popper` copy (npm dedupes them), so Escape layering works across every overlay kind. Revisit UI SDK when it ships 1.0: swapping means rewriting two wrapper files.

Not adopted (yet):
- `@radix-ui/react-dialog`: our `Modal` already has a stack (only the topmost handles Escape/Tab/⌘Enter), and `isModalOpen()` gates global shortcuts. Swapping it would churn every dialog for no behaviour gain.
- `@radix-ui/react-context-menu`: it needs the right-clickable region wrapped in its Trigger. WeekView uses one delegated `onContextMenu` that only opens on worklog rows, so `Menu` takes a pointer position instead and uses the dropdown-menu primitive.
- `@radix-ui/react-hover-card` for the Week hover details: it never opens on keyboard focus, and those cards must. `HoverCard` is a small controlled wrapper on the popover primitive instead.

## Design
- `Popover` (Root, `modal={false}`), `PopoverTrigger` (`asChild`), `PopoverAnchor` (element, or `point`/`element` as a virtual anchor), `PopoverContent` (portal, collision flipping, `sideOffset` 6, `dismissOnScroll` for pointer-anchored panels).
- `Menu`: items array (`id/label/icon/hint/disabled/onSelect`), opened from a `trigger` element or at a pointer `point`. First enabled item takes focus, arrows loop, typeahead comes from Radix.
- Focus restore (both): the element focused when the overlay opened gets focus back on close, unless the user clicked outside or focus already moved into another overlay.
- Escape layering: Radix closes only its topmost layer and calls `preventDefault`; `Modal` now ignores an Escape that was already handled, so Escape in a picker inside a dialog closes only the picker.
- Inside a `Modal`, overlays render inline (no portal, via `OverlayInlineContext`) so the dialog's Tab trap and backdrop treat them as part of the dialog.
- Styles in `src/styles/primitives.css` (`.popover`, `.menu`, `.menu-item`); the per-view positioning CSS is deleted.
- `Modal` gains `overlayClassName` for the right-docked drawer variant.
- `HoverCard` (second pass): read-only detail for the element under the pointer or focus. The parent sets `anchor` on mouseenter/focus and clears it on mouseleave/blur; the card never takes focus, ignores the pointer, adds Escape, follows the anchor when its list scrolls and hides (`hideWhenDetached`) when the anchor is scrolled out of sight, flips below when there is no room above. It ignores Radix's outside-focus dismissal: that fires after the next row has already opened its card and would close it.
- `Tooltip` (second pass): Radix Tooltip with its own Provider per instance (no app-level provider to forget in tests), hover delay 350 ms, shows on keyboard focus, hides on pointerdown/scroll/Escape, flips when there is no room. The child must accept a ref (all current callers do). Radix sets the child's `aria-describedby` only when the child has none of its own (no caller passes one).

## Migrations
- [x] `ContextMenu.tsx` → `Menu` (point); file deleted.
- [x] `CopyToDayPopover.tsx` → `Popover` (anchor element or point); its own escape/outside/arrow/placement code removed.
- [x] `PrAnalyticsPeriodPicker.tsx`: `<details>` hack → `Popover`.
- [x] `TicketPicker.tsx` dropdown → `Popover`; first Escape in search clears the query via `onEscapeKeyDown`.
- [x] Recap export menu → `Menu` (trigger).
- [x] `NotesNewNoteModal.tsx` → `Modal`.
- [x] Recap sources drawer → `Modal` (`is-drawer`).
- [x] Week worklog detail and billable-split detail (`.wl-pop-fixed` portals with hand-computed `left/bottom`) → `HoverCard`; the dead `.wl:hover .wl-pop` absolute rules and `.wl-pop-fixed` are deleted.
- [x] `Tooltip.tsx` → Radix Tooltip (hand-rolled rect maths and placement classes deleted).

## Also fixed on the way
- `Modal` recorded its opener in the mount effect, after an `autoFocus` field inside had already taken focus, so dialogs like New note returned focus to nowhere. It now records the opener during the first render (SSR-safe).
- Trigger menus let Radix return focus to the trigger: its trigger blocks focus on pointerdown, so the recorded opener would be `<body>`.
- #65 added its own click-outside/Escape listeners to the Recap export menu; `Menu` replaces them and its RecapView test now drives the Radix menu.

## Verification
- [x] `npm run test`: 154 files, 1106 tests (after rebasing onto #65/#67) (new `Overlay.test.tsx`, Modal autofocus test). Removing the `defaultPrevented` guard in `Modal` fails both layering tests.
- [x] `npm run build`
- [x] `npm run e2e:renderer`: 15/15 (Export menu and PR date popover now assert Escape + focus return)
- [x] `npm audit`: 0 vulnerabilities
- [x] Rendered (demo data, no console errors): dark — Week right-click menu, copy popover (flips above, hangs left from the row button), Add time picker (Escape clears search → closes picker with focus on trigger → closes dialog with focus on "Add time"), New note; light — Recap export menu and sources drawer (focus back to "Review sources"), PR Analytics date popover.
- Visible changes: the Recap export menu uses the shared menu look (was a slightly different card); the sources drawer and New note scrims now cover the whole window, sidebar included.

Second pass (HoverCard + Tooltip):
- [x] `npm run test` (new HoverCard tests: no focus steal, stays open while focus is inside the anchor, Escape, focus-out, tab to next row; Tooltip: Escape inside a `Modal` closes only the tooltip). The tab-to-next-row test fails with Radix's outside-focus dismissal left on.
- [x] `npm run build`, `npm run e2e:renderer` 15/15, `npm audit` 0 vulnerabilities.
- [x] Rendered: dark — worklog card above its row with the arrow, split card over the day track, Escape closes; light — collapsed-sidebar rail tooltip to the right, keyboard Tab across four worklog rows keeps each card attached 9 px above its row with `aria-describedby` set, Escape closes and keeps focus. No console errors.
- Behaviour changes: hover cards now close on Escape and follow their row while the list scrolls instead of staying where they opened; tooltips close on Escape.

## Follow-ups
- `Modal` onto Radix Dialog only if we want one library for every layer (no behaviour gain today).
- PR Analytics chart tooltip (`PrAnalyticsView`) is a positioned in-chart label, not an overlay; left as is.
