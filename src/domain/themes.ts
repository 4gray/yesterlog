/**
 * App themes. Yesterlog Dark/Light are the native themes defined in
 * styles/base.css; the rest are popular palettes from Ghostty's bundled
 * collection (iTerm2-Color-Schemes). Each palette carries 13 base colors and
 * `deriveThemeTokens` expands them into the full token set from base.css.
 */

export type ThemeModeName = "light" | "dark";

export interface ThemePalette {
  bg: string;
  side: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  green: string;
  amber: string;
  red: string;
  purple: string;
  teal: string;
  onAccent: string;
}

export interface AppTheme {
  id: string;
  name: string;
  family: string;
  mode: ThemeModeName;
  /** Native themes use base.css as is and set no inline tokens. */
  native?: boolean;
  palette: ThemePalette;
}

const theme = (id: string, name: string, family: string, mode: ThemeModeName, palette: ThemePalette, native = false): AppTheme => ({
  id,
  name,
  family,
  mode,
  native,
  palette
});

export const APP_THEMES: readonly AppTheme[] = [
  theme("yesterlog-dark", "Yesterlog Dark", "Yesterlog", "dark", { bg: "#201f1c", side: "#181715", card: "#2a2926", border: "#3d3b36", text: "#e3e1db", muted: "#a8a59d", accent: "#a9c4ad", green: "#3ecf8e", amber: "#e0a44a", red: "#e05d5d", purple: "#bda6f5", teal: "#6bd0c2", onAccent: "#18201a" }, true),
  theme("yesterlog-light", "Yesterlog Light", "Yesterlog", "light", { bg: "#f8f7f4", side: "#ecebe6", card: "#ffffff", border: "#d9d6cf", text: "#2f2e2a", muted: "#6a6861", accent: "#4f6b55", green: "#15885d", amber: "#9a6a16", red: "#c94f47", purple: "#7a52d6", teal: "#1f8a7c", onAccent: "#ffffff" }, true),
  theme("catppuccin-mocha", "Catppuccin Mocha", "Catppuccin", "dark", { bg: "#1e1e2e", side: "#181825", card: "#313244", border: "#45475a", text: "#cdd6f4", muted: "#a6adc8", accent: "#89b4fa", green: "#a6e3a1", amber: "#f9e2af", red: "#f38ba8", purple: "#cba6f7", teal: "#94e2d5", onAccent: "#11111b" }),
  theme("catppuccin-latte", "Catppuccin Latte", "Catppuccin", "light", { bg: "#eff1f5", side: "#e6e9ef", card: "#ffffff", border: "#ccd0da", text: "#4c4f69", muted: "#5c5f77", accent: "#1e66f5", green: "#40a02b", amber: "#df8e1d", red: "#d20f39", purple: "#8839ef", teal: "#179299", onAccent: "#ffffff" }),
  theme("dracula", "Dracula", "Dracula", "dark", { bg: "#282a36", side: "#21222c", card: "#343746", border: "#44475a", text: "#f8f8f2", muted: "#a3acd6", accent: "#bd93f9", green: "#50fa7b", amber: "#ffb86c", red: "#ff5555", purple: "#ff79c6", teal: "#8be9fd", onAccent: "#21222c" }),
  theme("nord", "Nord", "Nord", "dark", { bg: "#2e3440", side: "#272c36", card: "#3b4252", border: "#4c566a", text: "#eceff4", muted: "#b4bccc", accent: "#88c0d0", green: "#a3be8c", amber: "#ebcb8b", red: "#bf616a", purple: "#b48ead", teal: "#8fbcbb", onAccent: "#2e3440" }),
  theme("gruvbox-dark", "Gruvbox Dark", "Gruvbox", "dark", { bg: "#282828", side: "#1d2021", card: "#3c3836", border: "#504945", text: "#ebdbb2", muted: "#bdae93", accent: "#fabd2f", green: "#b8bb26", amber: "#fe8019", red: "#fb4934", purple: "#d3869b", teal: "#8ec07c", onAccent: "#282828" }),
  theme("gruvbox-light", "Gruvbox Light", "Gruvbox", "light", { bg: "#fbf1c7", side: "#f2e5bc", card: "#fdf8e1", border: "#d5c4a1", text: "#3c3836", muted: "#665c54", accent: "#076678", green: "#79740e", amber: "#af3a03", red: "#9d0006", purple: "#8f3f71", teal: "#427b58", onAccent: "#fbf1c7" }),
  theme("tokyo-night", "Tokyo Night", "Tokyo Night", "dark", { bg: "#1a1b26", side: "#16161e", card: "#24283b", border: "#3b4261", text: "#c0caf5", muted: "#a9b1d6", accent: "#7aa2f7", green: "#9ece6a", amber: "#e0af68", red: "#f7768e", purple: "#bb9af7", teal: "#7dcfff", onAccent: "#16161e" }),
  theme("solarized-dark", "Solarized Dark", "Solarized", "dark", { bg: "#002b36", side: "#00222b", card: "#073642", border: "#1d4b56", text: "#eee8d5", muted: "#93a1a1", accent: "#268bd2", green: "#859900", amber: "#b58900", red: "#dc322f", purple: "#6c71c4", teal: "#2aa198", onAccent: "#fdf6e3" }),
  theme("solarized-light", "Solarized Light", "Solarized", "light", { bg: "#fdf6e3", side: "#eee8d5", card: "#fffbef", border: "#d9d2bf", text: "#073642", muted: "#586e75", accent: "#268bd2", green: "#5f6e00", amber: "#8a6900", red: "#c42a27", purple: "#5b60b3", teal: "#1d7f78", onAccent: "#fdf6e3" }),
  theme("rose-pine", "Rosé Pine", "Rosé Pine", "dark", { bg: "#191724", side: "#14121e", card: "#1f1d2e", border: "#2e2b45", text: "#e0def4", muted: "#a8a4c4", accent: "#c4a7e7", green: "#9ccfd8", amber: "#f6c177", red: "#eb6f92", purple: "#ebbcba", teal: "#3e8fb0", onAccent: "#191724" }),
  theme("rose-pine-dawn", "Rosé Pine Dawn", "Rosé Pine", "light", { bg: "#faf4ed", side: "#f2e9e1", card: "#fffaf3", border: "#dfdad9", text: "#575279", muted: "#6a6588", accent: "#907aa9", green: "#286983", amber: "#b06d10", red: "#b4637a", purple: "#d7827e", teal: "#56949f", onAccent: "#ffffff" }),
  theme("one-dark", "One Dark", "Atom", "dark", { bg: "#282c34", side: "#21252b", card: "#2c313a", border: "#3e4451", text: "#d7dae0", muted: "#9da5b4", accent: "#61afef", green: "#98c379", amber: "#e5c07b", red: "#e06c75", purple: "#c678dd", teal: "#56b6c2", onAccent: "#21252b" }),
  theme("github-dark", "GitHub Dark", "GitHub", "dark", { bg: "#0d1117", side: "#010409", card: "#161b22", border: "#30363d", text: "#e6edf3", muted: "#8d96a0", accent: "#58a6ff", green: "#3fb950", amber: "#d29922", red: "#f85149", purple: "#bc8cff", teal: "#39c5cf", onAccent: "#0d1117" }),
  theme("github-light", "GitHub Light", "GitHub", "light", { bg: "#ffffff", side: "#f6f8fa", card: "#ffffff", border: "#d0d7de", text: "#1f2328", muted: "#59636e", accent: "#0969da", green: "#1a7f37", amber: "#9a6700", red: "#cf222e", purple: "#8250df", teal: "#1b7c83", onAccent: "#ffffff" }),
  theme("kanagawa-wave", "Kanagawa Wave", "Kanagawa", "dark", { bg: "#1f1f28", side: "#16161d", card: "#2a2a37", border: "#363646", text: "#dcd7ba", muted: "#a6a69c", accent: "#7e9cd8", green: "#98bb6c", amber: "#e6c384", red: "#ff5d62", purple: "#957fb8", teal: "#7aa89f", onAccent: "#16161d" }),
  theme("everforest-dark", "Everforest Dark", "Everforest", "dark", { bg: "#2d353b", side: "#232a2e", card: "#343f44", border: "#475258", text: "#d3c6aa", muted: "#9da9a0", accent: "#a7c080", green: "#83c092", amber: "#dbbc7f", red: "#e67e80", purple: "#d699b6", teal: "#7fbbb3", onAccent: "#232a2e" })
];

