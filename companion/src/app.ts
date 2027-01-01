import { batch, LayoutAnimation, platform, signal } from "nsh";
import { createNavStack } from "nsh/base";
import type { Suggestion } from "./client";
import { createDemo } from "./demo";
import { createJira, verifyLogin, type Login, type SavedLogin } from "./jira";
import type { PairingCode } from "../../shared/phonePairing";
import { createStore, type Block, type Store } from "./store";
import type { Slot } from "./timeline";
import { dayName, duration, span } from "./time";
import { hasVault, openVault } from "./vault";

export type Route = { name: "today" } | { name: "search"; forDraft: boolean } | { name: "log" } | { name: "settings" } | { name: "scan" } | { name: "key" };

export interface Draft {
  ticket: { key: string; title: string };
  dateKey: string;
  slot: Slot;
  note: string;
  /** Set while an entry already in Jira is being changed. */
  editing?: Block;
}

export const nav = createNavStack<Route>([{ name: "today" }]);
export const draft = signal<Draft | undefined>(undefined);

/** Cuts the sample connection, to try what happens in a tunnel. */
export const demoOnline = signal(true);
const demoStore = createStore(createDemo(demoOnline), "demo");
export const store = signal<Store>(demoStore);
export const isDemo = () => store() === demoStore;
export const selectedDay = signal(demoStore.todayKey());

/** False while a stored login is read, so the sample data does not flash by. */
export const isRestored = signal(!hasVault);
/** Whether the login survives a restart of the app. */
export const isLoginKept = signal(false);
/** Whose Jira is open, for the widget. */
export const login = signal<SavedLogin | undefined>(undefined);
/** The code scanned last; its computer is asked for the key next. */
export const scanned = signal<PairingCode | undefined>(undefined);

const openJira = async (saved: SavedLogin) => {
  const client = createJira(saved);
  const next = createStore(client, client.name);
  batch(() => {
    store.set(next);
    login.set(saved);
    selectedDay.set(next.todayKey());
  });
  await next.refresh();
};

/** Checks the login with Jira, keeps it on this phone and opens it. */
export const signIn = async (entered: Login) => {
  const saved = await verifyLogin(entered);
  const vault = await openVault();
  isLoginKept.set(
    await (vault?.write(saved) ?? Promise.resolve(false)).catch((error) => {
      console.warn("login not kept", error);
      return false;
    })
  );
  nav.popToRoot();
  void openJira(saved);
};

/** From the scanner, or from the phone's own camera app through the code's link. */
export const useCode = (code: PairingCode) => {
  scanned.set(code);
  const others = nav.routes().filter(({ name }) => name !== "scan" && name !== "key");
  nav.setRoutes([...others, { name: "key" }]);
};

export const restoreLogin = async () => {
  const vault = await openVault();
  const saved = await vault?.read().catch((error) => console.warn("login not read", error));
  if (saved) {
    isLoginKept.set(true);
    void openJira(saved);
  }
  isRestored.set(true);
};

export const leaveJira = async () => {
  batch(() => {
    store.set(demoStore);
    login.set(undefined);
  });
  isLoginKept.set(false);
  await (await openVault())?.clear();
};

/** Opens a new entry for the selected day, on the ticket most likely meant. */
export const startLog = () => {
  const current = store();
  const suggested = current.open().find((item) => item.dateKey === selectedDay());
  const ticket = suggested ?? current.recent()[0] ?? current.index()[0];
  if (!ticket) return nav.push({ name: "search", forDraft: false });
  draft.set({
    ticket: { key: ticket.key, title: ticket.title },
    dateKey: selectedDay(),
    slot: suggested ? { start: suggested.start, length: suggested.length } : current.slotFor(selectedDay(), 60),
    note: suggested?.note ?? ""
  });
  nav.push({ name: "log" });
};

/** From the widget: today, whatever day and page were open before. An entry being written stays. */
export const logToday = async () => {
  if (nav.routes().some(({ name }) => name === "log")) return;
  await store().ready;
  nav.popToRoot();
  selectedDay.set(store().todayKey());
  startLog();
};

export const logNow = async (ticket: { key: string; title: string }, dateKey: string, slot: Slot, note?: string) => {
  const current = store();
  const undo = await current.add(ticket, dateKey, slot, note);
  current.done.set({
    title: `Logged ${duration(slot.length)} to ${ticket.key}`,
    detail: `${dayName(dateKey, current.todayKey())}, ${span(slot.start, slot.length)}`,
    undo: async () => {
      current.done.set(undefined);
      await undo();
    }
  });
};

export const dismiss = (item: Suggestion) => {
  const current = store();
  LayoutAnimation.easeInEaseOut();
  batch(() => {
    const restore = current.dismiss(item);
    current.done.set({
      title: `Dismissed ${item.key}`,
      detail: item.dateKey === current.todayKey() ? "Not suggested again today." : "Not suggested again for this day.",
      undo: async () => {
        batch(() => {
          current.done.set(undefined);
          restore();
        });
      }
    });
  });
};
