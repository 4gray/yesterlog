/** App icons offered in Settings › Appearance. Artwork: src/assets/app-icons. */
export const APP_ICONS = [
  { id: "sage", name: "Sage" },
  { id: "paper", name: "Paper" },
  { id: "graphite", name: "Graphite" },
  { id: "night", name: "Night" },
  { id: "plum", name: "Plum" },
  { id: "ink", name: "Ink" }
] as const;

export type AppIconId = (typeof APP_ICONS)[number]["id"];

/** Also the icon built into the installers; run `npm run assets:icons` after changing it. */
export const DEFAULT_APP_ICON: AppIconId = "sage";

export const isAppIconId = (value: unknown): value is AppIconId => APP_ICONS.some((icon) => icon.id === value);
