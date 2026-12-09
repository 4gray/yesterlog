// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { getDemoConfig } from "./config";

const originalUrl = window.location.href;

afterEach(() => {
  window.history.replaceState({}, "", originalUrl);
});

describe("getDemoConfig tabs", () => {
  it("accepts the Review › Effort deep-link", () => {
    window.history.replaceState({}, "", "/?demo=1&view=review&reviewTab=effort&theme=dark&today=2026-06-17");

    expect(getDemoConfig()).toMatchObject({
      view: "review",
      reviewTab: "effort",
      reportTab: "summary",
      theme: "dark"
    });
  });

  it("falls back to Summary for a report tab that moved to Review", () => {
    window.history.replaceState({}, "", "/?demo=1&view=reports&reportTab=reviews");

    expect(getDemoConfig()).toMatchObject({ reportTab: "summary", reviewTab: "sessions" });
  });
});
