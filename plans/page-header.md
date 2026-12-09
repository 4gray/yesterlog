# One page header for secondary views

## Goal
Review, Reconstruct and Tickets each had a one-line "compact" header (eyebrow + 20px figure + mono sub), while Reports moved to a two-line header in #54. Give every secondary view the same header so moving between them never changes the page's shape.

## Decisions
- Extract Reports' `ReportPageHeader` into `src/components/PageHeader.tsx` (`PageHeader`): eyebrow (mono kicker) → one 30px figure line with unit + sans caption → optional details → optional full-width row below (Tickets filters); controls on the right.
- CSS moves from `reports.css` (`.report-page-*`) to `primitives.css` (`.page-header*`). The old `.compact-header-row` styles are removed.
- Month stays on the Week header (ring + hero figure): Week and Month are the calendar pair and already share `week-headline`; moving only Month would split that pair.
- Review keeps its purple figure; Reconstruct's caption drops the leading "·".
- Review's primary button reads "Log 2 sessions" (sentence case, matching #56).

## Status
- Done. `npm run test` (1090 passed), `npm run build` green.
- Verified Review, Reconstruct (dark + light), Tickets (light) and Reports Summary at 1440×900, Review and Reconstruct at 1024×768; no console errors.
- Removed dead CSS: `.compact-header-row`, `.reports-header*`, `.reports-figure-row`, `.reports-actions`, old `.review-header` / `.recon-header` / `.tickets-header` blocks and unused responsive overrides.
- Not run: `npm run e2e:renderer` (local Playwright browser missing).
