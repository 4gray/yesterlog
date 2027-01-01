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
  /** Handed over by the computer together with the Jira login. */
  bitbucket?: { workspace: string; problem: () => string };
  /** My worklogs of last week and this one. */
  entries(): Promise<Entry[]>;
  tickets(): Promise<Ticket[]>;
  /** Dismissed tickets leave their time to other suggestions. */
  suggestions(entries: Entry[], isDismissed: (dateKey: string, key: string) => boolean): Promise<Suggestion[]>;
  find(words: string[], projects: string[]): Promise<Ticket[]>;
  add(entry: Pending): Promise<string>;
  update(entry: Entry): Promise<void>;
}
