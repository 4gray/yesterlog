# App icon variants

The default icon and the choices in Settings › Appearance are SVGs in `../../src/assets/app-icons/`, listed in `../../shared/appIcons.ts`. A `-small.svg` next to an icon is its simpler drawing for 48px and below.

The previous icon, offered as Classic, is the Flat Cobalt artwork in `../app-icon.png`. Its source and the retained alternatives live under [`legacy-flat/`](legacy-flat/README.md):

- `01-flat-cobalt.png` — the Classic app icon.
- `02-flat-black.png` — retained monochrome-dark alternative.
- `03-flat-white.png` — retained monochrome-light alternative.
- `flat-cobalt-mark.png` — frameless brand mark for large marketing artwork.

Run `npm run assets:icons` after changing an icon or the default to regenerate the Electron, platform, renderer, favicon, README, and website assets.