export type ThemeId = string;

export const DEFAULT_DARK_THEME_ID = "yesterlog-dark";
export const DEFAULT_LIGHT_THEME_ID = "yesterlog-light";

const THEMES_BY_ID = new Map(APP_THEMES.map((item) => [item.id, item]));

export const findTheme = (id: string | null | undefined): AppTheme | undefined => (id ? THEMES_BY_ID.get(id) : undefined);

const themeOrDefault = (id: string | null | undefined, mode: ThemeModeName): AppTheme => {
  const found = findTheme(id);
  if (found && found.mode === mode) return found;
  return THEMES_BY_ID.get(mode === "light" ? DEFAULT_LIGHT_THEME_ID : DEFAULT_DARK_THEME_ID)!;
};

/* ------------------------------ preference ------------------------------ */

export interface ThemePreference {
  /** Switch between `light` and `dark` with the OS appearance. */
  follow: boolean;
  /** The single theme used when `follow` is off. */
  theme: ThemeId;
  light: ThemeId;
  dark: ThemeId;
}

export const DEFAULT_THEME_PREFERENCE: ThemePreference = {
  follow: true,
  theme: DEFAULT_DARK_THEME_ID,
  light: DEFAULT_LIGHT_THEME_ID,
  dark: DEFAULT_DARK_THEME_ID
};

