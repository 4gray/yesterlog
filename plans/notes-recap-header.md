# Notes and Recap headers

## Goal
Last audit item from the page-header work (#58): Recap and Notes still use their own headers and fonts.

## Decisions
- Recap uses the shared `PageHeader`: eyebrow `RECAP · <interval label>`, figure = total time across the draft's workstreams, caption = workstream count, existing actions (Brag doc, Export, Save / Back / Duplicate) as controls. Drops the icon tile, the display-font "Recap" title and the subtitle.
- Notes is an editor, not a figure page, so it gets no `PageHeader`. Its fake window title ("Yesterlog — Notes", mono 10.5px, 38px strip) goes; the rail header and editor header become the window drag region, with controls marked no-drag.

## Status
- Done. Recap's narrow-width Brag doc drawer was pinned to `top: 64px` (the old topbar height); it now anchors to `.recap-layout` so it starts under any header height.
- Verified: `npm run test` (1097 passed), `npm run build`; Recap and Notes in the browser at 1440 and 1000, dark and light, Export menu and Brag doc drawer opened, no console errors.
- Not verified: window dragging from the Notes headers needs the Electron window (`npm run dev`).
- Noticed, out of scope: Escape does not close Recap's Export menu (it did not before either).
