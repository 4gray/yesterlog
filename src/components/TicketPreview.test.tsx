// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TicketPreviewProvider, useTicketPreview, type TicketPreviewDetails } from "./TicketPreview";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

const Block = () => {
  const previewProps = useTicketPreview();
  return (
    <div id="block" {...previewProps({ issueKey: "YLOG-1", title: "fix: paging", meta: "09:00–09:15 · suggested" })}>
      YLOG-1
    </div>
  );
};

const render = (loadDetails?: (key: string) => Promise<TicketPreviewDetails | undefined>) => {
  act(() =>
    root.render(
      <TicketPreviewProvider loadDetails={loadDetails}>
        <Block />
      </TicketPreviewProvider>
    )
  );
  return document.getElementById("block")!;
};

// React derives mouseenter / mouseleave from these.
const enter = (element: HTMLElement, buttons = 0) =>
  act(() => void element.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, buttons })));
const leave = (element: HTMLElement) =>
  act(() => void element.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body })));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const card = () => document.querySelector(".ticket-preview");

describe("TicketPreview", () => {
  it("opens after a pause, adds the Jira text and closes when the pointer leaves", async () => {
    const loadDetails = vi.fn(async () => ({ summary: "Paging repeats rows", statusName: "In Review", description: "Use a cursor." }));
    const block = render(loadDetails);

    enter(block);
    expect(card()).toBeNull();
    await wait(400);

    expect(loadDetails).toHaveBeenCalledWith("YLOG-1");
    expect(card()?.querySelector(".ticket-preview-title")?.textContent).toBe("Paging repeats rows");
    expect(card()?.textContent).toContain("fix: paging");
    expect(card()?.textContent).toContain("In Review");
    expect(card()?.textContent).toContain("Use a cursor.");
    expect(block.getAttribute("aria-describedby")).toBe(card()?.id);

    leave(block);
    expect(card()).toBeNull();
    expect(block.hasAttribute("aria-describedby")).toBe(false);
  });

  it("asks Jira for nothing when the pointer only passes over", async () => {
    const loadDetails = vi.fn(async () => undefined);
    const block = render(loadDetails);
    enter(block);
    await wait(100);
    leave(block);
    await wait(1000);
    expect(card()).toBeNull();
    expect(loadDetails).not.toHaveBeenCalled();
  });

  it("stays closed while something is dragged across", async () => {
    const block = render();
    enter(block, 1);
    await wait(1000);
    expect(card()).toBeNull();
  });

  it("keeps the local details when Jira does not answer", async () => {
    const block = render(async () => Promise.reject(new Error("offline")));
    enter(block);
    await wait(400);
    expect(card()?.textContent).toContain("fix: paging");
    expect(card()?.querySelector(".ticket-preview-loading")).toBeNull();
  });
});
