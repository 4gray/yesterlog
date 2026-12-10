import { Check } from "lucide-react";
import { useState } from "react";
import { APP_THEMES, findTheme, type AppTheme, type ThemePreference } from "../domain/themes";
import { Segmented } from "./Segmented";
import { Switch } from "./Switch";

export interface ThemeControls {
  preference: ThemePreference;
  /** The theme on screen right now. */
  activeThemeId: string;
  choose: (id: string) => void;
  setFollow: (follow: boolean) => void;
}

type ThemeFilter = "all" | "dark" | "light";

const SWATCHES: (keyof AppTheme["palette"])[] = ["accent", "green", "amber", "red", "purple", "teal"];

const themeName = (id: string) => findTheme(id)?.name ?? id;

const ThemePreview = ({ theme }: { theme: AppTheme }) => {
  const p = theme.palette;
  return (
    <span className="theme-tile-preview" aria-hidden="true" style={{ background: p.bg, borderColor: p.border }}>
      <span className="theme-tile-preview-side" style={{ background: p.side }} />
      <span className="theme-tile-preview-body">
        <span className="theme-tile-preview-line is-title" style={{ background: p.text }} />
        <span className="theme-tile-preview-bars">
          <span style={{ background: p.accent, flex: 3 }} />
          <span style={{ background: p.teal, flex: 2 }} />
          <span style={{ background: p.amber, flex: 2 }} />
        </span>
        <span className="theme-tile-preview-line" style={{ background: p.muted, width: "80%" }} />
        <span className="theme-tile-preview-line" style={{ background: p.muted, width: "50%" }} />
      </span>
    </span>
  );
};

/**
 * Settings › Appearance: one theme everywhere, or a light + dark pair that
 * follows the system. While following, a tile fills the slot of its own mode.
 */
export const ThemePicker = ({ controls }: { controls: ThemeControls }) => {
  const { preference, activeThemeId, choose, setFollow } = controls;
  const [filter, setFilter] = useState<ThemeFilter>("all");
  const selected = preference.follow ? [preference.light, preference.dark] : [preference.theme];
  const visible = APP_THEMES.filter((theme) => filter === "all" || theme.mode === filter);

  return (
    <div className="settings-panel">
      <div className="theme-picker-head">
        <div className="appearance-row">
          <strong>Theme</strong>
          <small>
            {preference.follow
              ? "Pick one light and one dark theme. Yesterlog switches between them with your system."
              : `${themeName(preference.theme)} is used everywhere.`}
          </small>
        </div>
        <Segmented
          label="Show themes"
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "dark", label: "Dark" },
            { value: "light", label: "Light" }
          ]}
        />
      </div>

      <div className="theme-grid">
        {visible.map((theme) => {
          const isSelected = selected.includes(theme.id);
          return (
            <button
              key={theme.id}
              type="button"
              className={`theme-tile${isSelected ? " is-selected" : ""}`}
              aria-pressed={isSelected}
              aria-current={theme.id === activeThemeId ? "true" : undefined}
              onClick={() => choose(theme.id)}
            >
              <ThemePreview theme={theme} />
              <span className="theme-tile-text">
                <span className="theme-tile-name">{theme.name}</span>
                <span className="theme-tile-meta">
                  <span className="theme-tile-mode">{theme.mode === "dark" ? "Dark" : "Light"}</span>
                  <span className="theme-tile-swatches" aria-hidden="true">
                    {SWATCHES.map((key) => (
                      <span key={key} style={{ background: theme.palette[key] }} />
                    ))}
                  </span>
                </span>
              </span>
              {isSelected ? (
                <span className="theme-tile-check" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <label className="switch-row">
        <span>
          <strong>Follow system appearance</strong>
          <small>
            {preference.follow
              ? `Light: ${themeName(preference.light)} · Dark: ${themeName(preference.dark)}`
              : "Switch between a light and a dark theme with macOS or Windows."}
          </small>
        </span>
        <Switch label="Follow system appearance" checked={preference.follow} onCheckedChange={setFollow} />
      </label>
    </div>
  );
};
