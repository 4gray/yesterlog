import { batch, LayoutAnimation, platform, signal } from "nsh";
import { createNavStack } from "nsh/base";
import type { Client, Suggestion } from "./client";
import { createDemo } from "./demo";
import { createJira, verifyLogin, type Login } from "./jira";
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
/** The code scanned last; its computer is asked for the key next. */
export const scanned = signal<PairingCode | undefined>(undefined);

const openStore = async (client: Client) => {
  const next = createStore(client, client.name);
  batch(() => {
    store.set(next);
    selectedDay.set(next.todayKey());
  });
  await next.refresh();
};

/** Checks the login with Jira, keeps it on this phone and opens it. */
export const signIn = async (login: Login) => {
  const saved = await verifyLogin(login);
  const vault = await openVault();
  isLoginKept.set(
    await (vault?.write(saved) ?? Promise.resolve(false)).catch((error) => {
      console.warn("login not kept", error);
      return false;
    })
  );
  nav.popToRoot();
  void openStore(createJira(saved));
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
    void openStore(createJira(saved));
  }
  isRestored.set(true);
};

export const leaveJira = async () => {
  store.set(demoStore);
  isLoginKept.set(false);
  await (await openVault())?.clear();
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
