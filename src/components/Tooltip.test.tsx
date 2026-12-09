// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Tooltip } from "./Tooltip";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  // A transformed ancestor re-roots position: fixed, which misplaced the inline bubble.
  container.style.transform = "translateY(-1px)";
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Tooltip", () => {
  it("portals the bubble to document.body and links it with aria-describedby", () => {
    act(() =>
      root.render(
        <Tooltip text="Commit abc123">
          <button type="button" aria-describedby="own-hint">
            Signal
          </button>
        </Tooltip>
      )
    );
    const trigger = container.querySelector("button")!;

    act(() => trigger.focus());

    const bubble = document.querySelector<HTMLElement>('[role="tooltip"]');
    expect(bubble?.textContent).toBe("Commit abc123");
    expect(container.contains(bubble)).toBe(false);
    expect(bubble?.parentElement).toBe(document.body);
    expect(trigger.getAttribute("aria-describedby")).toBe(`own-hint ${bubble?.id}`);

    act(() => trigger.blur());

    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    expect(trigger.getAttribute("aria-describedby")).toBe("own-hint");
  });
});
