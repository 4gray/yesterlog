import { describe, expect, it } from "vitest";
import type { JiraWorklog } from "../../shared/types";
import { MINUTES_PER_DAY, rangesOverlap, type CalendarItem } from "./dayCalendar";
import { buildDaySuggestions, countAcceptable } from "./daySuggestions";
import type { ReconstructSignal } from "./reconstruct";

const signal = (over: Partial<ReconstructSignal>): ReconstructSignal => ({
  id: "s",
  kind: "commit",
  key: "X-1",
  title: "Coding",
  sub: "",
  durationMinutes: 60,
  isMarker: false,
  confidence: "med",
  startHour: 9,
  naiveDescription: "Coding — 2 commits.",
  ...over
});
const touch = (id: string, startMinute: number, durationMinutes: number, key = "X-1") =>
  signal({ id, key, kind: "jira", title: "Moved", startMinute, durationMinutes, naiveDescription: `Touch ${id}.` });
const log = (issueKey: string, comment?: string) =>
  ({ id: issueKey, issueKey, comment, started: "2026-06-18T06:00:00.000Z", timeSpentSeconds: 600 }) as JiraWorklog;
const busy = (startMin: number, endMin: number): CalendarItem => ({
  id: `busy:${startMin}`,
  kind: "worklog",
  startMin,
  endMin,
  colorRole: "accent",
  layer: "committed"
});
const overlaps = (a: CalendarItem, b: CalendarItem) => rangesOverlap(a.startMin, a.endMin, b.startMin, b.endMin);

describe("buildDaySuggestions", () => {
  it("falls back to the hour when a signal has no exact start", () => {
    const [item] = buildDaySuggestions([signal({})], [], []);
    expect(item).toMatchObject({ kind: "ghost", layer: "ghost", startMin: 540, endMin: 600 });
  });

  it("offers one suggestion per ticket and counts parallel activity once", () => {
    const items = buildDaySuggestions(
      [
        signal({ id: "commits", startMinute: 540, durationMinutes: 90, confidence: "high" }),
        signal({ id: "pr", kind: "pr", startMinute: 570, durationMinutes: 90, confidence: "low", naiveDescription: "PR." }),
        touch("a", 560, 10),
        touch("b", 600, 15)
      ],
      [],
      []
    );
    expect(items).toHaveLength(1);
    // 9:00–10:30 and 9:30–11:00 cover two hours; the Jira touches fall inside them.
    expect(items[0]).toMatchObject({ startMin: 540, endMin: 660 });
    expect(items[0].signal).toMatchObject({
      durationMinutes: 120,
      confidence: "high",
      naiveDescription: "Coding — 2 commits. PR."
    });
  });

  it("adds up separate Jira touches but ignores a lone short one", () => {
    const items = buildDaySuggestions([touch("a", 540, 15), touch("b", 700, 15), touch("c", 600, 10, "X-2")], [], []);
    expect(items.map((item) => [item.signal!.key, item.signal!.durationMinutes])).toEqual([["X-1", 30]]);
    expect(items[0].signal!.naiveDescription).toBe("Touch a. Touch b.");
  });

  it("merges ticketless activity of one pull request only", () => {
    const items = buildDaySuggestions(
      [
        signal({ id: "a", key: "", pullRequest: "web#1" }),
        signal({ id: "b", key: "", pullRequest: "web#1", kind: "pr", naiveDescription: "PR 1." }),
        signal({ id: "c", key: "", pullRequest: "web#2", naiveDescription: "PR 2." })
      ],
      [],
      []
    );
    expect(items).toHaveLength(2);
  });

  it("drops markers and zero-duration signals", () => {
    expect(buildDaySuggestions([signal({ isMarker: true }), signal({ id: "b", durationMinutes: 0 })], [], [])).toEqual([]);
  });

  it("drops a ticket already logged that day, and accepted activity without a ticket", () => {
    expect(buildDaySuggestions([signal({})], [log("X-1")], [])).toEqual([]);
    const ticketless = [
      signal({ id: "a", key: "", pullRequest: "web#1" }),
      signal({ id: "b", key: "", pullRequest: "web#1", kind: "pr", naiveDescription: "PR 1." })
    ];
    const [item] = buildDaySuggestions(ticketless, [], []);
    expect(buildDaySuggestions(ticketless, [log("X-9", item.signal!.naiveDescription)], [])).toEqual([]);
  });

  it("never overlaps logged time or another suggestion", () => {
    const occupied = [busy(540, 600)];
    const items = buildDaySuggestions(
      [signal({ id: "a", startMinute: 500 }), signal({ id: "b", key: "X-2", startMinute: 610 })],
      [],
      occupied
    );
    expect(items).toHaveLength(2);
    expect(overlaps(items[0], items[1])).toBe(false);
    expect(items.some((item) => overlaps(item, occupied[0]))).toBe(false);
  });

  it("shortens a suggestion to the nearby gap instead of pushing it into the night", () => {
    // Logged 8:00–12:00 and 13:00–18:00: only the hour between them is free.
    const [item] = buildDaySuggestions([signal({ startMinute: 660, durationMinutes: 120 })], [], [
      busy(480, 720),
      busy(780, 1080)
    ]);
    expect(item).toMatchObject({ startMin: 720, endMin: 780 });
    expect(item.signal!.durationMinutes).toBe(60);
  });

  it("flags a suggestion with nothing free near its activity", () => {
    expect(buildDaySuggestions([signal({})], [], [busy(0, MINUTES_PER_DAY)])[0].hasNoFreeSlot).toBe(true);
    // The evening is free, but it is hours after the work happened.
    const lateTrace = touch("late", 1320, 15, "X-2");
    const items = buildDaySuggestions([signal({ startMinute: 600 }), lateTrace], [], [busy(480, 1080)]);
    expect(items.find((item) => item.signal!.key === "X-1")?.hasNoFreeSlot).toBe(true);
    expect(items.find((item) => item.signal!.key === "X-2")).toMatchObject({ startMin: 1320, endMin: 1335 });
  });

  it("does not squeeze hours of work into a sliver of free time", () => {
    const [item] = buildDaySuggestions([signal({ startMinute: 660, durationMinutes: 180 })], [], [
      busy(480, 720),
      busy(780, 1080)
    ]);
    expect(item.hasNoFreeSlot).toBe(true);
    expect(item.signal!.durationMinutes).toBe(180);
    expect(countAcceptable([item])).toBe(0);
  });

  it("stays in the past when the day is today", () => {
    const items = buildDaySuggestions(
      [signal({ startMinute: 840, durationMinutes: 120 }), signal({ id: "b", key: "X-2", startMinute: 780 })],
      [],
      [],
      900
    );
    expect(items.every((item) => item.endMin <= 900)).toBe(true);
  });
});
