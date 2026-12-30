import { useState } from "react";
import { APP_ICONS } from "../../shared/appIcons";
import { chooseAppIcon, readAppIcon } from "../app/appIcon";
import classicIcon from "../assets/app-icon.png";

const ART = import.meta.glob<string>("../assets/app-icons/*.svg", { eager: true, import: "default", query: "?url" });

/** Settings › Appearance: the icon shown in the Dock or taskbar while Yesterlog runs. */
export const AppIconPicker = () => {
  const [selected, setSelected] = useState(readAppIcon);

  return (
    <div className="settings-panel">
      <div className="appearance-row">
        <strong>App icon</strong>
        <small>Shown in the Dock or taskbar while Yesterlog is running. The installed app keeps its own icon.</small>
      </div>
      <div className="app-icon-grid">
        {APP_ICONS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className={`app-icon-tile${id === selected ? " is-selected" : ""}`}
            aria-pressed={id === selected}
            onClick={() => {
              setSelected(id);
              chooseAppIcon(id);
            }}
          >
            <img src={ART[`../assets/app-icons/${id}.svg`] ?? classicIcon} alt="" width={64} height={64} />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
