import { describe, expect, it } from "vitest";
import { isNewerReleaseVersion } from "../../shared/releases";
import { formatWhatsNewVersion, getReleasedWhatsNew, isUnseenWhatsNew, WHATS_NEW } from "./whatsNew";

describe("WHATS_NEW", () => {
  it("lists releases newest first", () => {
    WHATS_NEW.slice(1).forEach((release, index) => {
      expect(isNewerReleaseVersion(WHATS_NEW[index].version, release.version)).toBe(true);
    });
  });

  it("keeps every entry short enough for the card", () => {
    for (const { version, items } of WHATS_NEW) {
      expect(items.length, version).toBeGreaterThan(0);
      expect(items.length, version).toBeLessThanOrEqual(3);
      for (const { title, text } of items) {
        expect(title.length, title).toBeLessThanOrEqual(45);
        expect(text.length, text).toBeLessThanOrEqual(110);
      }
    }
  });

  it("has a picture for every novelty of the newest release", () => {
    expect(WHATS_NEW[0].items.filter((item) => !item.picture)).toEqual([]);
  });
});

describe("getReleasedWhatsNew", () => {
  it("leaves out entries written for a later version", () => {
    expect(getReleasedWhatsNew("4.1.3").map(({ version }) => version)).toEqual(["4.1.0", "4.0.0"]);
    expect(getReleasedWhatsNew("3.5.0")).toEqual([]);
  });
});

describe("isUnseenWhatsNew", () => {
  it("compares with the version the user last saw", () => {
    const [release] = WHATS_NEW;
    expect(isUnseenWhatsNew(release, null)).toBe(true);
    expect(isUnseenWhatsNew(release, "4.0.0")).toBe(true);
    expect(isUnseenWhatsNew(release, release.version)).toBe(false);
  });
});

describe("formatWhatsNewVersion", () => {
  it("drops only a zero patch number", () => {
    expect(formatWhatsNewVersion("4.2.0")).toBe("4.2");
    expect(formatWhatsNewVersion("4.2.10")).toBe("4.2.10");
  });
});
