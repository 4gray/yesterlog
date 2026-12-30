# Phone companion trial

## Goal

Find out whether a phone app for logging forgotten time can reuse Yesterlog's code on Native Shell (nsh.dev). The desktop app stays on Electron and does not depend on `companion/`.

## Done

- Today, ticket search, log time with drag and resize, and settings, on sample data or a Jira connection.
- Jira is the only shared state. New entries wait in a queue on the phone and are looked up in Jira before a resend; edits are compared with Jira first.
- The desktop's Jira client and day calendar are imported from `electron/`, `shared/` and `src/`, unchanged.
- Pairing with the desktop app by QR code and a 4-character key: see `plans/phone-pairing.md`.
- Tests run with `nsh test companion`. They are excluded from Vitest and do not run in CI.

## Open

- Run on an iPhone or Android simulator and against a real Jira site.
- Publish it on the stores (accepted as a first version on 2026-12-30).
