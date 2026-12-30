# Yesterlog companion (trial)

A phone app for logging time after work, built with [Native Shell](https://nsh.dev) 0.12. It reuses the desktop app's Jira client, day calendar and suggestions from `../electron`, `../shared` and `../src`, unchanged.

## Run

```sh
curl -fsSL https://nsh.dev/install.sh | NSH_VERSION=v0.12.0 sh
nsh run companion/App.tsx --target ios      # needs Xcode with an iOS simulator
nsh run companion/App.tsx --target android  # needs the Android SDK
nsh test companion                          # headless tests
nsh package companion/App.tsx --target web  # browser preview, sample data only
```

It opens with sample data. Settings connects a real Jira; entries are then really logged there. The token stays in memory and is asked for again after a restart.

## How it stays in step with the computer

Jira is the only shared state. The phone shows its last copy at once, reads Jira on opening (data older than 2 minutes) and on pull to refresh.

- A new entry is stored on the phone before it is sent. After a lost answer the ticket's worklogs are read first, so the entry is not logged twice.
- A change is compared with Jira's current version and asks before overwriting a newer one.

## Not there yet

- Pairing by QR code and key, and keeping the token in the system keychain.
- The desktop's weekly target, working days, private notes and commit suggestions; the target is 8h a day.
- Checks on an iPhone or Android device.
