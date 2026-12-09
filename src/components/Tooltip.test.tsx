// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Modal } from "./Modal";
import { Tooltip } from "./Tooltip";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  // A transformed ancestor re-roots position: fixed, which misplaced the old inline bubble.
  container.style.transform = "translateY(-1px)";
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const pressEscape = (target: Element) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  });

describe("Tooltip", () => {
  it("shows on keyboard focus outside the clipping container and links it with aria-describedby", () => {
    act(() =>
      root.render(
        <Tooltip text="Commit abc123">
          <button type="button">Signal</button>
        </Tooltip>
      )
    );
    const trigger = container.querySelector("button")!;

    act(() => trigger.focus());

    const bubble = document.querySelector<HTMLElement>(".tooltip-bubble");
    expect(bubble?.textContent).toContain("Commit abc123");
    expect(container.contains(bubble)).toBe(false);
    const described = document.getElementById(trigger.getAttribute("aria-describedby") ?? "");
    expect(described?.getAttribute("role")).toBe("tooltip");
    expect(described?.textContent).toBe("Commit abc123");

    act(() => trigger.blur());

    expect(document.querySelector(".tooltip-bubble")).toBeNull();
    expect(trigger.hasAttribute("aria-describedby")).toBe(false);
  });

  it("Escape closes the tooltip but not the dialog it sits in", () => {
    const onClose = vi.fn();
    act(() =>
      root.render(
        <Modal label="Edit" onClose={onClose}>
          <Tooltip text="Skip today">
            <button type="button">Skip</button>
          </Tooltip>
        </Modal>
      )
    );
    const trigger = document.querySelector<HTMLButtonElement>(".modal-panel button")!;
    act(() => trigger.focus());
    expect(document.querySelector(".tooltip-bubble")).not.toBeNull();

    pressEscape(trigger);
    expect(document.querySelector(".tooltip-bubble")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    pressEscape(trigger);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
