// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Segmented } from "./Segmented";
import { Switch } from "./Switch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const radios = () => Array.from(container.querySelectorAll<HTMLButtonElement>("[role=radio]"));
const OPTIONS = [
  { value: "a", label: "A" },
  { value: "b", label: "B", disabled: true },
  { value: "c", label: "C" }
] as const;

describe("Segmented", () => {
  it("is a named radiogroup with one tab stop on the selected option", () => {
    act(() => root.render(<Segmented label="Pick" value="c" options={OPTIONS} onChange={() => undefined} />));

    expect(container.querySelector("[role=radiogroup]")?.getAttribute("aria-label")).toBe("Pick");
    expect(radios().map((radio) => radio.getAttribute("aria-checked"))).toEqual(["false", "false", "true"]);
    expect(radios().map((radio) => radio.tabIndex)).toEqual([-1, -1, 0]);
  });

  it("moves and selects with arrow keys, skipping disabled options and wrapping", () => {
    const onChange = vi.fn();
    act(() => root.render(<Segmented label="Pick" value="a" options={OPTIONS} onChange={onChange} />));

    act(() => {
      radios()[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(onChange).toHaveBeenLastCalledWith("c");
    expect(document.activeElement).toBe(radios()[2]);

    act(() => {
      radios()[2].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(onChange).toHaveBeenLastCalledWith("a");
  });

  it("reports a click on the already selected option as an explicit choice", () => {
    const onChange = vi.fn();
    act(() => root.render(<Segmented label="Pick" value="a" options={OPTIONS} onChange={onChange} />));

    act(() => radios()[0].click());
    expect(onChange).toHaveBeenCalledWith("a");
  });
});

describe("Switch", () => {
  it("exposes role=switch with aria-checked and flips on click", () => {
    const onCheckedChange = vi.fn();
    act(() => root.render(<Switch checked={false} label="Reminders" onCheckedChange={onCheckedChange} />));

    const control = container.querySelector<HTMLButtonElement>("[role=switch]");
    expect(control?.getAttribute("aria-checked")).toBe("false");
    expect(control?.getAttribute("aria-label")).toBe("Reminders");
    act(() => control?.click());
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});
