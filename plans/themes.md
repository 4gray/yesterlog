# Themes (Ghostty-style palettes)

Goal: let the user pick one of 18 themes (Yesterlog Dark/Light + 16 popular
palettes from Ghostty's bundled set) in Settings › Appearance, or follow the
system with a light + dark pair. Source: canvas "Идея 1 · Темы в стиле Ghostty".

## Decisions
- `src/domain/themes.ts` is the single source: each theme has id, name, mode and
  13 base colors (bg, side, card, border, text, muted, accent, green, amber, red,
  purple, teal, onAccent) copied from the canvas.
- `deriveThemeTokens()` turns the 13 colors into the full token set from
  `base.css` (surfaces, rules, text ladder, accents, readable "-soft/-text"
  variants, ticket palette, ring fire). Readable variants are pushed toward the
  text color until they reach WCAG 4.5:1 on the canvas; on-accent picks the
  better of the palette value / bg / white.
- Yesterlog Dark/Light set no inline tokens: base.css stays authoritative.
- Other themes: `html[data-palette=<id>]` + inline custom properties on
  `<html>`, plus the existing `.theme-light/.theme-dark` mode class.
- Preference `{ follow, theme, light, dark }` stored as JSON under
  `yesterlog-theme` (legacy "light"/"dark" still parse). Follow system: a tile
  fills the slot of its own mode. A resolved token cache
  (`yesterlog-theme-cache`) lets index.html paint the right palette pre-React.
- Picker: filter (All/Dark/Light), 3-column tile grid with a mini preview and
  six swatches, Follow system switch with the light/dark pair summary. No search
  (18 items) and no separate preview panel (the whole app recolors live).
- Command palette toggle flips to the same family's other mode when it exists.
- Demo `?theme=` accepts a theme id as well as light/dark.

## Status
- [x] domain + tests (parse, resolve, derive, contrast for all 18)
- [x] hook + pre-paint script
- [x] Appearance picker
- [x] browser check across themes; tests; build; e2e
- [x] DESIGN.md: theme section
