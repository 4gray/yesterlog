import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { APP_ICONS, DEFAULT_APP_ICON, type AppIconId } from "../../shared/appIcons";
import { nativeApi } from "../api/native";
import classicIcon from "../assets/app-icons/classic.png";

const artwork = import.meta.glob<string>("../assets/app-icons/*.svg", { eager: true, query: "?url", import: "default" });
const artworkFor = (id: AppIconId) => (id === "classic" ? classicIcon : artwork[`../assets/app-icons/${id}.svg`]);

/** Settings › Appearance: the icon of the running app, kept by the main process. */
export const AppIconPicker = () => {
  const [selected, setSelected] = useState<AppIconId>(DEFAULT_APP_ICON);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void nativeApi
      .getAppIcon()
      .then((icon) => {
        if (active) setSelected(icon);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const choose = (icon: AppIconId) => {
    const previous = selected;
    setSelected(icon);
    setFailed(false);
    nativeApi.setAppIcon(icon).catch(() => {
      setSelected(previous);
      setFailed(true);
    });
  };

  return (
    <div className="settings-panel">
      <div className="appearance-row">
        <strong>App icon</strong>
        <small>
          Shown in the Dock or taskbar while Yesterlog is running. The installed app keeps the default icon when it is
          closed.
        </small>
      </div>
      <div className="app-icon-grid">
        {APP_ICONS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className={`app-icon-tile${id === selected ? " is-selected" : ""}`}
            aria-pressed={id === selected}
            onClick={() => choose(id)}
          >
            <img src={artworkFor(id)} alt="" width={72} height={72} />
            <span>{name}</span>
            {id === selected && (
              <span className="theme-tile-check" aria-hidden="true">
                <Check size={12} strokeWidth={3} />
              </span>
            )}
          </button>
        ))}
      </div>
      {failed && <p role="alert">The icon could not be changed. Try again.</p>}
    </div>
  );
};
