import { batch, signal } from "nsh";
import { createNavStack } from "nsh/base";
import type { Client } from "./client";
import { createDemo } from "./demo";
import { createStore, type Block, type Store } from "./store";
import type { Slot } from "./timeline";
import { dayName, duration, span } from "./time";

export type Route = { name: "today" } | { name: "search"; forDraft: boolean } | { name: "log" } | { name: "settings" };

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

export const openStore = async (client: Client) => {
  const next = createStore(client, client.name);
  batch(() => {
    store.set(next);
    selectedDay.set(next.todayKey());
  });
  await next.refresh();
};
export const leaveJira = () => {
  store.set(demoStore);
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
