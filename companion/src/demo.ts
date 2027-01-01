import { toLocalDateKey } from "../../src/utils/date";
import type { Client, Suggestion } from "./client";
import type { Entry } from "./outbox";
import { rankTickets, type Ticket } from "./ticketSearch";
import { at, shiftDay } from "./time";

const TICKETS: Ticket[] = [
  { key: "YLOG-204", title: "Rework weekly progress model", status: "In progress", mine: true },
  { key: "YLOG-401", title: "Polish Add Time modal keyboard flow", status: "In review", mine: true },
  { key: "WEB-88", title: "Tighten dashboard spacing for release screenshots", status: "In progress", mine: true },
  { key: "OPS-77", title: "Investigate stale Jira worklog sync window", status: "In progress", mine: true },
  { key: "MOB-215", title: "Check compact picker layout on narrow screens", status: "Done", mine: true },
  { key: "YLOG-506", title: "Backfill created date in ticket summaries", status: "Done", mine: true },
  { key: "WEB-91", title: "Dashboard empty states", status: "To do", mine: true },
  { key: "WEB-102", title: "Export button does nothing on Safari", status: "To do", mine: true },
  { key: "OPS-81", title: "Rotate the staging certificates", status: "In progress", mine: true }
];

const ELSEWHERE: Ticket[] = [
  { key: "WEB-17", title: "Dashboard widgets load twice", status: "Done", mine: false },
  { key: "OPS-12", title: "Grafana dashboard for sync errors", status: "In progress", mine: false },
  { key: "MOB-140", title: "Sync indicator on the lock screen", status: "To do", mine: false },
  { key: "YLOG-512", title: "Empty state for the month view", status: "Selected", mine: false }
];

/** Working days before today, latest first, so the demo week looks lived in on any weekday. */
const workdaysBack = (todayKey: string, count: number) => {
  const days: string[] = [];
  for (let back = 1; days.length < count; back += 1) {
    const dateKey = shiftDay(todayKey, -back);
    const weekday = at(dateKey, 0).getDay();
    if (weekday !== 0 && weekday !== 6) days.push(dateKey);
  }
  return days;
};

/** A Jira made up of sample tickets, with a connection that can be cut. */
export const createDemo = (isConnected: () => boolean): Client => {
  const today = toLocalDateKey(new Date());
  let nextId = 1000;
  const titleOf = (key: string) => [...TICKETS, ...ELSEWHERE].find((ticket) => ticket.key === key)?.title ?? key;
  const entry = (key: string, dateKey: string, start: number, minutes: number): Entry => ({
    id: String((nextId += 1)),
    key,
    title: titleOf(key),
    started: at(dateKey, start).toISOString(),
    seconds: minutes * 60
  });
  const [one, two, three, four] = workdaysBack(today, 4);
  let entries: Entry[] = [
    entry("YLOG-401", today, 570, 140),
    entry("YLOG-204", today, 900, 90),
    entry("MOB-215", one, 540, 180),
    entry("YLOG-204", one, 780, 240),
    entry("YLOG-506", two, 540, 180),
    entry("OPS-77", two, 780, 300),
    entry("YLOG-204", three, 540, 240),
    entry("WEB-88", three, 840, 240),
    entry("YLOG-401", four, 540, 480)
  ];

  const answer = async <T>(value: () => T): Promise<T> => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (!isConnected()) throw new Error("No connection");
    return value();
  };

  return {
    name: "Sample data",
    dayTarget: 8 * 60,
    entries: () => answer(() => entries.map((item) => ({ ...item }))),
    tickets: () => answer(() => TICKETS),
    suggestions: (current, isDismissed) =>
      answer(() => {
        const logged = (key: string) =>
          current.some((item) => item.key === key && toLocalDateKey(new Date(item.started)) === today);
        const all: Suggestion[] = [
          { key: "WEB-88", title: titleOf("WEB-88"), dateKey: today, start: 765, length: 105, reason: "Moved to In progress, 2 comments" },
          { key: "OPS-77", title: titleOf("OPS-77"), dateKey: today, start: 870, length: 30, reason: "2 comments in Jira" },
          { key: "OPS-81", title: titleOf("OPS-81"), dateKey: today, start: 720, length: 45, reason: "Changed in Jira" }
        ];
        return all.filter((item) => !logged(item.key) && !isDismissed(today, item.key)).slice(0, 2);
      }),
    find: (words) => answer(() => rankTickets(words, ELSEWHERE)),
    onTicket: (key) => answer(() => entries.filter((item) => item.key === key).map((item) => ({ ...item }))),
    add: (pending) =>
      answer(() => {
        const id = String((nextId += 1));
        const { key, title, started, seconds, comment } = pending;
        entries = [...entries, { id, key, title, started, seconds, comment }];
        return id;
      }),
    update: (next) =>
      answer(() => {
        entries = entries.map((item) => (item.id === next.id ? { ...next } : item));
      }),
    remove: (_, id) =>
      answer(() => {
        entries = entries.filter((item) => item.id !== id);
      })
  };
};
