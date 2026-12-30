import { nearestFreeStart, type CalendarItem } from "../../src/domain/dayCalendar";
import { DAY, STEP } from "./time";

export interface Slot {
  start: number;
  length: number;
}

export type Grip = "body" | "top" | "bottom";

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const snap = (minutes: number) => Math.round(minutes / STEP) * STEP;

/** Where a slot lands after its body or one of its edges was dragged by `delta` minutes. */
export const dragSlot = (from: Slot, grip: Grip, delta: number): Slot => {
  const end = from.start + from.length;
  const by = snap(delta);
  if (grip === "body") return { start: clamp(from.start + by, 0, DAY - from.length), length: from.length };
  if (grip === "bottom") return { start: from.start, length: clamp(from.length + by, STEP, DAY - from.start) };
  const start = clamp(from.start + by, 0, end - STEP);
  return { start, length: end - start };
};

export const overlapping = <T extends Slot>(slot: Slot, others: T[]) =>
  others.find((other) => other.start < slot.start + slot.length && slot.start < other.start + other.length);

const asBlockers = (slots: Slot[]): CalendarItem[] =>
  slots.map((slot, index) => ({
    id: String(index),
    kind: "worklog",
    startMin: slot.start,
    endMin: slot.start + slot.length,
    colorRole: "muted",
    layer: "committed"
  }));

const WORKDAY_START = 9 * 60;

/** A free place for time added without choosing one: right after the day's last entry, never in the future. */
export const suggestSlot = (length: number, taken: Slot[], latestEnd = DAY): Slot => {
  const lastEnd = taken.length ? Math.max(...taken.map((slot) => slot.start + slot.length)) : WORKDAY_START;
  const after = Math.ceil(lastEnd / STEP) * STEP;
  const latest = Math.max(0, Math.floor((latestEnd - length) / STEP) * STEP);
  const wanted = Math.min(after, latest);
  return { start: nearestFreeStart(wanted, length, asBlockers(taken), Math.max(latestEnd, length)) ?? wanted, length };
};
