import type { JiraTicket, TicketsResult } from "../../shared/types";

/** Accent palette shared with the week grid — stable per ticket key.
 *  Values are the theme-aware --ticket-N tokens from styles/base.css. */
export interface DockColor {
  seg: string;
  text: string;
}

export const DOCK_PALETTE: readonly DockColor[] = [
  { seg: "var(--ticket-1)", text: "var(--ticket-1-text)" },
  { seg: "var(--ticket-2)", text: "var(--ticket-2-text)" },
  { seg: "var(--ticket-3)", text: "var(--ticket-3-text)" },
  { seg: "var(--ticket-4)", text: "var(--ticket-4-text)" },
  { seg: "var(--ticket-5)", text: "var(--ticket-5-text)" },
  { seg: "var(--ticket-6)", text: "var(--ticket-6-text)" }
];

/** Assigns a stable color to each ticket key in list order. */
export const buildDockColorMap = (tickets: JiraTicket[]) => {
  const map = new Map<string, DockColor>();
  let index = 0;
  for (const ticket of tickets) {
    if (!map.has(ticket.key)) {
      map.set(ticket.key, DOCK_PALETTE[index % DOCK_PALETTE.length]);
      index += 1;
    }
  }
  return map;
};

export type DockStatusTone = "progress" | "review" | "done" | "new";

const REVIEW_PATTERN = /review|qa|verif|test/i;

/** Derives a compact status pill (tone + label) from real Jira status fields. */
export const getDockStatus = (ticket: JiraTicket): { tone: DockStatusTone; label: string } => {
  const label = ticket.statusName?.trim() || "Unknown";

  if (ticket.statusCategory === "done") {
    return { tone: "done", label };
  }
  if (REVIEW_PATTERN.test(ticket.statusName ?? "")) {
    return { tone: "review", label };
  }
  if (ticket.statusCategory === "new") {
    return { tone: "new", label };
  }
  return { tone: "progress", label };
};

/** A Done ticket where Jira confirmed the current user has no worklog at all. */
export const isUnloggedDone = (ticket: JiraTicket) =>
  ticket.statusCategory === "done" && ticket.activity?.hasMyWorklog === false;

interface RankedDockTicket {
  ticket: JiraTicket;
  tier: number;
  favorite: boolean;
  loggedRecently: boolean;
  updatedTime: number;
}

/**
 * Orders the active-work dock by what the user most likely needs to log next:
 * 0 in progress, 1 in review, 2 recently done with no time of mine, 3 other
 * recent work, 4 To Do I touched, 5 the rest of the backlog. Tickets I am not
 * assigned to and only touched (comment/transition, no worklog) never rank as
 * in-progress work, so colleagues' issues stay out of the front of the rail.
 */
export const rankDockTickets = (
  result: TicketsResult | undefined,
  favoriteKeys: readonly string[] = []
): { tickets: JiraTicket[]; activeCount: number } => {
  if (!result) {
    return { tickets: [] as JiraTicket[], activeCount: 0 };
  }
  const favorites = new Set(favoriteKeys);
  const assignedKeys = new Set([...result.inProgress, ...result.recentlyClosed].map((ticket) => ticket.key));
  const byKey = new Map<string, JiraTicket>();
  for (const ticket of [...result.inProgress, ...result.recentlyClosed, ...(result.touched ?? [])]) {
    if (!byKey.has(ticket.key)) {
      byKey.set(ticket.key, ticket);
    }
  }

  const ranked: RankedDockTicket[] = [...byKey.values()].map((ticket) => {
    const tone = getDockStatus(ticket).tone;
    const assigned = assignedKeys.has(ticket.key);
    const loggedRecently = Boolean(ticket.activity?.loggedRecently);
    const favorite = favorites.has(ticket.key);
    const onlyTouched = !assigned && !loggedRecently && !favorite;
    let tier: number;
    if (tone === "progress") {
      tier = onlyTouched ? 3 : 0;
    } else if (tone === "review") {
      tier = 1;
    } else if (tone === "done") {
      tier = isUnloggedDone(ticket) && !onlyTouched ? 2 : 3;
    } else {
      tier = !onlyTouched && (favorite || loggedRecently || ticket.activity?.updatedByMe) ? 4 : 5;
    }
    const updatedTime = ticket.updatedAt ? Date.parse(ticket.updatedAt) : Number.NaN;
    return { ticket, tier, favorite, loggedRecently, updatedTime: Number.isNaN(updatedTime) ? 0 : updatedTime };
  });

  ranked.sort(
    (a, b) =>
      a.tier - b.tier ||
      Number(b.favorite) - Number(a.favorite) ||
      Number(b.loggedRecently) - Number(a.loggedRecently) ||
      b.updatedTime - a.updatedTime
  );
  return {
    tickets: ranked.map((entry) => entry.ticket),
    /** Header count: work in flight (tiers 0–1), not backlog, done or others' issues. */
    activeCount: ranked.filter((entry) => entry.tier <= 1).length
  };
};

const RELATIVE_DIVISIONS: { amount: number; unit: Intl.RelativeTimeFormatUnit }[] = [
  { amount: 60, unit: "second" },
  { amount: 60, unit: "minute" },
  { amount: 24, unit: "hour" },
  { amount: 7, unit: "day" },
  { amount: 4.34524, unit: "week" },
  { amount: 12, unit: "month" },
  { amount: Number.POSITIVE_INFINITY, unit: "year" }
];

/**
 * Short, human relative time like "12m ago" / "3d ago" used for the card's
 * created-time meta. Returns undefined when the timestamp is missing/invalid.
 */
export const formatRelativeTime = (isoTimestamp?: string, now: Date = new Date()): string | undefined => {
  if (!isoTimestamp) {
    return undefined;
  }
  const time = Date.parse(isoTimestamp);
  if (!Number.isFinite(time)) {
    return undefined;
  }

  let duration = (time - now.getTime()) / 1000;
  if (Math.abs(duration) < 45) {
    return "just now";
  }

  for (const division of RELATIVE_DIVISIONS) {
    if (Math.abs(duration) < division.amount) {
      const value = Math.round(duration);
      const unit = division.unit[0]; // s, m, h, d, w, m(onth), y
      const label = division.unit === "month" ? "mo" : unit;
      const magnitude = Math.abs(value);
      return value < 0 ? `${magnitude}${label} ago` : `in ${magnitude}${label}`;
    }
    duration /= division.amount;
  }

  return undefined;
};
