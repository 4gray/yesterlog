// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EmptyState } from "./EmptyState";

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

const render = (node: Parameters<Root["render"]>[0]) => act(() => root.render(node));

describe("EmptyState", () => {
  it("renders the centred block with only the parts it is given", () => {
    render(<EmptyState className="notes-empty" title="No notes yet" hint="Jot anything below." />);
    const box = container.firstElementChild!;

    expect(box.className).toBe("empty-state notes-empty");
    expect(box.querySelector(".empty-state-title")?.textContent).toBe("No notes yet");
    expect(box.querySelector(".empty-state-hint")?.textContent).toBe("Jot anything below.");
    expect(box.querySelector(".empty-state-icon")).toBeNull();
    expect(box.querySelector(".empty-state-action")).toBeNull();
    expect(box.getAttribute("role")).toBeNull();
  });

  it("renders the compact line with an icon and an action", () => {
    render(<EmptyState compact icon={<svg data-testid="icon" />} title="Details are unavailable." action={<button type="button">Retry</button>} />);
    const box = container.firstElementChild!;

    expect(box.classList.contains("is-compact")).toBe(true);
    expect(box.querySelector(".empty-state-icon svg")).not.toBeNull();
    expect(box.querySelector(".empty-state-action button")?.textContent).toBe("Retry");
  });

  it("announces an error state", () => {
    render(<EmptyState compact tone="error" title="Jira returned 401." />);
    const box = container.firstElementChild!;

    expect(box.classList.contains("is-error")).toBe(true);
    expect(box.getAttribute("role")).toBe("alert");
  });
});
