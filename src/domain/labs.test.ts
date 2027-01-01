import { describe, expect, it } from "vitest";
import { ALL_LABS_ON, DEFAULT_LABS, isReportTabEnabled, isViewEnabled, resolveLabs } from "./labs";

describe("Labs", () => {
  it("keeps everything on for settings without Labs flags, except the phone", () => {
    expect(resolveLabs({})).toEqual({ ...ALL_LABS_ON, phone: false });
    expect(resolveLabs({ labs: { recap: false } })).toEqual({ ...ALL_LABS_ON, recap: false, phone: false });
    expect(resolveLabs({ labs: { phone: true } }).phone).toBe(true);
  });

  it("starts a fresh install focused on time logging", () => {
    expect(DEFAULT_LABS).toEqual({
      reconstruct: true,
      codeReview: false,
      reports: false,
      recap: false,
      insightReports: false,
      phone: false
    });
  });

  it("hides views that are switched off and never hides the core views", () => {
    const labs = { ...ALL_LABS_ON, recap: false };
    expect(isViewEnabled("recap", labs, true)).toBe(false);
    expect(isViewEnabled("recon", labs, true)).toBe(true);
    for (const view of ["today", "week", "month", "recon", "tickets", "settings"]) {
      expect(isViewEnabled(view, DEFAULT_LABS, false)).toBe(true);
    }
  });

  it("keeps Reports, Review and Recap out of a fresh install's sidebar", () => {
    for (const view of ["reports", "review", "recap"]) {
      expect(isViewEnabled(view, DEFAULT_LABS, true)).toBe(false);
      expect(isViewEnabled(view, ALL_LABS_ON, true)).toBe(true);
    }
  });

  it("needs both the Labs flag and Bitbucket for code review", () => {
    expect(isViewEnabled("review", ALL_LABS_ON, false)).toBe(false);
    expect(isViewEnabled("review", { ...ALL_LABS_ON, codeReview: false }, true)).toBe(false);
    expect(isViewEnabled("review", ALL_LABS_ON, true)).toBe(true);
  });

  it("gates the Composition and Focus report tabs behind insight reports", () => {
    expect(isReportTabEnabled("composition", DEFAULT_LABS)).toBe(false);
    expect(isReportTabEnabled("focus", DEFAULT_LABS)).toBe(false);
    expect(isReportTabEnabled("summary", DEFAULT_LABS)).toBe(true);
    expect(isReportTabEnabled("trends", DEFAULT_LABS)).toBe(true);
    expect(isReportTabEnabled("focus", ALL_LABS_ON)).toBe(true);
    expect(isReportTabEnabled("focus", { ...ALL_LABS_ON, reports: false })).toBe(false);
  });
});
