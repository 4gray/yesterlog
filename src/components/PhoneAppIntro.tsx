import type { CSSProperties } from "react";
import { Check } from "lucide-react";

const POINTS = [
  ["Suggestions.", "Work you did but have not logged yet."],
  ["Drag to set the time.", "Move the entry or pull its edges."],
  ["Quick ticket search.", "By a word, a number or your recent tickets."]
];

const DAYS: Array<[string, number]> = [
  ["Mon", 100],
  ["Tue", 100],
  ["Wed", 52],
  ["Thu", 0],
  ["Fri", 0]
];

/** Top of Settings › Phone: what the phone app is for. */
export const PhoneAppIntro = () => (
  <section className="phone-intro">
    <div>
      <h2>Add what you forgot on the way home</h2>
      <ul>
        {POINTS.map(([title, text]) => (
          <li key={title}>
            <Check size={16} aria-hidden="true" />
            <span>
              <strong>{title}</strong> {text}
            </span>
          </li>
        ))}
      </ul>
    </div>
    <div className="phone-intro-device" aria-hidden="true">
      <b>Wednesday</b>
      <div className="phone-intro-days">
        {DAYS.map(([day, share]) => (
          <span key={day} className={day === "Wed" ? "is-today" : undefined}>
            <i style={{ "--share": `${share}%` } as CSSProperties} />
            {day}
          </span>
        ))}
      </div>
      <p>
        <strong>4h 05m</strong> of 8h
      </p>
      <div className="phone-intro-entry">
        <code>WEB-88</code>
        <strong>Tighten dashboard spacing</strong>
        <em>Log 1h 45m</em>
      </div>
    </div>
  </section>
);
