import type { JiraWorklog } from "../../shared/types";
import { findGaps, MINUTES_PER_DAY, nearestFreeStart, type CalendarItem, type Range } from "./dayCalendar";
import type { ReconstructConfidence, ReconstructSignal } from "./reconstruct";

/** Suggested durations are estimates, so they are offered in quarter hours. */
const STEP_MINUTES = 15;
/** A suggestion further than this from its activity would misreport when the work happened. */
const MAX_SHIFT_MINUTES = 120;

const CONFIDENCE_RANK: Record<ReconstructConfidence, number> = { high: 2, med: 1, low: 0 };

const signalRange = (signal: ReconstructSignal): Range => {
  const startMin = signal.startMinute ?? signal.startHour * 60;
  return { startMin, endMin: Math.min(startMin + signal.durationMinutes, MINUTES_PER_DAY) };
};

/** Minutes covered by at least one range, so parallel traces of the same work count once. */
const coveredMinutes = (ranges: Range[]) => {
  let covered = 0;
  let reached = 0;
  for (const { startMin, endMin } of [...ranges].sort((a, b) => a.startMin - b.startMin)) {
    covered += Math.max(0, endMin - Math.max(startMin, reached));
    reached = Math.max(reached, endMin);
  }
  return covered;
};

const joinDescriptions = (signals: ReconstructSignal[]) =>
  [...new Set(signals.map((signal) => signal.naiveDescription.trim()).filter(Boolean))].join(" ");

/** One suggestion for everything detected on a ticket (or, without one, on a pull request). */
const mergeSignals = (group: string, signals: ReconstructSignal[]): ReconstructSignal | undefined => {
  const minutes = coveredMinutes(signals.map(signalRange));
  // A lone status move or comment edit is a trace of work, not an entry worth logging.
  if (minutes < STEP_MINUTES) {
    return undefined;
  }
  const [lead] = [...signals].sort(
    (a, b) => CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence] || b.durationMinutes - a.durationMinutes
  );
  // Commits and reviews already say what was done; Jira touches speak only when there is nothing else.
  const work = signals.filter((signal) => signal.kind !== "jira");
  const rest = signals.length - 1;
  return {
    ...lead,
    id: group,
    durationMinutes: Math.round(minutes / STEP_MINUTES) * STEP_MINUTES,
    sub: rest > 0 ? `${lead.sub} · +${rest} more` : lead.sub,
    naiveDescription: joinDescriptions(work.length > 0 ? work : signals)
  };
};

const mergeByTicket = (signals: ReconstructSignal[]): ReconstructSignal[] => {
  const groups = new Map<string, ReconstructSignal[]>();
  for (const signal of signals) {
    const group = signal.key || signal.pullRequest || signal.id;
    groups.set(group, [...(groups.get(group) ?? []), signal]);
  }
  return [...groups].flatMap(([group, members]) => mergeSignals(group, members) ?? []);
};

/** Why a suggestion can't be logged unseen: Jira needs a ticket, and the entry needs free time. */
export const suggestionBlockedReason = (item: CalendarItem) =>
  !item.signal?.key ? "No ticket" : item.hasNoFreeSlot ? "No free time" : undefined;

/** How many suggestions "Accept all" can log. */
export const countAcceptable = (items: CalendarItem[] = []) => items.filter((item) => !suggestionBlockedReason(item)).length;

/**
 * Free time for a suggestion near its activity: all of it if possible, else as much as a nearby
 * gap holds. Undefined when no gap within reach holds at least half.
 */
const fitNear = (preferredStart: number, duration: number, blockers: CalendarItem[], window: Range): Range | undefined => {
  const isNear = (startMin: number) => Math.abs(startMin - preferredStart) <= MAX_SHIFT_MINUTES;
  const walls: CalendarItem[] = [
    { startMin: 0, endMin: window.startMin },
    { startMin: window.endMin, endMin: MINUTES_PER_DAY }
  ].map((range, index) => ({ ...range, id: `wall:${index}`, kind: "ghost", colorRole: "muted", layer: "committed" }));
  const startMin = nearestFreeStart(preferredStart, duration, [...blockers, ...walls]);
  if (startMin !== undefined && isNear(startMin)) {
    return { startMin, endMin: startMin + duration };
  }
  return findGaps(blockers, window.startMin, window.endMin, STEP_MINUTES)
    .map((gap) => {
      const length = Math.min(duration, Math.floor((gap.endMin - gap.startMin) / STEP_MINUTES) * STEP_MINUTES);
      const start = Math.max(gap.startMin, Math.min(preferredStart, gap.endMin - length));
      return { startMin: start, endMin: start + length };
    })
    // Under half the estimate would misreport the work, so it is better left to be logged by hand.
    .filter((range) => isNear(range.startMin) && (range.endMin - range.startMin) * 2 >= duration)
    .sort(
      (a, b) =>
        b.endMin - b.startMin - (a.endMin - a.startMin) ||
        Math.abs(a.startMin - preferredStart) - Math.abs(b.startMin - preferredStart)
    )[0];
};

/**
 * Detected-but-unlogged activity of one day, as at most one suggestion per ticket. Suggestions sit
 * in free time close to the activity itself: never on logged time or each other, never outside the
 * hours the day has traces for, and never past `nowMin` when the day is today.
 */
export const buildDaySuggestions = (
  signals: ReconstructSignal[],
  worklogs: JiraWorklog[],
  occupied: CalendarItem[],
  nowMin = MINUTES_PER_DAY
): CalendarItem[] => {
  const loggedKeys = new Set(worklogs.map((worklog) => worklog.issueKey));
  // Without a ticket, a worklog carrying the suggested description is the only sign it was accepted.
  const loggedComments = new Set(worklogs.map((worklog) => worklog.comment?.trim() ?? ""));
  const isOpen = (signal: ReconstructSignal) =>
    signal.key ? !loggedKeys.has(signal.key) : !loggedComments.has(signal.naiveDescription.trim());

  const timed = signals.filter((signal) => !signal.isMarker && signal.durationMinutes > 0);
  const suggestions = mergeByTicket(timed.filter(isOpen)).filter(isOpen);
  const traces = [...timed.map(signalRange), ...occupied];
  const window = {
    startMin: Math.max(0, Math.min(...traces.map((range) => range.startMin))),
    endMin: Math.min(nowMin, Math.max(...traces.map((range) => range.endMin)))
  };
  const blockers = occupied.map((item) => ({ ...item, layer: "committed" as const }));

  return suggestions
    // The surest suggestions choose first and keep their real time; weaker ones fit around them.
    .sort(
      (a, b) =>
        CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence] ||
        signalRange(a).startMin - signalRange(b).startMin
    )
    .map((signal): CalendarItem => {
      const preferred = signalRange(signal);
      const range = fitNear(preferred.startMin, signal.durationMinutes, blockers, window);
      const item: CalendarItem = {
        id: `ghost:${signal.id}`,
        kind: "ghost",
        ...(range ?? preferred),
        colorRole: "muted",
        layer: "ghost",
        signal: range ? { ...signal, durationMinutes: range.endMin - range.startMin } : signal
      };
      if (!range) {
        return { ...item, hasNoFreeSlot: true };
      }
      blockers.push({ ...item, layer: "committed" });
      return item;
    })
    .sort((a, b) => a.startMin - b.startMin);
};
