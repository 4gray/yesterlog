# Calm app icons and an icon picker

**Goal:** icons that match the calm workspace look, and a choice between several of them in Settings.

**Decisions**
- Motif: vertical day columns split into blocks of different heights, with hours shown as a clock block or a dial.
- Dropped: a five-bar week (read as an analytics chart), a "Y" of blocks, a now-line (too fine at 16px).
- The choice is a local UI preference (`yesterlog-app-icon`), included in backups. It changes the Dock or window icon at runtime; the installed bundle, installer and shortcuts keep the shipped icon.
- The shipped default stays Classic until the user picks a new one.

**Pending**
- User picks the default. Then point `assets/app-icon.png` and `DEFAULT_APP_ICON` at it, regenerate all icon targets, and update the docs site mark and README.

**Verification:** unit tests, renderer E2E, build, Settings in light, dark and 390px, a real Electron run with a temporary profile, packaged macOS resources. Not checked: Windows and Linux.
