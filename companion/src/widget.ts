import { effect } from "nsh";
import { isDemo, isRestored, login, store } from "./app";
import { settingsFor, type SavedLogin } from "./jira";
import type { Store } from "./store";
import { hasVault } from "./vault";

/** The widget's button. Its other link only opens the app. */
export const LOG_LINK = "yesterlog://log";

/** ext/companion-vault, where the widget reads too. */
export interface WidgetStore {
  read(): Promise<string | null | undefined>;
  /** An empty day forgets both. */
  write(day: string, login: string): Promise<void>;
}

/** Read by widget/ios/Day.swift and widget/android/…/Day.java. */
export interface WidgetDay {
  site: string;
  day: string;
  minutes: number;
  /** Minutes still on the phone, so not in what the widget reads from Jira. */
  waiting: number;
  target: number;
  workingDays: number[];
  /** When `minutes` last matched Jira, in milliseconds. */
  readAt: number;
}

export const dayForWidget = (current: Store, saved: SavedLogin): WidgetDay => {
  const day = current.todayKey();
  const blocks = current.dayBlocks(day);
  const sum = (of: typeof blocks) => of.reduce((total, { length }) => total + length, 0);
  const { jiraBaseUrl, workingDays } = settingsFor(saved);
  return {
    site: jiraBaseUrl,
    day,
    minutes: sum(blocks.filter(({ entry }) => entry)),
    waiting: sum(blocks.filter(({ pending }) => pending)),
    target: current.dayTarget,
    workingDays,
    readAt: current.knownAt()
  };
};

/** The widget reads Jira by itself, maybe later than this phone's copy. */
export const withLaterReading = (next: WidgetDay, text: string | null | undefined): WidgetDay => {
  const shown = text ? (JSON.parse(text) as WidgetDay) : undefined;
  if (!shown || shown.site !== next.site || shown.day !== next.day || shown.readAt <= next.readAt) return next;
  return { ...next, minutes: shown.minutes, readAt: shown.readAt };
};

const openWidget = async (): Promise<WidgetStore | undefined> => {
  try {
    return (await import("companion-vault")).Widget;
  } catch (error) {
    console.warn("no widget", error);
    return undefined;
  }
};

/** Tells the widget whenever today changes here, and when the login comes or goes. */
export const keepWidget = () => {
  if (!hasVault) return;
  const opened = openWidget();
  let last = Promise.resolve();
  effect(() => {
    if (!isRestored()) return;
    const saved = login();
    const next = saved && !isDemo() ? dayForWidget(store(), saved) : undefined;
    // Nothing is known before the first answer from Jira, now or in an earlier run.
    if (next && !next.readAt) return;
    last = last
      .then(async () => {
        const widget = await opened;
        if (!next || !saved) return widget?.write("", "");
        const { jiraEmail: email, jiraApiToken: token } = settingsFor(saved);
        // Only what the widget needs: the rest of the login stays with the app.
        const access = { site: next.site, email, token, accountId: saved.accountId };
        await widget?.write(JSON.stringify(withLaterReading(next, await widget.read())), JSON.stringify(access));
      })
      .catch((error) => console.warn("widget", error));
  });
};
