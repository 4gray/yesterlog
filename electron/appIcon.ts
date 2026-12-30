import fs from "node:fs";
import path from "node:path";
import { DEFAULT_APP_ICON, isAppIconId, type AppIconId } from "../shared/appIcons";

export const APP_ICON_FILE = "app-icon.json";

/** Unknown, damaged or missing choices fall back to the icon the app ships with. */
export const readAppIcon = (userDataPath: string): AppIconId => {
  try {
    const stored: unknown = JSON.parse(fs.readFileSync(path.join(userDataPath, APP_ICON_FILE), "utf8"));
    const id = (stored as { icon?: unknown } | null)?.icon;
    return isAppIconId(id) ? id : DEFAULT_APP_ICON;
  } catch {
    return DEFAULT_APP_ICON;
  }
};

export const writeAppIcon = (userDataPath: string, icon: AppIconId) => {
  fs.writeFileSync(path.join(userDataPath, APP_ICON_FILE), JSON.stringify({ icon }), "utf8");
};
