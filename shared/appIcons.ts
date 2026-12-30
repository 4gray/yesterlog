/** App icons offered in Settings › Appearance. Art: src/assets/app-icons, PNGs: build/app-icons. */
export const APP_ICONS = [
  { id: "classic", name: "Classic" },
  { id: "week-sage", name: "Week, sage" },
  { id: "week-paper", name: "Week, paper" },
  { id: "week-night", name: "Week, night" },
  { id: "week-tickets", name: "Week, tickets" },
  { id: "dial-sage", name: "Dial, sage" },
  { id: "dial-paper", name: "Dial, paper" },
  { id: "dial-night", name: "Dial, night" },
  { id: "dial-clay", name: "Dial, clay" },
  { id: "columns-sage", name: "Columns, sage" },
  { id: "columns-clay", name: "Columns, clay" }
] as const;

export type AppIconId = (typeof APP_ICONS)[number]["id"];

/** The icon the installed app ships with (build/icon.*). */
export const DEFAULT_APP_ICON: AppIconId = "classic";

export const isAppIconId = (value: unknown): value is AppIconId => APP_ICONS.some((icon) => icon.id === value);
