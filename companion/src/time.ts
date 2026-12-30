import { fromLocalDateKey, toLocalDateKey } from "../../src/utils/date";

export const STEP = 15;
export const DAY = 24 * 60;

const two = (value: number) => String(value).padStart(2, "0");

export const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${two(minutes % 60)}`;
export const span = (start: number, length: number) => `${clock(start)} – ${clock(start + length)}`;

/** 105 → "1h 45m", 120 → "2h", 30 → "30m". */
export const duration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${two(rest)}m` : `${hours}h`;
};

export const minuteOf = (date: Date) => date.getHours() * 60 + date.getMinutes();

export const at = (dateKey: string, minutes: number) => {
  const date = fromLocalDateKey(dateKey);
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date;
};

export const shiftDay = (dateKey: string, days: number) => {
  const date = fromLocalDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
};

export const dayName = (dateKey: string, todayKey: string) => {
  if (dateKey === todayKey) return "Today";
  if (dateKey === shiftDay(todayKey, -1)) return "Yesterday";
  return fromLocalDateKey(dateKey).toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" });
};

/** The last `count` days up to today, oldest first. */
export const previousDays = (todayKey: string, count: number) =>
  Array.from({ length: count }, (_, index) => shiftDay(todayKey, index - count + 1));