/**
 * Reads the stored preference. Accepts the legacy "light" / "dark" values
 * (a fixed Yesterlog theme) and falls back to following the system.
 */
export const parseThemePreference = (raw: string | null | undefined): ThemePreference => {
  if (raw === "light" || raw === "dark") {
    return { ...DEFAULT_THEME_PREFERENCE, follow: false, theme: raw === "light" ? DEFAULT_LIGHT_THEME_ID : DEFAULT_DARK_THEME_ID };
  }
  if (!raw) return { ...DEFAULT_THEME_PREFERENCE };
  try {
    const value = JSON.parse(raw) as Partial<ThemePreference>;
    if (!value || typeof value !== "object") return { ...DEFAULT_THEME_PREFERENCE };
    return {
      follow: typeof value.follow === "boolean" ? value.follow : DEFAULT_THEME_PREFERENCE.follow,
      theme: findTheme(value.theme)?.id ?? DEFAULT_THEME_PREFERENCE.theme,
      light: themeOrDefault(value.light, "light").id,
      dark: themeOrDefault(value.dark, "dark").id
    };
  } catch {
    return { ...DEFAULT_THEME_PREFERENCE };
  }
};

export const serializeThemePreference = (preference: ThemePreference) => JSON.stringify(preference);

export const resolveTheme = (preference: ThemePreference, systemLight: boolean): AppTheme => {
  if (!preference.follow) return findTheme(preference.theme) ?? themeOrDefault(null, "dark");
  return systemLight ? themeOrDefault(preference.light, "light") : themeOrDefault(preference.dark, "dark");
};

/** Picking a tile: fills the slot of the theme's own mode while following the system. */
export const pickTheme = (preference: ThemePreference, id: ThemeId): ThemePreference => {
  const picked = findTheme(id);
  if (!picked) return preference;
  if (!preference.follow) return { ...preference, theme: picked.id, [picked.mode]: picked.id };
  return { ...preference, [picked.mode]: picked.id };
};

export const setFollowSystem = (preference: ThemePreference, follow: boolean, current: AppTheme): ThemePreference =>
  follow ? { ...preference, follow, [current.mode]: current.id } : { ...preference, follow, theme: current.id };

/** The same family's theme in the other mode, else the Yesterlog one. */
export const counterpartTheme = (current: AppTheme): AppTheme => {
  const mode: ThemeModeName = current.mode === "dark" ? "light" : "dark";
  return APP_THEMES.find((item) => item.family === current.family && item.mode === mode) ?? themeOrDefault(null, mode);
};

/* ------------------------------ color math ------------------------------ */

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
};

