import { batch, computed, signal, Storage } from "nsh";
import { toLocalDateKey } from "../../src/utils/date";
import type { Client, Suggestion } from "./client";
import { changedInJira, deliver, withRecentlySent, type Entry, type Outcome, type Pending, type Sent } from "./outbox";
import { rankTickets, type Ticket } from "./ticketSearch";
import { suggestSlot, type Slot } from "./timeline";
import { at, DAY, minuteOf, shiftDay } from "./time";

export interface Block extends Slot {
  id: string;
  key: string;
  title: string;
  entry?: Entry;
  pending?: Pending;
}

export interface Done {
  title: string;
  detail: string;
  undo: () => Promise<void>;
}

interface Saved {
  entries: Entry[];
  sent?: Sent[];
  tickets: Ticket[];
  suggestions: Suggestion[];
  loadedAt?: number;
}

const CACHE = "cache";
const QUEUE = "queue";
const DISMISSED = "dismissed";
/** Same rule as the desktop window: coming back refreshes data older than this. */
export const REFRESH_MS = 2 * 60_000;

export type Store = ReturnType<typeof createStore>;

/**
 * Jira is the only shared state: the phone shows its last copy at once, reads
 * Jira again when opened, and keeps unsent entries in a queue on the device.
 */
export const createStore = (client: Client, scope: string) => {
  const cacheKey = `${scope}:${CACHE}`;
  const queueKey = `${scope}:${QUEUE}`;
  const dismissedKey = `${scope}:${DISMISSED}`;
  const loaded = signal<Entry[]>([]);
  const sent = signal<Sent[]>([]);
  const queue = signal<Pending[]>([]);
  const tickets = signal<Ticket[]>([]);
  const suggestions = signal<Suggestion[]>([]);
  /** `day:ticket` of suggestions swiped away. They stay away for that day. */
  const dismissed = signal<string[]>([]);
  const loadedAt = signal<number | undefined>(undefined);
  /** When `entries` last matched Jira: read from it, or written to it. */
  const knownAt = signal(0);
  const isLoading = signal(false);
  const problem = signal<string | undefined>(undefined);
  const needsSignIn = signal(false);
  const done = signal<Done | undefined>(undefined);
  /** Entries as they went out, by the local id an Undo still holds. */
  const delivered = new Map<string, Entry>();
  let isFlushing = false;
  let nextLocal = 0;
  let writes = 0;

  const now = () => new Date();
  const todayKey = () => toLocalDateKey(now());

  const entries = computed(() => withRecentlySent(loaded(), sent(), Date.now()));

  const blocks = computed((): Block[] =>
    [
      ...entries().map((entry): Block => ({
        id: entry.id,
        key: entry.key,
        title: entry.title,
        start: minuteOf(new Date(entry.started)),
        length: Math.round(entry.seconds / 60),
        entry
      })),
      ...queue()
        .filter((pending) => !pending.undone)
        .map((pending): Block => ({
          id: pending.localId,
          key: pending.key,
          title: pending.title,
          start: minuteOf(new Date(pending.started)),
          length: Math.round(pending.seconds / 60),
          pending
        }))
    ].sort((a, b) => a.start - b.start)
  );

  const dayOf = (block: Block) => toLocalDateKey(new Date((block.entry ?? block.pending)!.started));
  const dayBlocks = (dateKey: string) => blocks().filter((block) => dayOf(block) === dateKey);
  /** Unlike `waiting`, counts entries taken back that Jira may still hold. */
  const hasUnsent = computed(() => queue().some((pending) => !pending.problem));
  const waiting = computed(() => queue().filter((pending) => !pending.undone));

  const isDismissed = (dateKey: string, key: string) => dismissed().includes(`${dateKey}:${key}`);

  /** Suggestions still worth showing: not dismissed, and nothing logged or queued on that ticket that day. */
  const open = computed(() =>
    suggestions().filter(
      (item) => !isDismissed(item.dateKey, item.key) && !dayBlocks(item.dateKey).some((block) => block.key === item.key)
    )
  );

  /** My tickets, topped up with whatever I logged time on, latest first. */
  const index = computed((): Ticket[] => {
    const byKey = new Map(tickets().map((ticket) => [ticket.key, ticket]));
    for (const { key, title, entry, pending } of blocks()) {
      const { started } = (entry ?? pending)!;
      const known = byKey.get(key);
      const lastLogged = known?.lastLogged && known.lastLogged > started ? known.lastLogged : started;
      byKey.set(key, { ...(known ?? { key, title }), mine: true, lastLogged });
    }
    return [...byKey.values()];
  });
  const recent = computed(() =>
    index()
      .filter((ticket) => ticket.lastLogged)
      .sort((a, b) => b.lastLogged!.localeCompare(a.lastLogged!))
      .slice(0, 6)
  );
  const projects = computed(() => [...new Set(index().map((ticket) => ticket.key.split("-")[0]))].slice(0, 10));

  const saveCache = () => {
    const saved: Saved = { entries: loaded(), sent: sent(), tickets: tickets(), suggestions: suggestions(), loadedAt: loadedAt() };
    return Storage.setItem(cacheKey, JSON.stringify(saved)).catch((error) => console.warn("cache", error));
  };
  const setQueue = (next: Pending[]) => {
    queue.set(next);
    return Storage.setItem(queueKey, JSON.stringify(next));
  };

  const restore = async () => {
    const [cache, queued, away] = await Promise.all([cacheKey, queueKey, dismissedKey].map((key) => Storage.getItem(key)));
    batch(() => {
      if (cache) {
        const saved = JSON.parse(cache) as Saved;
        loaded.set(saved.entries);
        sent.set(saved.sent ?? []);
        tickets.set(saved.tickets);
        suggestions.set(saved.suggestions);
        loadedAt.set(saved.loadedAt);
        knownAt.set(saved.loadedAt ?? 0);
      }
      if (queued) queue.set(JSON.parse(queued) as Pending[]);
      if (away) dismissed.set(JSON.parse(away) as string[]);
    });
  };
  /** Nothing may read or write the queue before the stored one is back. */
  const ready = restore();

  const settle = (pending: Pending, outcome: Outcome) => {
    const without = queue().filter((item) => item.localId !== pending.localId);
    // Taken back in the moment between the last check and here: the next round removes it from Jira.
    if (outcome.kind === "sent" && queue().find((item) => item.localId === pending.localId)?.undone) return Promise.resolve();
    if (outcome.kind === "sent") {
      const { key, title, started, seconds, comment } = pending;
      const entry = { id: outcome.id, key, title, started, seconds, comment };
      delivered.set(pending.localId, entry);
      return batch(() => {
        loaded.update((all) => [...all, entry]);
        sent.update((all) => [...all, { ...entry, sentAt: Date.now() }]);
        knownAt.set(Date.now());
        // Before it leaves the queue, or a closed app would forget it until Jira is read again.
        void saveCache();
        return setQueue(without);
      });
    }
    if (outcome.kind === "gone") return setQueue(without);
    if (outcome.kind === "signIn") needsSignIn.set(true);
    if (outcome.kind === "refused") {
      return setQueue(
        queue().map((item) => (item.localId === pending.localId ? { ...item, problem: outcome.problem } : item))
      );
    }
    return Promise.resolve();
  };

  const flush = async () => {
    await ready;
    if (isFlushing) return;
    isFlushing = true;
    try {
      for (;;) {
        const tried = new Set<string>();
        for (const { localId } of queue()) {
          const pending = queue().find((item) => item.localId === localId);
          if (!pending || pending.problem) continue;
          tried.add(localId);
          const outcome = await deliver(
            pending,
            client,
            (next) => setQueue(queue().map((item) => (item.localId === localId ? { ...next, undone: item.undone } : item))),
            () => Boolean(queue().find((item) => item.localId === localId)?.undone)
          );
          await settle(pending, outcome);
          // Without a connection the rest would only fail the same way.
          if (outcome.kind === "waiting" || outcome.kind === "signIn") return;
        }
        if (queue().every((item) => item.problem || tried.has(item.localId))) return;
      }
    } finally {
      isFlushing = false;
    }
  };

  const refresh = async () => {
    if (isLoading()) return;
    isLoading.set(true);
    try {
      await flush();
      let seen = writes;
      let fresh = await client.entries();
      // A write that finished while Jira was being read is missing from that answer.
      while (seen !== writes) {
        seen = writes;
        fresh = await client.entries();
      }
      // Shown at once: suggestions may have to wait for Bitbucket as well.
      batch(() => {
        loaded.set(fresh);
        loadedAt.set(Date.now());
        knownAt.set(Date.now());
        problem.set(undefined);
        needsSignIn.set(false);
      });
      void saveCache();
      const [freshTickets, freshSuggestions] = await Promise.all([
        client.tickets().catch(() => tickets()),
        client.suggestions(fresh, isDismissed).catch(() => suggestions())
      ]);
      batch(() => {
        tickets.set(freshTickets);
        suggestions.set(freshSuggestions);
      });
      await saveCache();
    } catch (error) {
      if ((error as { status?: number }).status === 401) needsSignIn.set(true);
      // Without an answer from Jira the system only has technical words for it.
      problem.set((error as { status?: number }).status ? (error as Error).message : "Check your connection and try again.");
    } finally {
      isLoading.set(false);
    }
  };

  const setDismissed = (next: string[]) => {
    dismissed.set(next);
    Storage.setItem(dismissedKey, JSON.stringify(next)).catch((error) => console.warn("dismissed", error));
  };

  /** At once, so the list and the notice change in one step. Returns the way back. */
  const dismiss = (item: Suggestion) => {
    const id = `${item.dateKey}:${item.key}`;
    // Only this week's days are ever suggested, so older ones can go.
    const oldest = shiftDay(todayKey(), -7);
    setDismissed([...dismissed().filter((other) => other !== id && other >= oldest), id]);
    return () => {
      // A refresh in between has left it out.
      if (!suggestions().some(({ key, dateKey }) => key === item.key && dateKey === item.dateKey)) {
        suggestions.update((all) => [...all, item].sort((a, b) => a.start - b.start));
      }
      setDismissed(dismissed().filter((other) => other !== id));
    };
  };

  const undo = async (localId: string) => {
    const pending = queue().find((item) => item.localId === localId);
    if (pending) {
      // Never sent: it just goes. Maybe sent: the queue looks it up and takes it back.
      if (!pending.sentAt && !isFlushing) return void (await setQueue(queue().filter((item) => item !== pending)));
      await setQueue(queue().map((item) => (item === pending ? { ...item, undone: true, problem: undefined } : item)));
      return flush();
    }
    const entry = delivered.get(localId);
    if (entry) await remove(entry);
  };

  const add = async (ticket: { key: string; title: string }, dateKey: string, slot: Slot, comment?: string) => {
    const pending: Pending = {
      localId: `local-${Date.now()}-${(nextLocal += 1)}`,
      key: ticket.key,
      title: ticket.title,
      started: at(dateKey, slot.start).toISOString(),
      seconds: slot.length * 60,
      comment: comment?.trim() || undefined,
      queuedAt: now().toISOString()
    };
    await ready;
    await setQueue([...queue(), pending]);
    void flush();
    return () => undo(pending.localId);
  };

  const forget = (id: string) => {
    batch(() => {
      loaded.update((all) => all.filter((item) => item.id !== id));
      sent.update((all) => all.filter((item) => item.id !== id));
      knownAt.set(Date.now());
    });
    return saveCache();
  };
  const replace = (next: Entry) => {
    batch(() => {
      loaded.update((all) => all.map((item) => (item.id === next.id ? next : item)));
      sent.update((all) => all.map((item) => (item.id === next.id ? { ...item, ...next } : item)));
      knownAt.set(Date.now());
    });
    return saveCache();
  };

  /** Jira's current version when it is no longer the one this phone shows. */
  const theirsIfChanged = async (entry: Entry) => {
    const theirs = (await client.onTicket(entry.key, entry.started)).find((item) => item.id === entry.id);
    return changedInJira(entry, theirs) ? { theirs: theirs && { ...theirs, title: entry.title } } : undefined;
  };

  /** Edits go straight to Jira: unlike a new entry, a late edit could overwrite someone's newer one. */
  const edit = async (entry: Entry, next: Entry, force = false) => {
    const conflict = force ? undefined : await theirsIfChanged(entry);
    if (conflict) return conflict;
    await client.update(next);
    writes += 1;
    await replace(next);
    return undefined;
  };

  const remove = async (entry: Entry) => {
    try {
      await client.remove(entry.key, entry.id);
    } catch (error) {
      // Already deleted elsewhere: the result is the one asked for.
      if ((error as { status?: number }).status !== 404) throw error;
    }
    writes += 1;
    await forget(entry.id);
  };

  const slotFor = (dateKey: string, length: number): Slot =>
    suggestSlot(length, dayBlocks(dateKey), dateKey === todayKey() ? Math.max(minuteOf(now()), length) : DAY);

  return {
    clientName: client.name,
    bitbucket: client.bitbucket,
    dayTarget: client.dayTarget,
    dayBlocks,
    waiting,
    hasUnsent,
    open,
    dismiss,
    recent,
    index,
    isLoading,
    loadedAt,
    knownAt,
    ready,
    problem,
    needsSignIn,
    done,
    todayKey,
    slotFor,
    refresh,
    refreshIfStale: async () => {
      await ready;
      await (Date.now() - (loadedAt() ?? 0) >= REFRESH_MS ? refresh() : flush());
    },
    flush,
    add,
    undo,
    edit,
    remove,
    replace,
    forget,
    findLocal: (words: string[]) => rankTickets(words, index()),
    findRemote: (words: string[]) => client.find(words, projects())
  };
};
