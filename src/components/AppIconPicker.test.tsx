// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nativeApi } from "../api/native";
import { AppIconPicker } from "./AppIconPicker";

describe("AppIconPicker", () => {
  let root: Root;
  let container: HTMLDivElement;
  const tile = (name: string) =>
    Array.from(container.querySelectorAll("button")).find((button) => button.textContent === name)!;

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.spyOn(nativeApi, "getAppIcon").mockResolvedValue("night");
    container = document.createElement("div");
    root = createRoot(container);
    await act(async () => root.render(<AppIconPicker />));
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
  });

  it("shows the stored icon and applies another one", async () => {
    const setAppIcon = vi.spyOn(nativeApi, "setAppIcon").mockResolvedValue();
    expect(tile("Night").getAttribute("aria-pressed")).toBe("true");
    await act(async () => tile("Plum").click());
    expect(setAppIcon).toHaveBeenCalledWith("plum");
    expect(tile("Plum").getAttribute("aria-pressed")).toBe("true");
  });

  it("goes back to the previous icon when the change fails", async () => {
    vi.spyOn(nativeApi, "setAppIcon").mockRejectedValue(new Error("disk full"));
    await act(async () => tile("Plum").click());
    expect(tile("Night").getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
  });
});
