import { describe, expect, test } from "nsh/test";
import { deliver, withRecentlySent, type Entry, type Pending, type Remote } from "./outbox";
import { parseQuery, rankTickets, ticketJql, type Ticket } from "./ticketSearch";
import { dragSlot, overlapping, suggestSlot } from "./timeline";
import { createVault } from "./vault";

const ticket = (key: string, title: string, mine = true, lastLogged?: string): Ticket => ({ key, title, mine, lastLogged });
const tickets = [
  ticket("WEB-88", "Tighten dashboard spacing for release screenshots"),
  ticket("YLOG-204", "Rework weekly progress model"),
  ticket("OPS-77", "Investigate stale Jira worklog sync window"),
  ticket("WEB-17", "Dashboard widgets load twice", false)
];
const find = (text: string) => rankTickets(parseQuery(text).words, tickets).map(({ key }) => key);

describe("search", () => {
  test("reads a duration and a day out of the words", () => {
    expect(parseQuery("45m 204")).toEqual({ words: ["204"], minutes: 45, yesterday: false });
    expect(parseQuery("1h 30m dashboard")).toEqual({ words: ["dashboard"], minutes: 90, yesterday: false });
    expect(parseQuery("1.5h web yesterday")).toEqual({ words: ["web"], minutes: 90, yesterday: true });
    expect(parseQuery("2ч sync вчера")).toEqual({ words: ["sync"], minutes: 120, yesterday: true });
    expect(parseQuery("45м 204").minutes).toBe(45);
  });
  test("finds by number, start of a word and with one typo", () => {
    expect(find("88")).toEqual(["WEB-88"]);
    expect(find("web-88")).toEqual(["WEB-88"]);
    expect(find("dash")).toEqual(["WEB-88", "WEB-17"]);
    expect(find("dahsboard")).toEqual(["WEB-88", "WEB-17"]);
    expect(find("nothing")).toEqual([]);
  });
  test("asks Jira for beginnings of words and keeps user text out of the query syntax", () => {
    expect(ticketJql(["dash"], [])).toBe('(summary ~ "dash*") ORDER BY updated DESC');
    expect(ticketJql(["web", "88"], [])).toContain('issuekey = "WEB-88"');
    expect(ticketJql(["88"], ["WEB", "OPS"])).toContain('issuekey in ("WEB-88", "OPS-88")');
    expect(ticketJql(['da"sh)'], [])).toBe('(summary ~ "dash*") ORDER BY updated DESC');
    expect(ticketJql(['"'], [])).toBe(undefined);
  });
});

describe("dragging", () => {
  const slot = { start: 600, length: 60 };
  test("the body moves the slot in quarter hours", () => {
    expect(dragSlot(slot, "body", 37)).toEqual({ start: 630, length: 60 });
    expect(dragSlot(slot, "body", -9999)).toEqual({ start: 0, length: 60 });
    expect(dragSlot(slot, "body", 9999)).toEqual({ start: 1380, length: 60 });
  });
  test("an edge changes the length and never turns it inside out", () => {
    expect(dragSlot(slot, "top", -30)).toEqual({ start: 570, length: 90 });
    expect(dragSlot(slot, "bottom", 45)).toEqual({ start: 600, length: 105 });
    expect(dragSlot(slot, "top", 500)).toEqual({ start: 645, length: 15 });
    expect(dragSlot(slot, "bottom", -500)).toEqual({ start: 600, length: 15 });
  });
  test("touching entries do not overlap", () => {
    expect(overlapping(slot, [{ start: 660, length: 30 }])).toBe(undefined);
    expect(overlapping(slot, [{ start: 645, length: 30 }])).toEqual({ start: 645, length: 30 });
  });
  test("time added blind goes after the last entry, not into the future", () => {
    expect(suggestSlot(45, [{ start: 540, length: 140 }])).toEqual({ start: 690, length: 45 });
    expect(suggestSlot(45, [])).toEqual({ start: 540, length: 45 });
    expect(suggestSlot(60, [{ start: 540, length: 140 }], 700)).toEqual({ start: 480, length: 60 });
  });
});

const pending: Pending = {
  localId: "local-1", key: "WEB-88", title: "Dashboard", started: "2026-12-30T10:00:00.000Z", seconds: 2700, queuedAt: "2026-12-30T17:00:00.000Z"
};
const offline = () => Promise.reject(new Error("offline"));

