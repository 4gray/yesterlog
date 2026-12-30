import { DEFAULT_APP_ICON, isAppIconId, type AppIconId } from "../../shared/appIcons";
import { nativeApi } from "../api/native";

export const APP_ICON_STORAGE_KEY = "yesterlog-app-icon";

export const readAppIcon = (): AppIconId => {
  try {
    const stored = localStorage.getItem(APP_ICON_STORAGE_KEY);
    return isAppIconId(stored) ? stored : DEFAULT_APP_ICON;
  } catch {
    return DEFAULT_APP_ICON;
  }
};

export const chooseAppIcon = (id: AppIconId) => {
  try {
    localStorage.setItem(APP_ICON_STORAGE_KEY, id);
  } catch {
    /* ignore persistence failures */
  }
  void nativeApi.setAppIcon(id);
};

/** On launch the system shows the installed icon, so only another choice needs applying. */
export const applyStoredAppIcon = () => {
  const id = readAppIcon();
  if (id !== DEFAULT_APP_ICON) void nativeApi.setAppIcon(id);
};
