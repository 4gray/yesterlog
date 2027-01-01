# Yesterlog companion (trial)

A phone app for logging time after work, built with [Native Shell](https://nsh.dev) 0.12. It reuses the desktop app's Jira client, day calendar and suggestions from `../electron`, `../shared` and `../src`, unchanged.

## Run

```sh
curl -fsSL https://nsh.dev/install.sh | NSH_VERSION=v0.12.0 sh
node companion/widget/build.mjs ios         # once, and after changing widget/; `android` for Android
nsh run companion/App.tsx --target ios      # needs Xcode with an iOS simulator
nsh run companion/App.tsx --target android  # needs the Android SDK
nsh test companion                          # headless tests
node companion/scanner/build.mjs            # after changing scanner/scanner.js
nsh package companion/App.tsx --target web  # browser preview, sample data only
```

`nsh run` does not register the `yesterlog://` link. To open a pairing link in a simulator, which has no camera, install the app with `nsh package companion/App.tsx --target ios-simulator --run`, then `xcrun simctl openurl booted '<link>'`.

Phone builds also need a [Rust toolchain](https://rustup.rs) with the targets `aarch64-apple-ios` and `aarch64-apple-ios-sim`, or `aarch64-linux-android` and `armv7-linux-androideabi` with the Android NDK: `ext/companion-vault` keeps the login.

It opens with sample data. Settings connects a real Jira; entries are then really logged there.

## Connect it to the computer

1. On the computer, turn on **Phone companion** in Settings › Labs, then open **Settings › Phone** and choose **Show code**.
2. On the phone, open Settings, choose **Scan the code** and type the four characters the computer then shows.

Both devices need to be on the same network, and the computer's firewall has to let Yesterlog accept connections. Jira details can also be entered by hand.

- The code holds the computer's local address and a public key made for this one pairing, never the token. Messages are encrypted between the two devices (X25519, HKDF, AES-GCM; `shared/phonePairing.ts`).
- The computer listens only while the code is shown: at most five minutes, five wrong keys or one phone.
- The phone gets the Jira site, email, token, weekly target and working days, and the Bitbucket email, token, workspace and repositories if they are set up and **Include Bitbucket** is on. A separate Jira token for the phone can be entered first, so a lost phone can be revoked alone.
- The login stays on this phone only: in the Keychain on iOS, and on Android in a file encrypted with a key from the Android Keystore and left out of backups.

## How it stays in step with the computer

Jira is the only shared state. The phone shows its last copy at once, reads Jira on opening (data older than 2 minutes) and on pull to refresh.

- A new entry is stored on the phone before it is sent. After a lost answer the ticket's worklogs are read first, so the entry is not logged twice.
- A change is compared with Jira's current version and asks before overwriting a newer one.

## Suggestions

They are worked out on the phone from your own comments and changes in Jira and, once the computer has handed Bitbucket over, from your commits and reviews of today and yesterday, with the desktop's rules. Swipe one to either side to dismiss it for that day; the refresh button reads both again and fills the freed time. When Bitbucket is slow or refuses the token, Jira's suggestions still appear and Settings says what is wrong (`src/bitbucket.ts`). A phone connected before this existed has to scan the code again.

## Widget

The home screen widget shows what is left to log today. Its button opens a new entry (`yesterlog://log`). Native Shell only packs widgets, so this one is written in Swift (`widget/ios`) and Java (`widget/android`, `android/res`); `nsh.json` lists what `widget/build.mjs` makes of them.

- The app hands over today's numbers whenever they change (`src/widget.ts`). About every half hour, as far as the system allows, the widget also reads today's worklogs from Jira itself, so time logged on the computer counts too.
- On iOS the widget is a program of its own: it gets a copy of the Jira site, email and token in a Keychain group it shares with the app, and nothing else of the login. On Android it runs inside the app. Disconnecting Jira removes both.
- It always has Yesterlog's own colors, in the phone's light or dark mode.
- A signed iOS build needs a second `--profile` for `io.github.fourgray.yesterlog.companion.today`, unless one wildcard profile covers both.

In the iOS simulator `nsh` 0.12 signs the widget in a way macOS refuses to start. After `nsh package … --target ios-simulator`, sign it again and install:

```sh
codesign -f -s - .nsh/out/Yesterlog.app/PlugIns/TodayWidget.appex
codesign -f -s - .nsh/out/Yesterlog.app
xcrun simctl install booted .nsh/out/Yesterlog.app
```

## Themes

The app follows the phone's light or dark appearance; Settings › Theme can fix one of them and offers the desktop themes that exist in both modes (`src/theme.ts`, palettes from `../src/domain/themes.ts`).

## Not there yet

- The desktop's private notes.
- Checks on a real iPhone or Android device, including the camera, and against a real Jira site.
