import { describe, expect, it } from "vitest";
import {
  APP_THEMES,
  DEFAULT_THEME_PREFERENCE,
  READABLE_CONTRAST,
  THEME_TOKEN_NAMES,
  contrastRatio,
  counterpartTheme,
  deriveThemeTokens,
  findTheme,
  parseThemePreference,
  pickTheme,
  resolveTheme,
  serializeThemePreference,
  setFollowSystem,
  themeTokens
} from "./themes";

describe("theme catalog", () => {
  it("ships 18 uniquely named themes in both modes", () => {
    expect(APP_THEMES).toHaveLength(18);
    expect(new Set(APP_THEMES.map((item) => item.id)).size).toBe(18);
    expect(APP_THEMES.filter((item) => item.mode === "light").length).toBeGreaterThanOrEqual(6);
  });

  it("leaves the native Yesterlog themes to base.css", () => {
    expect(themeTokens(findTheme("yesterlog-dark")!)).toEqual({});
    expect(themeTokens(findTheme("yesterlog-light")!)).toEqual({});
  });
});

describe("theme preference", () => {
  it("follows the system by default", () => {
    expect(parseThemePreference(null)).toEqual(DEFAULT_THEME_PREFERENCE);
    expect(parseThemePreference("not json")).toEqual(DEFAULT_THEME_PREFERENCE);
  });

  it("reads the legacy light and dark values as a fixed Yesterlog theme", () => {
    expect(parseThemePreference("light")).toMatchObject({ follow: false, theme: "yesterlog-light" });
    expect(parseThemePreference("dark")).toMatchObject({ follow: false, theme: "yesterlog-dark" });
  });

  it("round-trips and repairs unknown or wrong-mode slots", () => {
    const stored = { follow: true, theme: "nord", light: "catppuccin-latte", dark: "dracula" };
    expect(parseThemePreference(serializeThemePreference(stored))).toEqual(stored);
    expect(parseThemePreference(JSON.stringify({ follow: true, theme: "gone", light: "dracula", dark: "github-light" }))).toEqual(
      DEFAULT_THEME_PREFERENCE
    );
  });

  it("resolves the fixed theme or the system slot", () => {
    const pref = { follow: true, theme: "nord", light: "catppuccin-latte", dark: "catppuccin-mocha" };
    expect(resolveTheme(pref, true).id).toBe("catppuccin-latte");
    expect(resolveTheme(pref, false).id).toBe("catppuccin-mocha");
    expect(resolveTheme({ ...pref, follow: false }, true).id).toBe("nord");
  });

  it("fills the matching slot while following the system", () => {
    const next = pickTheme(DEFAULT_THEME_PREFERENCE, "gruvbox-light");
    expect(next).toMatchObject({ follow: true, light: "gruvbox-light", dark: "yesterlog-dark" });
    const fixed = pickTheme({ ...DEFAULT_THEME_PREFERENCE, follow: false }, "nord");
    expect(fixed).toMatchObject({ follow: false, theme: "nord", dark: "nord" });
  });

  it("keeps the current look when the follow switch changes", () => {
    const nord = findTheme("nord")!;
    expect(setFollowSystem({ ...DEFAULT_THEME_PREFERENCE, follow: false, theme: "nord" }, true, nord)).toMatchObject({
      follow: true,
      dark: "nord"
    });
    expect(setFollowSystem(DEFAULT_THEME_PREFERENCE, false, nord)).toMatchObject({ follow: false, theme: "nord" });
  });

  it("toggles to the same family when it has the other mode", () => {
    expect(counterpartTheme(findTheme("catppuccin-mocha")!).id).toBe("catppuccin-latte");
    expect(counterpartTheme(findTheme("dracula")!).id).toBe("yesterlog-light");
  });
});

describe("native on-fill tokens", () => {
  it("keep text on solid fills readable in Yesterlog Dark and Light", () => {
    // values mirror styles/base.css (:root and :root.theme-light)
    expect(contrastRatio("#241c0e", "#e0a44a")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#12201d", "#6bd0c2")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#ffffff", "#1f8a7c")).toBeGreaterThanOrEqual(4);
    expect(contrastRatio("#0f241b", "#3ecf8e")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("derived tokens", () => {
  const palettes = APP_THEMES.filter((item) => !item.native);

  it("covers every token name with a hex color", () => {
    for (const item of palettes) {
      const tokens = deriveThemeTokens(item.palette, item.mode);
      for (const name of THEME_TOKEN_NAMES) {
        expect(tokens[name], `${item.id} ${name}`).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it.each(palettes.map((item) => [item.id, item] as const))("%s keeps readable text on its canvas", (_id, item) => {
    const tokens = deriveThemeTokens(item.palette, item.mode);
    const readable = [
      "--text",
      "--muted",
      "--blue-soft",
      "--amber-soft",
      "--red-soft",
      ...[1, 2, 3, 4, 5, 6].map((n) => `--ticket-${n}-text`)
    ] as const;
    for (const name of readable) {
      expect(contrastRatio(tokens[name as keyof typeof tokens], tokens["--bg"]), `${item.id} ${name}`).toBeGreaterThanOrEqual(
        READABLE_CONTRAST
      );
    }
    expect(contrastRatio(tokens["--dim"], tokens["--bg"]), `${item.id} --dim`).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(tokens["--on-accent"], tokens["--blue"]), `${item.id} --on-accent`).toBeGreaterThanOrEqual(3);
    for (const [on, fill] of [
      ["--on-purple", "--purple"],
      ["--on-amber", "--amber"],
      ["--on-teal", "--teal"],
      ["--on-green", "--green"]
    ] as const) {
      expect(contrastRatio(tokens[on], tokens[fill]), `${item.id} ${on}`).toBeGreaterThanOrEqual(3);
    }
  });
});
