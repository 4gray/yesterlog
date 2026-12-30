// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WeekHeader, type WeekHeaderProps } from "./WeekHeader";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = () => undefined;

const baseProps = (): WeekHeaderProps => ({
  weekStart: new Date(2026, 5, 15),
  remainingWeekHours: 28,
  trackedWeekHours: 12,
  billableWeekHours: 8,
  weeklyTargetHours: 40,
  currentWeekStart: new Date(2026, 5, 15),
  viewMode: "summary",
  onViewModeChange: noop,
  onPreviousWeek: noop,
  onCurrentWeek: noop,
  onNextWeek: noop,
  onAddTime: noop,
  onOpenCommandPalette: noop
});

let container: HTMLDivElement;
let root: Root;

const renderHeader = (props: Partial<WeekHeaderProps> = {}) => {
  act(() => {
    root.render(<WeekHeader {...baseProps()} {...props} />);
  });
};

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const findTodayButton = () =>
  Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Today");

describe("WeekHeader", () => {
  it("renders the period, the total against the target and what is left", () => {
    renderHeader();

    expect(container.querySelector(".week-nav-range")?.textContent).toBe("Jun 15 – 21");
    expect(container.querySelector(".week-number")?.textContent).toBe("Week 25");
    expect(container.querySelector(".week-figure")?.textContent).toBe("12h");
    expect(container.querySelector(".week-figure-sub")?.textContent).toBe("of 40h");
    expect(container.querySelector(".week-meter")?.getAttribute("aria-label")).toBe(
      "12h of 40h logged, 30 percent of weekly target"
    );
    expect(container.querySelector(".week-ring-fill")?.getAttribute("data-pct")).toBe("30");
    expect(container.querySelector(".week-remaining")?.textContent).toBe("28h left");
  });

  it("says the target is met instead of showing zero left", () => {
    renderHeader({ trackedWeekHours: 41, billableWeekHours: 41, remainingWeekHours: 0 });

    expect(container.querySelector(".week-remaining.is-met")?.textContent).toBe("Target met");
    expect(container.querySelector(".week-ring-fill")?.getAttribute("data-pct")).toBe("100");
  });

  it("shows the billable / to-log split next to the total", () => {
    renderHeader();

    const split = container.querySelector(".time-split.week-split");
    expect(split).not.toBeNull();
    // 8h billable in Jira, 12 tracked − 8 billable = 4h still to log.
    expect(split?.querySelector(".ts-billable")?.textContent).toContain("8h billable");
    expect(split?.querySelector(".ts-local")?.textContent).toContain("4h to log");
  });

  it("collapses the split to all-billable when nothing is outstanding", () => {
    renderHeader({ trackedWeekHours: 8, billableWeekHours: 8 });

    const split = container.querySelector(".time-split.week-split");
    expect(split?.querySelector(".ts-billable.is-clear")).not.toBeNull();
    expect(split?.querySelector(".ts-local")).toBeNull();
  });

  it("omits the split entirely when no time is tracked", () => {
    renderHeader({ trackedWeekHours: 0, billableWeekHours: 0 });

    expect(container.querySelector(".time-split")).toBeNull();
  });

  it("offers Today only when the visible week is not the current week", () => {
    renderHeader();
    expect(findTodayButton()).toBeUndefined();

    const onCurrentWeek = vi.fn();
    renderHeader({ weekStart: new Date(2026, 5, 8), onCurrentWeek });
    expect(container.querySelector(".week-nav-range")?.textContent).toBe("Jun 8 – 14");

    act(() => findTodayButton()?.click());
    expect(onCurrentWeek).toHaveBeenCalledTimes(1);
  });

  it("wires the week arrows, the layout switch, add time and the command palette", () => {
    const onPreviousWeek = vi.fn();
    const onNextWeek = vi.fn();
    const onViewModeChange = vi.fn();
    const onAddTime = vi.fn();
    const onOpenCommandPalette = vi.fn();
    renderHeader({ onPreviousWeek, onNextWeek, onViewModeChange, onAddTime, onOpenCommandPalette });

    act(() => {
      container.querySelector<HTMLButtonElement>("[aria-label='Previous week']")?.click();
      container.querySelector<HTMLButtonElement>("[aria-label='Next week']")?.click();
      Array.from(container.querySelectorAll<HTMLButtonElement>("[role='radio']"))
        .find((option) => option.textContent === "Timeline")
        ?.click();
      container.querySelector<HTMLButtonElement>(".add-time-button")?.click();
      container.querySelector<HTMLButtonElement>(".command-bar")?.click();
    });

    expect(onPreviousWeek).toHaveBeenCalledTimes(1);
    expect(onNextWeek).toHaveBeenCalledTimes(1);
    expect(onViewModeChange).toHaveBeenCalledWith("timeline");
    expect(onAddTime).toHaveBeenCalledWith();
    expect(onOpenCommandPalette).toHaveBeenCalledTimes(1);
  });

  it("offers accept-all only while the week has suggestions", () => {
    const onAcceptAll = vi.fn();
    renderHeader({ suggestionCount: 0, onAcceptAll });
    expect(container.querySelector(".week-accept-all")).toBeNull();

    renderHeader({ suggestionCount: 0, blockedSuggestionCount: 2, onAcceptAll });
    expect(container.querySelector(".week-accept-all")?.textContent).toBe("Review 2");

    renderHeader({ suggestionCount: 6, blockedSuggestionCount: 2, onAcceptAll });
    const button = container.querySelector<HTMLButtonElement>(".week-accept-all");
    expect(button?.textContent).toBe("Accept all 6");
    act(() => button?.click());
    expect(onAcceptAll).toHaveBeenCalledTimes(1);
  });

  it("leaves sync to the sidebar", () => {
    renderHeader();

    expect(container.querySelector(".sync-button")).toBeNull();
    expect(container.querySelector(".sync-dot")).toBeNull();
  });

  it("shows the recap entry and saved marker only while Recap is on", () => {
    renderHeader({ savedRecapCount: 2 });
    expect(container.querySelector(".calendar-recap-link")).toBeNull();
    expect(container.querySelector(".calendar-recap-marker")).toBeNull();

    const onOpenRecap = vi.fn();
    const onOpenSavedRecap = vi.fn();
    renderHeader({ onOpenRecap, onOpenSavedRecap, savedRecapCount: 2 });

    act(() => {
      container.querySelector<HTMLButtonElement>(".calendar-recap-link")?.click();
      container.querySelector<HTMLButtonElement>(".calendar-recap-marker")?.click();
    });
    expect(onOpenRecap).toHaveBeenCalledTimes(1);
    expect(onOpenSavedRecap).toHaveBeenCalledTimes(1);
  });
});
