# What's new and the phone hint

## Goal

Tell people about new features in words and pictures a non-technical user understands, and make sure they see that a phone app exists. Mockups: "Идея 7" on the ideas board.

## Decisions

- **A card after an update**, bottom right, at most three novelties. It shows once per entry and stays until closed. Releases with only fixes have no entry and no card.
- **Seen version in localStorage** (`yesterlog-whats-new-seen`). Nobody has it yet, so an existing user, recognized by a Jira connection at launch, gets the card; a fresh install counts the current entry as seen.
- **Content ships in the build** (`src/domain/whatsNew.ts`): works offline and matches the version. GitHub release notes stay available from the dialog and from the update prompt.
- **Pictures are drawn with theme tokens**, not screenshots: they fit all 18 themes and need no files. `npm run screenshots -- --whats-new` exports them as PNGs.
- **Phone hint in the sidebar**, a phone icon with a dot when collapsed. It waits until time has been logged and the card is closed, and goes for good when closed or when a phone connects.
- **The hint is off until the phone app can be downloaded**: it turns on when `PHONE_APP_LINKS` in `src/domain/phoneApp.ts` is filled in. Preview it with `?demo=1&phoneHint=1`.
- **Settings › Phone** says what the app is for, then where to get it, then connects it. The download step shows only with `PHONE_APP_LINKS`, so testers see just the connection. What is sent is named next to "Show code"; the full list, "Include Bitbucket" and the separate token are in the two foldouts below.

## Open, for the release that publishes the phone app

- Fill in `PHONE_APP_LINKS`. `download` needs a page that opens the right store for the phone; it does not exist yet.
- "New" label next to Phone in the settings list until it is opened.
- Remove the Phone companion switch from Labs.
- A What's new item for the phone app.

## Verification

- Unit tests, renderer E2E, type check and build; rendered in light, dark and Nord, expanded and collapsed sidebar, and at phone width.
