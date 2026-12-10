# Button consolidation

## Goal
One `Button` for every standard action button. View-local button classes that restyle the same thing (padding, border, fill, hover, disabled) go away; views keep a class only for layout (flex, width, margins).

## Decisions
- `Button` gains `size` (`sm` | `md` | `lg`, default `md`) and `tone` (`accent` | `ai` | `purple` | `amber` | `danger`). Variants stay `primary` | `secondary` | `ghost` | `icon`.
- Sizes are heights: sm 30px, md 38px (matches the header controls), lg 48px. Icon buttons use the existing `--icon-btn-sm/-/-lg` scale.
- Tone on `primary` recolors fill and glow (`--cta-accent`). Tone on `secondary`/`icon` gives a tinted outline button (border 34%, fill 7%, stronger on hover). `danger` fills red on hover.
- One focus ring (`:focus-visible`) and one disabled style for all variants.
- Out of scope (own look, not duplicates): Notes workspace buttons (`--nw-*` palette), hover-revealed timeline icons, list-row/link-like buttons, the Recap card's mono `recap-btn`, `release-notes-retry`.

## Migrate
modal-cancel, quicklog-cancel, modal-close, quicklog-close, modal-delete-action, modal-copy-action, rec-icon-btn, recap-icon-btn, recap-source-btn, recap-primary, recap-secondary, recap-ai-action, quicklog-confirm, copy-pop-confirm, welcome-primary, add-time-button, review-log-button, sync-button, review-info-button, pa-button, recon-primary, recon-ghost-btn, recon-setup-btn, recon-gap-cta, recon-rail-sync-btn, recon-send-btn, snackbar-action, calendar-recap-link, report-recap-link.

## Status
- [x] Button API + CSS (one focus ring, one disabled style)
- [x] 29 classes migrated; kept only as layout hooks where needed (sync-button, add-time-button, review-log-button, snackbar-action, calendar-recap-link, recap-calendar-link, rec-icon-btn, welcome-primary, recon-rail-btn)
- [x] test (1115), build, e2e (15/15)
- [x] Rendered Welcome, Week, Add time, Review, Recap, Reconstruct in dark and light; no console errors
