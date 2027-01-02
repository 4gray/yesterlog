# Releasing Yesterlog

[← Back to the main README](../README.md)

Use the repository `/release` skill for the canonical end-to-end release flow.
Commit product changes before bumping the version; `npm version` requires a
clean working tree.

## Release flow

Run the complete local verification:

```bash
npm run release:dry-run
```

Then create the release commit and tag:

```bash
npm run release:patch     # or release:minor / release:major
npm run release:push      # push commit and tag
```

`npm version` updates `package.json` and `package-lock.json`, creates the
release commit, and tags `vX.Y.Z`.

## GitHub Actions

Pushes to `main` run unit tests, renderer E2E, and the production build through
[`ci.yml`](../.github/workflows/ci.yml).

Pushing a version tag triggers
[`release.yml`](../.github/workflows/release.yml). The workflow tests, builds,
and packages Yesterlog on native macOS, Windows, and Linux runners. It creates
or updates a **draft** GitHub Release with installers, updater metadata, and
blockmaps attached.

Leave the GitHub Release as a draft unless publication is explicitly intended.

## Local packaging

```bash
npm run dist:mac
npm run dist:win
npm run dist:linux
```

Artifacts are written under `release/`.

## Snap Store

Yesterlog uses electron-builder's `core24` Snap target with strict confinement.
The Snap has outbound network access for configured integrations, home access
for imports and exports, and the normal Electron desktop interfaces.

Build and install a local Snap:

```bash
npm run dist:snap
sudo snap install --dangerous release/*.snap
snap connections yesterlog
yesterlog
```

One-time Store setup:

1. Sign in and reserve the name:

   ```bash
   snapcraft login
   snapcraft register yesterlog
   ```

2. Export a restricted login. Set `SNAP_LOGIN_EXPIRES` to an ISO-8601 UTC
   timestamp:

   ```bash
   export SNAP_LOGIN_EXPIRES="YYYY-MM-DDTHH:MM:SSZ"
   snapcraft export-login \
     --snaps=yesterlog \
     --channels=edge \
     --acls=package_access,package_push,package_update,package_release \
     --expires="$SNAP_LOGIN_EXPIRES" \
     snapcraft-login.txt
   ```

3. Save the file contents as the GitHub Actions secret
   `SNAPCRAFT_STORE_CREDENTIALS`.
4. Set the repository variable `SNAP_STORE_PUBLISH_ENABLED=true`.
5. Use [the Snap listing checklist](./snap-store-listing.md) for copy and media.

Tagged builds publish to `edge` when Store publication is enabled. After
testing the exact revision, promote it without rebuilding:

```bash
snapcraft revisions yesterlog
snapcraft release yesterlog <revision> candidate
snapcraft release yesterlog <revision> stable
```

Test both Wayland and X11. Verify launch and icon integration, Jira reads and
writes, Bitbucket sync, optional AI, links, reminders, clipboard, import/export,
settings persistence, and Snap-managed update behavior.

## Phone app for Android

[`companion.yml`](../.github/workflows/companion.yml) tests the phone app and
builds its APK on pull requests that touch it. With the repository variable
`COMPANION_APK_ENABLED=true`, a version tag also signs the APK with the release
key and attaches it to the draft as `Yesterlog-X.Y.Z-android.apk`. It takes the
version of the desktop app. When this job fails, the desktop release still comes
out, without an APK.

To try a signed APK without a release, run the workflow by hand on GitHub and
download `yesterlog-android` from that run.

The release key exists since January 2027. Its certificate is pinned as
`CERTIFICATE_SHA256` in the workflow, which fails with any other key. It was
set up like this:

```bash
keytool -genkeypair -keystore yesterlog-android.jks -alias yesterlog \
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Yesterlog"
base64 < yesterlog-android.jks | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD
gh variable set COMPANION_APK_ENABLED --body true
```

- **Keep a copy of the key and its password outside GitHub.** Android installs an
  update only when it is signed with the same key. Without it, everyone has to
  remove the app first and loses what is waiting to be sent.
- **Google Play:** before the first open test or production release, give Play
  this key as the app signing key ("use your own key"). Then the APK from GitHub
  and the app from Play can update each other.
- **Developer verification:** Google plans to extend it to all countries in 2027.
  After that an APK from an unregistered developer needs extra steps to install.
  Register the app ID and this key in Play Console before then.
  See [Google's guide](https://developer.android.com/developer-verification/guides).

## Release screenshots

Generate deterministic light and dark screenshots:

```bash
npm run screenshots
```

Install the Playwright browser once if needed:

```bash
npm run screenshots:install-browser
```

Useful overrides:

```bash
npm run screenshots -- --seed blog-1 --today 2026-06-17 --viewport 1600x1000
npm run screenshots -- --views week,reports,recap --themes dark --out screenshots/blog-1
```

The landing page (`docs/index.html`) has its own pictures and its own demo week, where only Tuesday is empty:

```bash
npm run screenshots -- --seed landing --today 2026-06-19 --views week --viewport 1360x780 --scale 2 --out docs/media/landing
npm run screenshots -- --seed landing --today 2026-06-19 --views week --viewport 1360x780 --scale 2 --clip 204,78,452,462 --out docs/media/landing/phone
```

Keep `docs/screenshots/v<version>/` as published: release notes link to those files.

The script uses in-memory demo data and writes PNGs to the configured output
directory.

Generate the Snap featured banner and GitHub social preview:

```bash
npm run media:banners
```

The command composites the Yesterlog icon and a real product screenshot over
the art-directed plates in `assets/marketing/`, validates output dimensions and
file-size limits, and writes the PNGs to `docs/media/`.

## macOS signing and notarization

The release workflow signs and notarizes macOS packages with an Apple Developer
ID. Configure these repository secrets:

| Secret | Value |
| --- | --- |
| `MAC_CSC_LINK` | Base64-encoded `.p12` containing the Developer ID Application certificate and private key |
| `MAC_CSC_KEY_PASSWORD` | Password used when exporting the `.p12` |
| `APPLE_API_KEY_BASE64` | Base64-encoded App Store Connect API key `.p8` |
| `APPLE_API_KEY_ID` | App Store Connect API key ID |
| `APPLE_API_ISSUER` | App Store Connect issuer ID |
| `APPLE_TEAM_ID` | Apple Developer Team ID |

Create the Developer ID Application certificate in Apple Developer, install it
in Keychain Access, and export it from **My Certificates** as a
password-protected `.p12`.

Create the notarization key in App Store Connect under **Users and Access →
Integrations → App Store Connect API → Team Keys** with the Developer role.

Encode the files before adding them as secrets:

```bash
base64 -i DeveloperIDApplication.p12 | tr -d '\n' | pbcopy
base64 -i AuthKey_XXXXXXXXXX.p8 | tr -d '\n' | pbcopy
```

Windows packages are currently unsigned.
