// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APP_ICONS, DEFAULT_APP_ICON } from "../../shared/appIcons";
import { APP_ICON_STORAGE_KEY, applyStoredAppIcon, readAppIcon } from "../app/appIcon";
import { AppIconPicker } from "./AppIconPicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const setAppIcon = vi.fn(() => Promise.resolve());

beforeEach(() => {
  window.yesterlog = { setAppIcon } as unknown as Window["yesterlog"];
});

afterEach(() => {
  delete window.yesterlog;
  localStorage.clear();
  setAppIcon.mockClear();
});

it("saves the chosen icon and applies it now and on the next launch", () => {
  applyStoredAppIcon();
  expect(setAppIcon).not.toHaveBeenCalled();

  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<AppIconPicker />));
  const tile = [...host.querySelectorAll("button")].find((button) => button.textContent === "Dial, night")!;
  act(() => tile.click());

  expect(tile.getAttribute("aria-pressed")).toBe("true");
  expect(setAppIcon).toHaveBeenLastCalledWith("dial-night");
  applyStoredAppIcon();
  expect(setAppIcon).toHaveBeenCalledTimes(2);
  act(() => root.unmount());
});

it("falls back to the default for an unknown stored icon", () => {
  localStorage.setItem(APP_ICON_STORAGE_KEY, "../../etc");
  expect(readAppIcon()).toBe(DEFAULT_APP_ICON);
});

it("has a packaged PNG for every icon", () => {
  for (const { id } of APP_ICONS) expect(existsSync(`build/app-icons/${id}.png`), id).toBe(true);
});
