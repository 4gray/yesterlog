import { describe, expect, it } from "vitest";
import { ALL_LABS_ON, DEFAULT_LABS, isReportTabEnabled, isViewEnabled, resolveLabs } from "./labs";

describe("Labs", () => {
  it("treats settings without Labs flags as everything on", () => {
    expect(resolveLabs({})).toEqual(ALL_LABS_ON);
    expect(resolveLabs({ labs: { notes: false } })).toEqual({ ...ALL_LABS_ON, notes: false });
  });

  it("starts a fresh install focused on time logging", () => {
    expect(DEFAULT_LABS).toEqual({
      reconstruct: true,
      codeReview: true,
      notes: false,
      recap: false,
      insightReports: false
    });
  });

  it("hides views that are switched off and never hides the core views", () => {
    const labs = { ...ALL_LABS_ON, notes: false, recap: false };
    expect(isViewEnabled("notes", labs, true)).toBe(false);
    expect(isViewEnabled("recap", labs, true)).toBe(false);
    expect(isViewEnabled("recon", labs, true)).toBe(true);
    for (const view of ["today", "week", "month", "tickets", "reports", "settings"]) {
      expect(isViewEnabled(view, DEFAULT_LABS, false)).toBe(true);
    }
  });

  it("needs both the Labs flag and Bitbucket for code review", () => {
    expect(isViewEnabled("review", ALL_LABS_ON, false)).toBe(false);
    expect(isViewEnabled("review", { ...ALL_LABS_ON, codeReview: false }, true)).toBe(false);
    expect(isViewEnabled("review", ALL_LABS_ON, true)).toBe(true);
    expect(isReportTabEnabled("pr-analytics", ALL_LABS_ON, false)).toBe(false);
    expect(isReportTabEnabled("reviews", ALL_LABS_ON, true)).toBe(true);
  });

  it("gates the Composition and Focus report tabs behind insight reports", () => {
    expect(isReportTabEnabled("composition", DEFAULT_LABS, true)).toBe(false);
    expect(isReportTabEnabled("focus", DEFAULT_LABS, true)).toBe(false);
    expect(isReportTabEnabled("summary", DEFAULT_LABS, true)).toBe(true);
    expect(isReportTabEnabled("trends", DEFAULT_LABS, true)).toBe(true);
  });
});
