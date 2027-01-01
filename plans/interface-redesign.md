# Interface redesign: "pencil and ink"

Goal: move the app to the approved mockups (design board, "Идея 4"): a compact one-row header, smaller day heads, Kanban columns and cards kept, the active-work dock as ticket stubs, a calmer palette where the only loud colour is time still owed.

## Decisions
- Staged over several PRs so each one can be checked in the running app.
- Sidebar keeps its icons; collapsed it is an icon-only rail (owner's request). Rows carry the ⌘-number. The sync status row is the "Sync now" control.
- Reports joins Labs (`labs.reports`). A fresh install shows Today, Week, Month, Reconstruct and Tickets; Reports, Review (`codeReview`) and Recap are off until switched on in Settings › Labs. Existing installs keep what they have: a missing flag still resolves to on, so nothing disappears on upgrade.
- Typeface: Archivo Variable, bundled through `@fontsource-variable/archivo` (no network). Figures use the condensed width.
- `--owed` marks hours missing against a target. For now it aliases `--red-soft`, so all 18 themes get a readable value without new theme tokens.
- The week layout switch keeps its "Summary / Timeline" labels.

## Stages
1. Done: Labs flag for Reports and focused defaults; sidebar; one-row week toolbar (replaces `WeekHeader` + `WeekViewStrip`); Archivo.
2. Done: week Summary columns (`src/styles/week-cards.css`): one-line day head with the hours on the right, 5px composition bar, one card per ticket, note or event, row actions floating over the card corner on hover. Today is a tonal column with a paper chip on the date. Day actions (vacation, log time) show on hover or focus. Not done here: the Timeline layout and the pending-recurring cards keep their old look.
3. Done: active-work dock as one 96px row (`src/styles/active-dock.css`): label and hint on the left, a rail of ticket stubs (grip, perforation, two notches), hide button on the right. A stub shows the key, one trailing fact (missing time, logged hours, or the status) and the title; status and epic or project are in the tooltip.
4. Pending: Today and Month on the compact toolbar; Month as a ruled grid.
5. Pending: Log time dialog and Settings layout.

## Verification
- Stage 1: see the PR for test, build and e2e results; checked in the demo at 1440, 1000 and 700px, dark and light, sidebar expanded and collapsed.

## Calm workspace (chosen 2026-12-29)

After stages 1 to 3 the direction changed from "pencil and ink" to "calm workspace" (Idea 5 on the ideas board), as the one style of the app in light and dark. The layout work of stages 1 to 3 stays; the look changes.

- Done: tokens in `src/styles/base.css` (sage accent on the `--blue` token, `--bg-soft`, `--bg-wash`, `--accent-soft`, `--ring-card`, `--ring-sheet`, larger radius scale, warm `--owed`), and `src/styles/calm.css`: the sheet-on-window frame, the week toolbar with a progress ring, borderless day columns with a wash for today, ring-edged ticket cards, one-line note and ritual rows, the dock as a soft tray.
- Done: the Log time dialog. Soft fields and chips, the entry type as a segmented track, and the day map as a full-height pane on the right: it shows what the day adds up to with this entry (logged, plus the entry, against the target) and the entry as the one solid block, with a visible bar on each edge for resizing. Hard-coded blue tints across the stylesheets now follow the accent token, and palette themes derive the new calm tokens.
- Done: Today and Month. Both get the same compact head as Week (44px ring, 20px sentence-case title, one muted line of figures). Today: timeline blocks as ring-edged cards tinted by the kind of time, the rail as soft cards with a round add button. Month: two small figure chips instead of the KPI band, day cells as ring-edged cards without rules between weeks, gap days marked by warm hours text instead of a red border, upcoming days as flat soft cells. Month labels from `src/domain/month.ts` are no longer upper-cased.
- Done: Settings head on the same compact pattern (small "Settings" label, 20px section title, one line of help), and the switch as a solid accent track when on.
- Done: suggestion cards (accent-wash cards with a round accept button, one line of meta), the week Timeline (the same day heads as Summary, no column rules, today on a wash), and the drag state of the dock (the dragged card leaves an outlined hole in the tray; the lifted copy is tilted).
- Not checked: the packaged Electron app, and the palette themes other than the two native ones.

## Style audit (2026-12-30)

One pass over every view, dialog and popover after 4.0.0, because older controls still looked like the previous style.

- Rule: a control is a soft fill, not an outline; the accent marks only what is on or what comes next.
- Done: `src/styles/primitives.css` (pill buttons, round icon buttons, soft segmented track), `src/styles/calm-controls.css` (toolbar, timeline day heads, fields, checkboxes, menus, Review, Reconstruct, Tickets, Reports, Recap, Settings), and labels in sentence case without mono.
- Checked in the demo: Tokyo Night, light and dark at 1440px, Tokyo Night at 1000px.
- Not checked: the packaged Electron app and the other palette themes.

## App icons and landing page (2026-12-30)

- Decided: Settings offers six week icons (Sage, Paper, Graphite, Night, Plum, Ink); Sage is the default.
- Done: `docs/index.html` in the calm style, light and dark by system setting, with the app's font served from `docs/fonts/` instead of Google Fonts. The hero draws the week the way the icon does; "Log Tuesday" fills the empty day.
- Done: landing screenshots come from the `landing` demo seed (see `docs/releasing.md`). Recap is no longer promoted there because it is off by default.
- Checked at 1440, 820 and 390px, light and dark. Not done: the marketing banners in `docs/media/` still use the previous icon.

## Feedback on 4.1.0 (2026-12-31)

- Done: the collapsed sidebar is 84px, the width of the macOS window buttons, with 44px square items, so the sheet starts to the right of the buttons.
- Done: one preview card (`src/components/TicketPreview.tsx`) for timeline blocks, suggestions, planned meetings, notes, and the ticket rows on Today. It opens after a short pause or on keyboard focus and adds the status and the start of the Jira description, one read-only request per ticket, kept for ten minutes.
- Done: "Touched today, not logged" and "Suggested, no free time" show the ticket title.
- Done: proposed and planned time on the timelines keeps its dash, but thin and faint over an almost empty block. Solid outlines, plain tints, hatching, dots, transparency and a fade were compared and not chosen.
- Not planned: zooming the timeline.