/** A Jira that can lose the answer to a write it accepted. */
const fakeJira = (existing: Entry[] = []) => {
  const entries = [...existing];
  let loseAnswer = false;
  const remote: Remote = {
    async add({ key, title, started, seconds }) {
      const id = `jira-${entries.length + 1}`;
      entries.push({ id, key, title, started, seconds });
      if (loseAnswer) throw new Error("timed out");
      return id;
    },
    onTicket: async (key) => entries.filter((entry) => entry.key === key),
    async remove(_, id) {
      entries.splice(entries.findIndex((entry) => entry.id === id), 1);
    }
  };
  return { entries, remote, loseAnswer: (value: boolean) => (loseAnswer = value) };
};

describe("sending", () => {
  test("a lost answer does not log the time twice", async () => {
    const jira = fakeJira();
    let stored = pending;
    const save = async (next: Pending) => void (stored = next);
    jira.loseAnswer(true);
    expect(await deliver(stored, jira.remote, save, () => false)).toEqual({ kind: "waiting" });
    jira.loseAnswer(false);
    expect(await deliver(stored, jira.remote, save, () => false)).toEqual({ kind: "sent", id: "jira-1" });
    expect(jira.entries.length).toBe(1);
  });
  test("an equal entry that was there before is not mistaken for this one", async () => {
    const jira = fakeJira([{ ...pending, id: "old" }]);
    let stored = pending;
    const save = async (next: Pending) => void (stored = next);
    const failing = { ...jira.remote, add: offline };
    await deliver(stored, failing, save, () => false);
    expect(await deliver(stored, jira.remote, save, () => false)).toEqual({ kind: "sent", id: "jira-2" });
    expect(jira.entries.length).toBe(2);
  });
  test("undo takes back an entry whose answer got lost", async () => {
    const jira = fakeJira();
    let stored = pending;
    const save = async (next: Pending) => void (stored = next);
    jira.loseAnswer(true);
    await deliver(stored, jira.remote, save, () => false);
    jira.loseAnswer(false);
    expect(await deliver(stored, jira.remote, save, () => true)).toEqual({ kind: "gone" });
    expect(jira.entries.length).toBe(0);
  });
  test("tells a refusal from a bad connection", async () => {
    const answers = (status: number) => ({ ...fakeJira().remote, add: () => Promise.reject(Object.assign(new Error("no"), { status })) });
    const kind = async (status: number) => (await deliver(pending, answers(status), async () => {}, () => false)).kind;
    expect(await kind(400)).toBe("refused");
    expect(await kind(401)).toBe("signIn");
    expect(await kind(503)).toBe("waiting");
  });
  test("a fresh entry stays visible while Jira's search does not list it", () => {
    const entry: Entry = { id: "1", key: "WEB-88", title: "", started: pending.started, seconds: 60 };
    const now = 1_000_000;
    expect(withRecentlySent([], [{ ...entry, sentAt: now - 1000 }], now).length).toBe(1);
    expect(withRecentlySent([entry], [{ ...entry, sentAt: now - 1000 }], now).length).toBe(1);
    expect(withRecentlySent([], [{ ...entry, sentAt: now - 600_000 }], now).length).toBe(0);
  });
});

describe("the stored login", () => {
  const login = { site: "https://example.atlassian.net", email: "me@example.com", token: "secret-token", accountId: "me" };
  const device = () => {
    const marks = new Map<string, string>();
    let secret: string | undefined;
    const keychain = {
      read: async () => secret,
      write: async (text: string) => void (secret = text),
      clear: async () => void (secret = undefined)
    };
    const storage = {
      getItem: async (key: string) => marks.get(key) ?? null,
      setItem: async (key: string, value: string) => void marks.set(key, value),
      removeItem: async (key: string) => void marks.delete(key)
    };
    return { marks, secret: () => secret, vault: createVault(keychain, storage) };
  };

  test("comes back after a restart, and the token stays out of plain storage", async () => {
    const { marks, vault } = device();
    await vault.write(login);
    expect(await vault.read()).toEqual(login);
    expect([...marks.values()].join().includes("secret-token")).toBe(false);
    await vault.clear();
    expect(await vault.read()).toBe(undefined);
  });

  test("is not picked up by a fresh install", async () => {
    const { marks, secret, vault } = device();
    await vault.write(login);
    marks.clear();
    expect(await vault.read()).toBe(undefined);
    expect(secret()).toBe(undefined);
  });
});
