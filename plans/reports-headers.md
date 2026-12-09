# Unified Reports headers and tabs

Goal: from the UI audit — every Reports tab changed shape when switching (Summary: ring + hero figure; Composition / Focus / Trends / Code review: one-line eyebrow; PR analytics: its own pill + H1). Make the tabs read as one page.

## Decisions
- One `ReportPageHeader` for all six tabs: eyebrow line on top, then one figure line (same size everywhere), optional details row, controls on the right.
- Week tabs share the eyebrow `REPORTS · WEEK 25 · JUN 15–21` (the active tab already names the page, so the eyebrow no longer repeats it) and the same controls: "Write the recap" (when Recap is on in Labs) + week navigator. Focus, Trends and Code review gain the recap action that Summary and Composition already had.
- Summary drops the progress ring (hero figures stay on Today / Week / Month); its billable split and category legend move to the header's details row.
- PR analytics uses the same header: eyebrow `REPORTS · BITBUCKET`, title as the figure line, Refresh as the control. Its own filters and period stay.
- Tabs in sans sentence case instead of mono caps.
- Charts lose their card frames (`ReportPanel`, insight callout, empty state): grouped by spacing and headings on the page background.
- Out of scope (follow-ups from the audit): moving PR analytics / Code review out of Reports, KPI-tile pruning, "mono only for data" across the app.

- Trends without an earlier week says "no earlier week to compare yet" instead of a bare week code.

## Status
- Done. `npm run test` (1090 passed) and `npm run build` green. Verified all six tabs in the demo at 1440×900 and Summary at 1024×768: same header shape, recap action on every week tab, no card frames around charts.
