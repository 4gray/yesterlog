# Landing page v2

## Goal
Replace `docs/index.html` with the leaner landing approved on the "Yesterlog — доска идей" canvas (artboard "Лендинг v2 — пустой вторник"). The Impeccable critique scored the old page 15/32 and Unslop-Anything 9/24: the same idea told four times across ~8.7 screens, Day Reconstruction buried in section 7, a cosmic starfield look the app does not use, emoji icons, low-contrast grey text.

## Decisions
- One story in ~3.5 screens: hero "It's Friday. Tuesday is still empty." with a drawn week (Tuesday hatched as unlogged) → Reconstruct timeline → one real week screenshot plus three short points → "There is no Yesterlog server" → Download.
- App palette (warm charcoal, ticket colours, amber hatch for unlogged time); Schibsted Grotesk for headings, system sans for body, JetBrains Mono only for data.
- Background: a faint timesheet grid (five day columns, hour rows) behind the hero, and the same grid rising from the bottom over a quiet charcoal-to-navy close. No starfield, glows, ticker, emoji, eyebrows or italic accent words.
- Icons only where they help: GitHub and download arrow in the nav, OS logos (Simple Icons paths, inline) on download links, GitHub in the footer.
- Cut: ticker, "Meet Yesterlog", 8 feature cards, 5-step tour, Reports, tech-stack line. `app-mark.png` stays in `docs/` (used by icon generation).

## Status
- Done: `docs/index.html` rebuilt from the artboard (265 lines, was 509). On phones the GitHub nav link collapses to its icon so the header stays on one line.
- Verified in the browser at 1440 and 375: no horizontal overflow, no console errors, images load.
- Impeccable detector: 0 anti-patterns (was 34). Two advisories kept on purpose: the amber hatch means "unlogged time", and the grid is the timesheet motif.
- Done: week screenshot retaken for v3.5.0 (docs/screenshots/v3.5.0/dark-week.png); phones get a "Desktop app" note instead of the Download buttons (≤640px).
