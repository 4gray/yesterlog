import { describe, expect, it } from "vitest";
import type { JiraTicket, TicketsResult } from "../../shared/types";
import {
  buildDockColorMap,
  DOCK_PALETTE,
  formatRelativeTime,
  getDockStatus,
  isUnloggedDone,
  rankDockTickets
} from "./activeWork";

const ticket = (overrides: Partial<JiraTicket>): JiraTicket => ({
  id: "id",
  key: "YLOG-1",
  summary: "Summary",
  projectKey: "YLOG",
  projectName: "Yesterlog Product",
  statusName: "In Progress",
  statusCategory: "indeterminate",
  loggedSecondsTotal: 0,
  url: "https://example.atlassian.net/browse/YLOG-1",
  ...overrides
});

describe("getDockStatus", () => {
  it("marks done tickets as done", () => {
    expect(getDockStatus(ticket({ statusCategory: "done", statusName: "Closed" }))).toEqual({
      tone: "done",
      label: "Closed"
    });
  });

  it("detects review/QA statuses regardless of category", () => {
    expect(getDockStatus(ticket({ statusName: "In Review" })).tone).toBe("review");
    expect(getDockStatus(ticket({ statusName: "Design QA" })).tone).toBe("review");
  });

  it("uses the new tone for new-category tickets", () => {
    expect(getDockStatus(ticket({ statusCategory: "new", statusName: "Ready" })).tone).toBe("new");
  });

  it("falls back to progress for indeterminate work", () => {
    expect(getDockStatus(ticket({ statusName: "Blocked" })).tone).toBe("progress");
  });
});

describe("buildDockColorMap", () => {
  it("assigns stable palette colors per key in order", () => {
    const map = buildDockColorMap([ticket({ key: "A" }), ticket({ key: "B" }), ticket({ key: "A" })]);
    expect(map.get("A")).toBe(DOCK_PALETTE[0]);
    expect(map.get("B")).toBe(DOCK_PALETTE[1]);
    expect(map.size).toBe(2);
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-06-23T12:00:00.000Z");

  it("returns undefined for missing or invalid input", () => {
    expect(formatRelativeTime(undefined, now)).toBeUndefined();
    expect(formatRelativeTime("not-a-date", now)).toBeUndefined();
  });

  it("formats recent and older timestamps", () => {
    expect(formatRelativeTime("2026-06-23T11:48:00.000Z", now)).toBe("12m ago");
    expect(formatRelativeTime("2026-06-20T12:00:00.000Z", now)).toBe("3d ago");
    expect(formatRelativeTime("2026-06-23T11:59:50.000Z", now)).toBe("just now");
  });
});

describe("rankDockTickets", () => {
  const result = (parts: Partial<TicketsResult>): TicketsResult => ({
    fetchedAt: "2026-12-10T09:00:00.000Z",
    accountId: "me",
    inProgress: [],
    recentlyClosed: [],
    ...parts
  });
  const keys = (tickets: JiraTicket[]) => tickets.map((candidate) => candidate.key);

  it("returns nothing before tickets load", () => {
    expect(rankDockTickets(undefined)).toEqual({ tickets: [], activeCount: 0 });
  });

  it("puts in-flight work first, then unlogged done, then other done, then backlog", () => {
    const ranked = rankDockTickets(
      result({
        inProgress: [
          ticket({ key: "TODO-1", statusCategory: "new", statusName: "To Do", updatedAt: "2026-12-09T10:00:00Z" }),
          ticket({ key: "PROG-1", statusName: "In Progress", updatedAt: "2026-12-01T10:00:00Z" }),
          ticket({ key: "REV-1", statusName: "Code Review", updatedAt: "2026-12-08T10:00:00Z" })
        ],
        recentlyClosed: [
          ticket({ key: "DONE-LOGGED", statusCategory: "done", statusName: "Done", activity: { hasMyWorklog: true } }),
          ticket({ key: "DONE-UNLOGGED", statusCategory: "done", statusName: "Done", activity: { hasMyWorklog: false } })
        ]
      })
    );

    expect(keys(ranked.tickets)).toEqual(["PROG-1", "REV-1", "DONE-UNLOGGED", "DONE-LOGGED", "TODO-1"]);
    expect(ranked.activeCount).toBe(2);
  });

  it("surfaces review tickets reassigned away from me and keeps others' work out of the front", () => {
    const ranked = rankDockTickets(
      result({
        inProgress: [ticket({ key: "MINE-1", updatedAt: "2026-12-01T10:00:00Z" })],
        touched: [
          ticket({ key: "COMMENTED-1", updatedAt: "2026-12-09T10:00:00Z", activity: { updatedByMe: true } }),
          ticket({ key: "REVIEW-1", statusName: "In Review", activity: { updatedByMe: true } }),
          ticket({ key: "LOGGED-1", updatedAt: "2026-11-30T10:00:00Z", activity: { loggedRecently: true } }),
          ticket({ key: "OTHER-TODO", statusCategory: "new", statusName: "To Do", activity: { updatedByMe: true } })
        ]
      })
    );

    expect(keys(ranked.tickets)).toEqual(["LOGGED-1", "MINE-1", "REVIEW-1", "COMMENTED-1", "OTHER-TODO"]);
    expect(ranked.activeCount).toBe(3);
  });

  it("orders ties by favorite, recent worklog, then most recently updated", () => {
    const ranked = rankDockTickets(
      result({
        inProgress: [
          ticket({ key: "NEWEST", updatedAt: "2026-12-09T10:00:00Z" }),
          ticket({ key: "LOGGED", updatedAt: "2026-12-01T10:00:00Z", activity: { loggedRecently: true } }),
          ticket({ key: "FAV", updatedAt: "2026-11-01T10:00:00Z" }),
          ticket({ key: "OLDER", updatedAt: "2026-12-05T10:00:00Z" })
        ]
      }),
      ["FAV"]
    );

    expect(keys(ranked.tickets)).toEqual(["FAV", "LOGGED", "NEWEST", "OLDER"]);
  });

  it("lifts To Do tickets I touched above the untouched backlog and de-duplicates keys", () => {
    const todo = { statusCategory: "new" as const, statusName: "To Do" };
    const ranked = rankDockTickets(
      result({
        inProgress: [
          ticket({ key: "BACKLOG", ...todo, updatedAt: "2026-12-09T10:00:00Z" }),
          ticket({ key: "STARTED", ...todo, updatedAt: "2026-11-01T10:00:00Z", activity: { updatedByMe: true } })
        ],
        touched: [ticket({ key: "STARTED", ...todo })]
      })
    );

    expect(keys(ranked.tickets)).toEqual(["STARTED", "BACKLOG"]);
  });
});

describe("isUnloggedDone", () => {
  it("only flags done tickets Jira confirmed have no worklog of mine", () => {
    expect(isUnloggedDone(ticket({ statusCategory: "done", activity: { hasMyWorklog: false } }))).toBe(true);
    expect(isUnloggedDone(ticket({ statusCategory: "done" }))).toBe(false);
    expect(isUnloggedDone(ticket({ statusCategory: "done", activity: { hasMyWorklog: true } }))).toBe(false);
    expect(isUnloggedDone(ticket({ activity: { hasMyWorklog: false } }))).toBe(false);
  });
});
