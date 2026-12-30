export interface Entry {
  id: string;
  key: string;
  title: string;
  /** ISO time. */
  started: string;
  seconds: number;
  comment?: string;
  updated?: string;
}

export interface Pending {
  localId: string;
  key: string;
  title: string;
  started: string;
  seconds: number;
  comment?: string;
  queuedAt: string;
  /** Set before a send starts, so a send cut off by a tunnel or a closed app is known as "maybe arrived". */
  sentAt?: string;
  /** Worklogs that looked the same before the first send; one of them is not this entry. */
  twins?: string[];
  /** Jira refused it: it stays here until the person changes or drops it. */
  problem?: string;
  /** Taken back while the send was under way. */
  undone?: boolean;
}

export interface Remote {
  add(entry: Pending): Promise<string>;
  /** My worklogs on one ticket on one day, straight from the ticket: Jira's search index lags behind a write. */
  onTicket(key: string, started: string): Promise<Entry[]>;
  remove(key: string, id: string): Promise<void>;
}

export type Outcome =
  | { kind: "sent"; id: string }
  | { kind: "gone" }
  | { kind: "waiting" }
  | { kind: "signIn" }
  | { kind: "refused"; problem: string };

const sameMinute = (a: string, b: string) =>
  Math.floor(new Date(a).getTime() / 60_000) === Math.floor(new Date(b).getTime() / 60_000);

export const looksLike = (pending: Pending, entry: Entry) =>
  entry.key === pending.key && entry.seconds === pending.seconds && sameMinute(entry.started, pending.started);

const statusOf = (error: unknown) => (error as { status?: number } | undefined)?.status;

const outcomeOf = (error: unknown): Outcome => {
  const status = statusOf(error);
  if (status === 401) return { kind: "signIn" };
  // No status: no connection or no answer. 408, 429 and 5xx pass by themselves.
  if (!status || status === 408 || status === 429 || status >= 500) return { kind: "waiting" };
  return { kind: "refused", problem: error instanceof Error ? error.message : String(error) };
};

/**
 * Sends one queued entry. `save` stores the entry before anything leaves the
 * phone; an entry that was already sent once is looked up in Jira first, so a
 * lost answer never becomes a second worklog.
 */
export const deliver = async (
  pending: Pending,
  remote: Remote,
  save: (next: Pending) => Promise<void>,
  isUndone: () => boolean
): Promise<Outcome> => {
  try {
    const alike = (await remote.onTicket(pending.key, pending.started)).filter((entry) => looksLike(pending, entry));
    let id: string | undefined;
    if (pending.sentAt) {
      id = alike.find((entry) => !pending.twins?.includes(entry.id))?.id;
    }
    if (!id) {
      if (isUndone()) return { kind: "gone" };
      await save({ ...pending, sentAt: new Date().toISOString(), twins: alike.map((entry) => entry.id) });
      id = await remote.add(pending);
    }
    if (isUndone()) {
      await remote.remove(pending.key, id);
      return { kind: "gone" };
    }
    return { kind: "sent", id };
  } catch (error) {
    return outcomeOf(error);
  }
};

const KEEP_SENT_MS = 5 * 60_000;

export interface Sent extends Entry {
  sentAt: number;
}

/** What Jira returned plus what was just written and its search does not list yet. */
export const withRecentlySent = (loaded: Entry[], sent: Sent[], now: number) => {
  const known = new Set(loaded.map((entry) => entry.id));
  return [...loaded, ...sent.filter((entry) => !known.has(entry.id) && now - entry.sentAt < KEEP_SENT_MS)];
};

export const changedInJira = (mine: Entry, theirs: Entry | undefined) =>
  !theirs ||
  theirs.seconds !== mine.seconds ||
  !sameMinute(theirs.started, mine.started) ||
  (theirs.comment ?? "").trim() !== (mine.comment ?? "").trim();
