import { colorScheme, computed, setColorScheme, signal, Storage } from "nsh";
import { APP_THEMES, deriveThemeTokens, ensureContrast, READABLE_CONTRAST, type AppTheme, type ThemeModeName } from "../../src/domain/themes";

export type Appearance = "system" | ThemeModeName;
export const APPEARANCES: readonly Appearance[] = ["system", "light", "dark"];

export interface Colors {
  page: string;
  card: string;
  soft: string;
  line: string;
  strong: string;
  text: string;
  muted: string;
  /** Fills; words on them are `onAccent`. */
  accent: string;
  onAccent: string;
  accentText: string;
  accentSoft: string;
  wash: string;
  owed: string;
  /** Lifts a card off the page. */
  shadow: string;
  /** Under the block that is dragged, at rest and in the hand. */
  blockShadow: string;
  heldShadow: string;
  projects: readonly { dot: string; ink: string }[];
}

const shadows = {
  light: { shadow: "0 1px 2px rgba(60,54,40,0.10)", blockShadow: "0 5px 14px rgba(60,54,40,0.18)", heldShadow: "0 12px 26px rgba(60,54,40,0.30)" },
  dark: { shadow: "0 1px 2px rgba(0,0,0,0.25)", blockShadow: "0 5px 14px rgba(0,0,0,0.35)", heldShadow: "0 12px 26px rgba(0,0,0,0.55)" }
};

/** Yesterlog's own colors live in the desktop's styles/base.css, which a phone cannot read. */
const native: Record<ThemeModeName, Colors> = {
  light: {
    page: "#f8f7f4", card: "#ffffff", soft: "#f0efea", line: "#e4e2dc",
    strong: "#1f1e1b", text: "#2f2e2a", muted: "#6a6861",
    accent: "#4f6b55", onAccent: "#ffffff", accentText: "#4f6b55", accentSoft: "#dfe8df", wash: "#eef2ec", owed: "#a8552f",
    ...shadows.light,
    projects: [
      { dot: "#8fcfc5", ink: "#2f7d72" },
      { dot: "#9db1ea", ink: "#4a66b8" },
      { dot: "#c1b0ec", ink: "#7359b8" },
      { dot: "#e6c98e", ink: "#8a6420" },
      { dot: "#eeb3c3", ink: "#b04f6c" }
    ]
  },
  dark: {
    page: "#201f1c", card: "#302f2b", soft: "#262522", line: "#33312d",
    strong: "#f3f1ec", text: "#e3e1db", muted: "#a8a59d",
    accent: "#a9c4ad", onAccent: "#18201a", accentText: "#a9c4ad", accentSoft: "#2f3a31", wash: "#252a25", owed: "#e39a76",
    ...shadows.dark,
    projects: [
      { dot: "#3bb7a8", ink: "#6bd0c2" },
      { dot: "#5b8cff", ink: "#8fb0ff" },
      { dot: "#9d7bf0", ink: "#bda6f5" },
      { dot: "#e0a44a", ink: "#edc488" },
      { dot: "#e87f9b", ink: "#f3a8bd" }
    ]
  }
};

/** The desktop's colors for a theme, with words kept readable on the phone's softer grounds too. */
export const colorsOf = ({ native: isNative, mode, palette }: AppTheme): Colors => {
  if (isNative) return native[mode];
  const token = deriveThemeTokens(palette, mode);
  const on = (color: string, ground: string) => ensureContrast(color, ground, palette.text, READABLE_CONTRAST);
  const onAccent = token["--on-accent"];
  return {
    page: token["--bg"],
    card: token["--bg-card"],
    soft: token["--bg-soft"],
    line: token["--line"],
    strong: token["--text-bright"],
    text: token["--text"],
    muted: on(token["--muted"], token["--bg-soft"]),
    accent: on(token["--blue"], onAccent),
    onAccent,
    accentText: on(token["--blue"], token["--accent-soft"]),
    accentSoft: token["--accent-soft"],
    wash: token["--bg-wash"],
    owed: token["--owed"],
    ...shadows[mode],
    projects: ([2, 1, 3, 4, 6] as const).map((index) => ({
      dot: token[`--ticket-${index}`],
      ink: on(token[`--ticket-${index}-text`], token["--bg-card"])
    }))
  };
};

export interface Theme {
  name: string;
  light: Colors;
  dark: Colors;
}

/** Desktop themes that come in both modes, so each of them can follow the phone. */
export const THEMES: readonly Theme[] = APP_THEMES.filter(({ mode }) => mode === "light").flatMap((light) => {
  const dark = APP_THEMES.find(({ family, mode }) => family === light.family && mode === "dark");
  return dark ? [{ name: light.family, light: colorsOf(light), dark: colorsOf(dark) }] : [];
});

const KEY = "theme";
export const themeName = signal(THEMES[0].name);
export const appearance = signal<Appearance>("system");
/** False until the choice is read, so another theme does not flash by. */
export const isThemeRead = signal(false);

export const shownMode = (): ThemeModeName => (colorScheme() === "dark" ? "dark" : "light");
const shown = computed(() => (THEMES.find(({ name }) => name === themeName()) ?? THEMES[0])[shownMode()]);

/** The colors on screen. Each read follows the chosen theme and the phone's appearance. */
export const color = Object.defineProperties({}, Object.fromEntries(
  Object.keys(native.light).map((key) => [key, { enumerable: true, get: () => shown()[key as keyof Colors] }])
)) as Readonly<Colors>;

const keep = () => {
  Storage.setItem(KEY, JSON.stringify({ name: themeName(), appearance: appearance() })).catch((error) => console.warn("theme not kept", error));
};

export const chooseTheme = (name: string) => {
  themeName.set(name);
  keep();
};

export const chooseAppearance = (next: Appearance) => {
  appearance.set(next);
  setColorScheme(next);
  keep();
};

export const readTheme = async () => {
  try {
    const saved = JSON.parse((await Storage.getItem(KEY)) ?? "{}") as { name?: string; appearance?: Appearance };
    if (THEMES.some(({ name }) => name === saved.name)) themeName.set(saved.name!);
    if (saved.appearance && APPEARANCES.includes(saved.appearance)) {
      appearance.set(saved.appearance);
      setColorScheme(saved.appearance);
    }
  } catch (error) {
    console.warn("theme not read", error);
  }
  isThemeRead.set(true);
};
