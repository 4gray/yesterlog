import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { APP_ICONS, DEFAULT_APP_ICON } from "../shared/appIcons";
import { APP_ICON_FILE, readAppIcon, writeAppIcon } from "./appIcon";

describe("app icon choice", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "yesterlog-icon-"));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("remembers the chosen icon", () => {
    writeAppIcon(dir, "night");
    expect(readAppIcon(dir)).toBe("night");
  });

  it.each([undefined, "{", "null", '{"icon":"../../etc/passwd"}'])("falls back to the default for %s", (content) => {
    if (content !== undefined) fs.writeFileSync(path.join(dir, APP_ICON_FILE), content);
    expect(readAppIcon(dir)).toBe(DEFAULT_APP_ICON);
  });

  it("ships a picture for every icon", () => {
    for (const { id } of APP_ICONS) expect(fs.existsSync(`build/app-icons/${id}.png`), id).toBe(true);
  });
});