const toHex = (rgb: Rgb) =>
  `#${rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;

/** sRGB mix: `amount` of `b` into `a` (0 = a, 1 = b). */
export const mixColors = (a: string, b: string, amount: number) => {
  const ca = toRgb(a);
  const cb = toRgb(b);
  return toHex([0, 1, 2].map((i) => ca[i] + (cb[i] - ca[i]) * amount) as Rgb);
};

const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastRatio = (a: string, b: string) => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

/** Moves `color` toward `toward` in small steps until it reaches `min` contrast on `bg`. */
export const ensureContrast = (color: string, bg: string, toward: string, min: number) => {
  let result = color;
  for (let step = 1; step <= 20 && contrastRatio(result, bg) < min; step += 1) {
    result = mixColors(color, toward, step * 0.05);
  }
  return result;
};

const bestOn = (fill: string, candidates: string[]) =>
  candidates.reduce((best, candidate) => (contrastRatio(candidate, fill) > contrastRatio(best, fill) ? candidate : best));

/* ------------------------------ tokens ------------------------------ */

/** Custom properties a palette theme sets inline on <html>; native themes clear them. */
export const THEME_TOKEN_NAMES = [
  "--bg", "--bg-sidebar", "--bg-sunken", "--bg-raised", "--bg-card", "--bg-active", "--bg-hover",
  "--line", "--line-soft", "--border", "--border-strong", "--leader",
  "--text", "--text-bright", "--text-strong", "--muted", "--dim", "--dim-2", "--faint", "--fainter",
  "--blue", "--blue-soft", "--green", "--amber", "--amber-soft", "--red", "--red-soft", "--red-strong",
  "--purple", "--teal", "--coral", "--on-accent", "--on-purple", "--on-amber", "--on-teal", "--on-green",
  "--ai", "--ring-fire",
  "--bg-soft", "--bg-wash", "--accent-soft", "--owed",
  "--ticket-1", "--ticket-1-text", "--ticket-2", "--ticket-2-text", "--ticket-3", "--ticket-3-text",
  "--ticket-4", "--ticket-4-text", "--ticket-5", "--ticket-5-text", "--ticket-6", "--ticket-6-text"
] as const;

export type ThemeTokens = Record<(typeof THEME_TOKEN_NAMES)[number], string>;

/** Minimum contrast for readable text variants on the canvas (WCAG AA body text). */
export const READABLE_CONTRAST = 4.5;

export const deriveThemeTokens = (palette: ThemePalette, mode: ThemeModeName): ThemeTokens => {
  const dark = mode === "dark";
  const p = palette;
  const extreme = dark ? "#ffffff" : "#000000";
  const readable = (color: string) => ensureContrast(color, p.bg, p.text, READABLE_CONTRAST);
  const muted = ensureContrast(p.muted, p.bg, p.text, READABLE_CONTRAST);
  const tickets = [p.accent, p.teal, p.purple, p.amber, p.green, mixColors(p.red, p.purple, 0.35)];
  const coral = mixColors(p.red, p.amber, 0.45);

  const tokens: Record<string, string> = {
    "--bg": p.bg,
    "--bg-sidebar": p.side,
    "--bg-sunken": dark ? p.side : mixColors(p.side, p.text, 0.03),
    "--bg-raised": dark ? mixColors(p.bg, p.card, 0.5) : p.card,
    "--bg-card": p.card,
    "--bg-active": dark ? mixColors(p.card, p.text, 0.04) : mixColors(p.bg, p.text, 0.07),
    "--bg-hover": dark ? mixColors(p.bg, p.card, 0.35) : mixColors(p.bg, p.text, 0.035),
    "--line": mixColors(p.bg, p.border, dark ? 0.6 : 0.5),
    "--line-soft": dark ? mixColors(p.bg, p.card, 0.5) : mixColors(p.bg, p.border, 0.25),
    "--border": p.border,
    "--border-strong": mixColors(p.border, p.text, dark ? 0.1 : 0.08),
    "--leader": dark ? mixColors(p.bg, p.border, 0.75) : p.border,
    "--text": p.text,
    "--text-bright": mixColors(p.text, extreme, dark ? 0.5 : 0.45),
    "--text-strong": mixColors(p.text, muted, 0.5),
    "--muted": muted,
    "--dim": mixColors(muted, p.bg, dark ? 0.3 : 0.2),
    "--dim-2": mixColors(muted, p.bg, dark ? 0.4 : 0.25),
    "--faint": mixColors(muted, p.bg, dark ? 0.55 : 0.5),
    "--fainter": mixColors(muted, p.bg, dark ? 0.75 : 0.7),
    "--blue": p.accent,
    "--blue-soft": readable(dark ? mixColors(p.accent, "#ffffff", 0.2) : p.accent),
    "--green": p.green,
    "--amber": p.amber,
    "--amber-soft": readable(dark ? mixColors(p.amber, "#ffffff", 0.2) : p.amber),
    "--red": p.red,
    "--red-soft": readable(p.red),
    "--red-strong": p.red,
    "--purple": dark ? p.purple : readable(p.purple),
    "--teal": dark ? p.teal : readable(p.teal),
    "--coral": coral,
    "--on-accent": bestOn(p.accent, [p.onAccent, p.bg, "#ffffff"]),
    "--on-purple": bestOn(dark ? p.purple : readable(p.purple), [p.bg, "#ffffff"]),
    "--on-amber": bestOn(p.amber, [p.bg, p.text, "#ffffff"]),
    "--on-teal": bestOn(dark ? p.teal : readable(p.teal), [p.bg, p.text, "#ffffff"]),
    "--on-green": bestOn(p.green, [p.bg, p.text, "#ffffff"]),
    "--ai": p.purple,
    "--ring-fire": coral,
    // calm workspace surfaces and edges
    "--bg-soft": dark ? mixColors(p.bg, p.card, 0.5) : mixColors(p.bg, p.text, 0.045),
    "--bg-wash": mixColors(p.bg, p.accent, dark ? 0.08 : 0.07),
    "--accent-soft": mixColors(p.bg, p.accent, dark ? 0.2 : 0.16),
    "--owed": readable(coral)
  };
  tickets.forEach((color, index) => {
    tokens[`--ticket-${index + 1}`] = color;
    tokens[`--ticket-${index + 1}-text`] = readable(dark ? mixColors(color, "#ffffff", 0.15) : color);
  });
  return tokens as ThemeTokens;
};

/** Inline tokens for a theme; native themes return none so base.css applies. */
export const themeTokens = (item: AppTheme): Partial<ThemeTokens> =>
  item.native ? {} : deriveThemeTokens(item.palette, item.mode);
