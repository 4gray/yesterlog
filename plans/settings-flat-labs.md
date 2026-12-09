# Flat Settings and Labs

Goal: from the UI audit — remove the panel-in-panel look from Settings, and let users switch off features that are not about logging time (Labs), so the sidebar focuses on Today, Week, Month, Tickets and Reports.

## Decisions
- Labs flags live in `AppSettings.labs` (optional), resolved by `src/domain/labs.ts`.
  - Features: `reconstruct`, `codeReview` (Review view + Code review / PR analytics report tabs; still also needs Bitbucket), `notes`, `recap`, `insightReports` (Composition + Focus report tabs).
  - New installs (`DEFAULT_SETTINGS`): reconstruct and code review on, notes / recap / insight reports off.
  - Existing installs, old backups and the demo have no `labs` field → everything stays on, so nothing disappears on upgrade. Users turn features off in Settings → Labs.
- Labs toggles apply and save immediately (like Appearance), not through "Save settings"; turning a feature off keeps its local data.
- A disabled view redirects to Week (generalises the existing Review-without-Bitbucket redirect); hash routes, ⌘1…⌘9 shortcuts and command palette follow the visible nav. Recap entry links (Week, Month, Reports) hide when Recap is off.
- Settings layout: no card around sections; groups separated by a heading and a hairline. Section rail without icons and hint lines. Field captions in sans sentence case inside Settings. Callouts become plain hint text; the AI "Core vs With AI" comparison cards and the "Every hour stays available" callout are removed (their message is already in the subtitle / field hint).
- "Save settings" stays for Jira, Bitbucket, AI and Tracking (autosave is a separate change).

- The AI privacy callout ("Stays on your machine" / cloud warning) keeps its frame: it is a real privacy signal, not decoration.
- Backups validate the optional `labs` object; old backups without it restore with every feature on.

## Status
- Done. `npm run test` (1090 passed) and `npm run build` are green. Verified in the demo at 1440×900: flat Jira, Bitbucket, AI and Tracking sections. Labs toggles hide the Notes and Recap sidebar items, the Composition and Focus report tabs, and the Recap links. `#/notes` redirects to Week while Notes is off. No console errors.
