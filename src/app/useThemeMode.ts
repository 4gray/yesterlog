import { useCallback, useEffect, useMemo, useState } from "react";
import type { ThemeMode } from "../components/Sidebar";
import {
  THEME_TOKEN_NAMES,
  counterpartTheme,
  findTheme,
  parseThemePreference,
  pickTheme,
  resolveTheme,
  serializeThemePreference,
  setFollowSystem,
  themeTokens,
  type AppTheme,
  type ThemePreference
} from "../domain/themes";

export const THEME_STORAGE_KEY = "yesterlog-theme";
/**
 * Resolved tokens for the stored preference, read by the pre-paint script in
 * index.html so a palette theme is on screen before React mounts.
 */
export const THEME_CACHE_STORAGE_KEY = "yesterlog-theme-cache";

const LIGHT_MEDIA_QUERY = "(prefers-color-scheme: light)";

const readStoredPreference = () => {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return parseThemePreference(null);
  }
};

const getSystemLightPreference = () =>
  typeof window !== "undefined" && window.matchMedia?.(LIGHT_MEDIA_QUERY).matches === true;

/** Demo/initial value: "light" / "dark" (a Yesterlog theme) or any theme id. */
const preferenceFromInitial = (initial: string): ThemePreference => {
  const fixed = findTheme(initial);
  return fixed ? { ...parseThemePreference(null), follow: false, theme: fixed.id } : parseThemePreference(initial);
};

const cacheEntry = (item: AppTheme) => ({ id: item.id, mode: item.mode, tokens: themeTokens(item) });

const writeCache = (preference: ThemePreference) => {
  try {
    localStorage.setItem(
      THEME_CACHE_STORAGE_KEY,
      JSON.stringify({
        follow: preference.follow,
        fixed: cacheEntry(resolveTheme({ ...preference, follow: false }, false)),
        light: cacheEntry(resolveTheme({ ...preference, follow: true }, true)),
        dark: cacheEntry(resolveTheme({ ...preference, follow: true }, false))
      })
    );
  } catch {
    /* ignore persistence failures */
  }
};

/** Applies the mode class, the palette marker and the inline tokens to <html>. */
export const applyTheme = (item: AppTheme, root: HTMLElement = document.documentElement) => {
  root.classList.remove("theme-light", "theme-dark");
  root.classList.add(item.mode === "light" ? "theme-light" : "theme-dark");
  for (const name of THEME_TOKEN_NAMES) root.style.removeProperty(name);
  const tokens = themeTokens(item);
  for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value);
  if (item.native) delete root.dataset.palette;
  else root.dataset.palette = item.id;
};

interface UseThemeModeOptions {
  initialTheme?: string;
  persist?: boolean;
}

export const useThemeMode = ({ initialTheme, persist = true }: UseThemeModeOptions = {}) => {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    initialTheme ? preferenceFromInitial(initialTheme) : readStoredPreference()
  );
  const [systemLight, setSystemLight] = useState(getSystemLightPreference);

  const activeTheme = useMemo(() => resolveTheme(preference, systemLight), [preference, systemLight]);
  const effectiveTheme: ThemeMode = activeTheme.mode;

  // The resolved mode class is always applied (system preference included), so
  // the stylesheets need exactly one light block — :root.theme-light. Palette
  // themes add their tokens inline on top. index.html applies the same state
  // pre-paint from the cache to avoid a first-frame flash.
  useEffect(() => {
    applyTheme(activeTheme);
  }, [activeTheme]);

  // Kept in sync on mount too, so a restored backup or an upgrade from the
  // legacy "light"/"dark" value paints correctly on the next launch.
  useEffect(() => {
    if (persist) writeCache(preference);
  }, [persist, preference]);

  useEffect(() => {
    const mq = window.matchMedia?.(LIGHT_MEDIA_QUERY);
    if (!mq) {
      return undefined;
    }
    const onChange = () => setSystemLight(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      if (persist) {
        try {
          localStorage.setItem(THEME_STORAGE_KEY, serializeThemePreference(next));
        } catch {
          /* ignore persistence failures */
        }
      }
      setPreferenceState(next);
    },
    [persist]
  );

  const chooseTheme = useCallback((id: string) => setPreference(pickTheme(preference, id)), [preference, setPreference]);

  const setFollow = useCallback(
    (follow: boolean) => setPreference(setFollowSystem(preference, follow, activeTheme)),
    [activeTheme, preference, setPreference]
  );

  /** Command palette: the same family's other mode, as a fixed choice. */
  const toggleTheme = useCallback(() => {
    const next = counterpartTheme(activeTheme);
    setPreference({ ...preference, follow: false, theme: next.id, [next.mode]: next.id });
  }, [activeTheme, preference, setPreference]);

  return {
    preference,
    activeTheme,
    effectiveTheme,
    chooseTheme,
    setFollow,
    toggleTheme
  };
};
