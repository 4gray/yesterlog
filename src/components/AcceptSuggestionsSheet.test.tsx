// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalendarItem } from "../domain/dayCalendar";
import { AcceptSuggestionsSheet } from "./AcceptSuggestionsSheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const item = (id: string, key: string) =>
  ({ id, startMin: 540, endMin: 600, signal: { key, confidence: "high", naiveDescription: id } }) as CalendarItem;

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

describe("AcceptSuggestionsSheet", () => {
  it("confirms only checked suggestions that have a ticket and a free slot", () => {
    const onConfirm = vi.fn();
    const items = [item("a", "YLOG-1"), item("b", "YLOG-2"), item("c", ""), { ...item("d", "YLOG-4"), hasNoFreeSlot: true }];
    act(() => {
      root.render(
        <AcceptSuggestionsSheet
          days={[{ dateKey: "2026-06-15", label: "MON", items }]}
          isLogging={false}
          onCancel={() => undefined}
          onConfirm={onConfirm}
        />
      );
    });
    const boxes = container.querySelectorAll<HTMLInputElement>("input[type=checkbox]");
    expect(boxes[2].disabled).toBe(true);
    expect(boxes[3].disabled).toBe(true);
    const submit = () => container.querySelector<HTMLButtonElement>(".primary-button")!;
    expect(submit().textContent).toBe("Log 2 entries · 2h 00m");

    act(() => boxes[0].click());
    act(() => submit().click());

    expect(onConfirm).toHaveBeenCalledWith([{ dateKey: "2026-06-15", item: items[1] }]);
  });

  it("opens a blocked suggestion on its own", () => {
    const onReviewEntry = vi.fn();
    const blocked = { ...item("d", "YLOG-4"), hasNoFreeSlot: true };
    act(() => {
      root.render(
        <AcceptSuggestionsSheet
          days={[{ dateKey: "2026-06-15", label: "MON", items: [item("a", "YLOG-1"), blocked] }]}
          isLogging={false}
          onCancel={() => undefined}
          onConfirm={() => undefined}
          onReviewEntry={onReviewEntry}
        />
      );
    });
    expect(container.querySelector("[aria-label='Log YLOG-1 separately']")).toBeNull();
    act(() => container.querySelector<HTMLButtonElement>("[aria-label='Log YLOG-4 separately']")!.click());
    expect(onReviewEntry).toHaveBeenCalledWith({ dateKey: "2026-06-15", item: blocked });
  });
});
