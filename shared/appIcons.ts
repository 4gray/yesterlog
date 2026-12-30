/** App icons offered in Settings › Appearance. Artwork: src/assets/app-icons. */
export const APP_ICONS = [
  { id: "sage", name: "Sage" },
  { id: "paper", name: "Paper" },
  { id: "graphite", name: "Graphite" },
  { id: "night", name: "Night" },
  { id: "plum", name: "Plum" },
  { id: "ink", name: "Ink" },
  { id: "bold-sage", name: "Bold sage" },
  { id: "bold-amber", name: "Bold amber" },
  { id: "board", name: "Board" },
  { id: "planner", name: "Planner" },
  { id: "planner-dark", name: "Planner dark" },
  { id: "clock-sage", name: "Clock sage" },
  { id: "clock-paper", name: "Clock paper" },
  { id: "clock-night", name: "Clock night" },
  { id: "clock-tickets", name: "Clock tickets" },
  { id: "dial-sage", name: "Dial sage" },
  { id: "dial-clay", name: "Dial clay" },
  { id: "classic", name: "Classic" }
] as const;

export type AppIconId = (typeof APP_ICONS)[number]["id"];

/** Also the icon built into the installers; run `npm run assets:icons` after changing it. */
export const DEFAULT_APP_ICON: AppIconId = "sage";

export const isAppIconId = (value: unknown): value is AppIconId => APP_ICONS.some((icon) => icon.id === value);
