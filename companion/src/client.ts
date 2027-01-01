import type { Pending, Entry, Remote } from "./outbox";
import type { Ticket } from "./ticketSearch";

export interface Suggestion {
  key: string;
  title: string;
  dateKey: string;
  start: number;
  length: number;
  reason: string;
  note?: string;
}

/** Everything the phone asks of Jira. The demo stands in for it with the same rules. */
export interface Client extends Remote {
  name: string;
  /** Minutes to log on a working day. */
  dayTarget: number;
  /** My worklogs of last week and this one. */
  entries(): Promise<Entry[]>;
  tickets(): Promise<Ticket[]>;
  suggestions(entries: Entry[]): Promise<Suggestion[]>;
  find(words: string[], projects: string[]): Promise<Ticket[]>;
  add(entry: Pending): Promise<string>;
  update(entry: Entry): Promise<void>;
}
