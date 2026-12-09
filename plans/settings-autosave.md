# Settings autosave

## Goal
Replace the "Save settings" button (Jira, Bitbucket, AI, Tracking) with autosave so every
Settings section follows one model, as Appearance, Labs and Recurring already do.

## Decisions
- Edits go through `editDraft`; a 700 ms debounce then cleans the draft (trim, normalize
  URL/repos/bucket key, clamp target) and persists it to IndexedDB + app `settings`.
- The draft the user is typing into is never rewritten mid-edit (no cursor jumps from
  trimming). It is replaced by the cleaned settings when the user leaves Settings, and any
  pending save is flushed at that moment.
- Nothing saves during boot, so stored settings are never overwritten by defaults.
- No toast per save; the header shows "Saving…" / "Changes save automatically". A failed
  write shows an error toast.
- "Dirty" now means "a save is pending" (≤ 700 ms): the quit guard still uses it. The
  sidebar "unsaved changes" dot is removed.
- Backup export/restore treat a pending save as "busy" and wait for it; the "discard unsaved
  settings" checkbox and its CSS are gone.
- The hint shows only on sections that are pure settings fields (Jira, Bitbucket, AI,
  Tracking, Appearance, Labs); Recurring and Data keep their own explicit actions.
- Ticket reload on settings change is unchanged (it already ran on every Save); a half-typed
  Jira URL only sets the Tickets error state, no toast.

## Status
- Done. `npm run test` (1119 passed, new `useSettingsAutosave.test.tsx`), `npm run build` green.
- Demo checked at 1280: typing shows "Saving…" then "Changes save automatically" without
  losing focus; a new weekly target reaches Week and survives leaving Settings; no console
  errors. Demo does not write IndexedDB — persistence is covered by unit tests and the
  updated backup E2E (not run locally: Playwright browser not installed).
