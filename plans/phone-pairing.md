# Phone pairing

## Goal

Connect the phone companion without typing a Jira token on the phone: scan a code on the computer, type four characters, done.

## Decisions

- **No token in the QR code.** Four characters can be guessed from a photo of a code that holds the encrypted token. Instead the computer hands the login over itself and stops after five wrong keys.
- **Local network, no server.** The computer opens a random port only while the code is shown (five minutes at most). The code carries its addresses and a one-time public key.
- **Encrypted HTTP.** The phone runtime cannot open raw sockets to an address it learns at run time, so messages are sealed with X25519, HKDF and AES-GCM and sent over plain HTTP.
- **The key appears after the scan**, so a code on a shared screen does not show it.
- **Optional token for the phone**, so a lost phone can be revoked alone.
- **Bitbucket goes along** when it is connected on the computer, so the phone can suggest time from commits and reviews. "Include Bitbucket" in Settings › Phone leaves it out. The message field is optional, so either side may be older.
- **Off by default**: the section shows after turning on "Phone companion" in Settings › Labs, until the phone app is published.

## Files

- `shared/phonePairing.ts`: messages, code format, encryption.
- `electron/phonePairing.ts`: the listener; `src/components/PhonePairing.tsx`: Settings › Phone.
- `companion/src/pairing.ts`, `bitbucket.ts`, `Scan.tsx`, `EnterKey.tsx`, `vault.ts`; `companion/ext/companion-vault`: Keychain and Keystore access.
- `companion/scanner/`: the camera page, built into `companion/src/scannerPage.ts`.

## Verification

- `npm run test`, `npm run build`, `nsh test companion`.
- Desktop window and phone app together over the network, with a photographed code (done on Linux with a simulated camera).
- iPhone 18 Pro simulator (iOS 27.2): all screens, dragging, pairing by link, a wrong key, and the Keychain across a restart.
- Android 16 emulator: the same screens, pairing by link, a wrong key, and the login across a restart, Disconnect and a reinstall.

## Open

- A real iPhone: camera, local network prompt, real Jira and Bitbucket logins.
- Before publishing: `nsh package` signs with the wildcard Keychain group of the profile (`<team>.*`), so other apps of the same team could read the login. Name the app's own group in `ios.entitlements`.
- A real Android phone.
- Firewall prompts on macOS and Windows.
