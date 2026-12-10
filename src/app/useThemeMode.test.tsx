// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_CACHE_STORAGE_KEY, THEME_STORAGE_KEY, useThemeMode } from "./useThemeMode";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type ThemeApi = ReturnType<typeof useThemeMode>;

let container: HTMLDivElement;
let root: Root;
let api: ThemeApi | undefined;

function Harness({ initialTheme, persist }: { initialTheme?: string; persist?: boolean }) {
  api = useThemeMode({ initialTheme, persist });
  return null;
}

const getApi = () => {
  if (!api) {
    throw new Error("Theme hook was not rendered.");
  }
  return api;
};

const renderHarness = (props: { initialTheme?: string; persist?: boolean } = {}) => {
  act(() => {
    root.render(<Harness {...props} />);
  });
};

const html = document.documentElement;

const installMatchMedia = (matches: boolean) => {
  let currentMatches = matches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const mediaQueryList = {
    media: "(prefers-color-scheme: light)",
    get matches() {
      return currentMatches;
    },
    addEventListener: vi.fn((eventName: string, listener: (event: MediaQueryListEvent) => void) => {
      if (eventName === "change") listeners.add(listener);
    }),
    removeEventListener: vi.fn((eventName: string, listener: (event: MediaQueryListEvent) => void) => {
      if (eventName === "change") listeners.delete(listener);
    })
  } as unknown as MediaQueryList;

  Object.defineProperty(window, "matchMedia", { configurable: true, value: vi.fn(() => mediaQueryList) });

  return {
    setMatches(next: boolean) {
      currentMatches = next;
      const event = { matches: next, media: mediaQueryList.media } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    }
  };
};

const resetHtml = () => {
  html.classList.remove("theme-light", "theme-dark");
  html.removeAttribute("style");
  delete html.dataset.palette;
};

beforeEach(() => {
  api = undefined;
  localStorage.clear();
  resetHtml();
  installMatchMedia(false);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  localStorage.clear();
  resetHtml();
});

describe("useThemeMode", () => {
  it("reads the legacy stored mode as a fixed Yesterlog theme", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");

    renderHarness();

    expect(getApi().preference.follow).toBe(false);
    expect(getApi().activeTheme.id).toBe("yesterlog-light");
    expect(getApi().effectiveTheme).toBe("light");
    expect(html.classList.contains("theme-light")).toBe(true);
    expect(html.dataset.palette).toBeUndefined();
  });

  it("applies a palette theme inline and persists the choice with a pre-paint cache", () => {
    renderHarness();

    act(() => getApi().setFollow(false));
    act(() => getApi().chooseTheme("nord"));

    expect(getApi().activeTheme.id).toBe("nord");
    expect(html.dataset.palette).toBe("nord");
    expect(html.classList.contains("theme-dark")).toBe(true);
    expect(html.style.getPropertyValue("--bg")).toBe("#2e3440");
    expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? "{}")).toMatchObject({ follow: false, theme: "nord" });
    const cache = JSON.parse(localStorage.getItem(THEME_CACHE_STORAGE_KEY) ?? "{}");
    expect(cache.fixed).toMatchObject({ id: "nord", mode: "dark" });
    expect(cache.fixed.tokens["--bg"]).toBe("#2e3440");
  });

  it("clears palette tokens when going back to a Yesterlog theme", () => {
    renderHarness({ initialTheme: "nord", persist: false });
    expect(html.style.getPropertyValue("--bg")).toBe("#2e3440");

    act(() => getApi().chooseTheme("yesterlog-dark"));

    expect(html.style.getPropertyValue("--bg")).toBe("");
    expect(html.dataset.palette).toBeUndefined();
  });

  it("follows the system with the chosen light and dark pair", () => {
    const media = installMatchMedia(false);
    localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ follow: true, theme: "yesterlog-dark", light: "catppuccin-latte", dark: "catppuccin-mocha" })
    );
    renderHarness();

    expect(getApi().activeTheme.id).toBe("catppuccin-mocha");

    act(() => media.setMatches(true));

    expect(getApi().activeTheme.id).toBe("catppuccin-latte");
    expect(html.classList.contains("theme-light")).toBe(true);
    expect(html.dataset.palette).toBe("catppuccin-latte");
  });

  it("toggles to the same family's other mode", () => {
    renderHarness({ initialTheme: "catppuccin-mocha", persist: false });

    act(() => getApi().toggleTheme());

    expect(getApi().activeTheme.id).toBe("catppuccin-latte");
    expect(getApi().preference.follow).toBe(false);
  });

  it("does not persist demo theme changes when persistence is disabled", () => {
    renderHarness({ initialTheme: "dark", persist: false });

    expect(getApi().activeTheme.id).toBe("yesterlog-dark");

    act(() => getApi().chooseTheme("yesterlog-light"));

    expect(getApi().effectiveTheme).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(THEME_CACHE_STORAGE_KEY)).toBeNull();
  });
});
