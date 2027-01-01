import {
  addWorklog,
  deleteWorklog,
  fetchAssignedTickets,
  syncJiraActivity,
  syncJiraWorklogs,
  testJiraConnection,
  updateWorklog
} from "../../electron/jira";
import { adfToPlainText } from "../../shared/adf";
import type { PhoneLogin } from "../../shared/phonePairing";
import type { AppSettings, JiraTicket, JiraWorklog, SyncRequest } from "../../shared/types";
import { buildCommittedItems } from "../../src/domain/dayCalendar";
import { buildDaySuggestions } from "../../src/domain/daySuggestions";
import { buildDaySignals } from "../../src/domain/todaySignals";
import { DEFAULT_SETTINGS } from "../../src/domain/week";
import { addDays, fromLocalDateKey, startOfWeekMonday, toLocalDateKey } from "../../src/utils/date";
import { createBitbucket, isComplete } from "./bitbucket";
import type { Client, Suggestion } from "./client";
import type { Entry } from "./outbox";
import { ticketJql, type Ticket } from "./ticketSearch";
import { minuteOf, previousDays } from "./time";

/** Typed by hand, a login has no week settings and gets the defaults. */
export type Login = Pick<PhoneLogin, "site" | "email" | "token"> & Partial<PhoneLogin>;

/** What the phone keeps: with the account known, it opens without asking Jira first. */
export interface SavedLogin extends Login {
  accountId: string;
}

interface RawWorklog {
  id: string;
  author?: { accountId?: string };
  started: string;
  timeSpentSeconds: number;
  comment?: Parameters<typeof adfToPlainText>[0];
  updated?: string;
}

const fail = (message: string, status?: number) => Object.assign(new Error(message), { status });

export const siteUrl = (site: string) => {
  const trimmed = site.trim().replace(/\/+$/, "").replace(/^https?:\/\//, "");
  return `https://${trimmed.includes(".") ? trimmed : `${trimmed}.atlassian.net`}`;
};

const toEntry = (worklog: JiraWorklog): Entry => ({
  id: worklog.id,
  key: worklog.issueKey,
  title: worklog.issueSummary,
  started: worklog.started,
  seconds: worklog.timeSpentSeconds,
  comment: worklog.comment,
  updated: worklog.updated
});

const toTicket = (ticket: JiraTicket): Ticket => ({
  key: ticket.key,
  title: ticket.summary,
  status: ticket.statusName,
  mine: true
});

const weekRequest = (settings: AppSettings, weekStart: Date): SyncRequest => ({
  settings,
  weekKey: toLocalDateKey(weekStart),
  weekStartISO: weekStart.toISOString(),
  weekEndExclusiveISO: addDays(weekStart, 7).toISOString()
});

export const settingsFor = (login: Login): AppSettings => ({
  ...DEFAULT_SETTINGS,
  jiraBaseUrl: siteUrl(login.site),
  jiraEmail: login.email.trim(),
  jiraApiToken: login.token.trim(),
  weeklyTargetHours: login.weeklyTargetHours ?? DEFAULT_SETTINGS.weeklyTargetHours,
  workingDays: login.workingDays?.length ? login.workingDays : DEFAULT_SETTINGS.workingDays
});

/** Asks Jira whether the login works. */
export const verifyLogin = async (login: Login): Promise<SavedLogin> => {
  const me = await testJiraConnection(settingsFor(login));
  if (!me.accountId) {
    const host = siteUrl(login.site).replace("https://", "");
    // Atlassian answers 404 for a site that does not exist.
    if (me.status === 404) throw fail(`There is no Jira at ${host}. Check the address.`, 404);
    throw fail(me.status ? me.message : `${host} did not answer. Check the address and your connection.`, me.status);
  }
  return { ...login, accountId: me.accountId };
};

/** Jira over the desktop app's own client, plus the few reads only the phone needs. */
export const createJira = (login: SavedLogin): Client => {
  const settings = settingsFor(login);

  const read = async <T>(path: string): Promise<T> => {
    const response = await fetch(`${settings.jiraBaseUrl}${path}`, {
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${Buffer.from(`${settings.jiraEmail}:${settings.jiraApiToken}`).toString("base64")}`
      },
      signal: AbortSignal.timeout(20_000)
    });
    if (!response.ok) throw fail(`Jira answered ${response.status}.`, response.status);
    return (await response.json()) as T;
  };

  let raw: JiraWorklog[] = [];
  const bitbucket = isComplete(login.bitbucket) ? createBitbucket(login.bitbucket, settings) : undefined;

  return {
    name: siteUrl(login.site).replace("https://", ""),
    bitbucket,
    dayTarget: Math.round((settings.weeklyTargetHours * 60) / settings.workingDays.length),

    async entries() {
      const thisWeek = startOfWeekMonday(new Date());
      const weeks = await Promise.all(
        [addDays(thisWeek, -7), thisWeek].map((start) => syncJiraWorklogs(weekRequest(settings, start)))
      );
      raw = weeks.flatMap((week) => Object.values(week.daySummaries).flatMap((day) => day.worklogs));
      return raw.map(toEntry);
    },

    async tickets() {
      const { inProgress, recentlyClosed, touched = [] } = await fetchAssignedTickets({ settings });
      return [...inProgress, ...touched, ...recentlyClosed].map(toTicket);
    },

    async suggestions(_, isDismissed) {
      const now = new Date();
      const todayKey = toLocalDateKey(now);
      const days = previousDays(todayKey, 2);
      const [activity, review] = await Promise.all([
        syncJiraActivity(weekRequest(settings, startOfWeekMonday(now))),
        bitbucket?.read(fromLocalDateKey(days[0]), addDays(fromLocalDateKey(todayKey), 1))
      ]);
      return days.flatMap((dateKey): Suggestion[] => {
        const worklogs = raw.filter((worklog) => toLocalDateKey(new Date(worklog.started)) === dateKey);
        return buildDaySuggestions(
          buildDaySignals(dateKey, review, activity).filter(({ key }) => !key || !isDismissed(dateKey, key)),
          worklogs,
          buildCommittedItems(worklogs, []),
          dateKey === todayKey ? minuteOf(now) : undefined
        ).flatMap((item) =>
          item.signal?.key && !item.hasNoFreeSlot
            ? [
                {
                  key: item.signal.key,
                  title: item.signal.title,
                  dateKey,
                  start: item.startMin,
                  length: item.endMin - item.startMin,
                  reason: item.signal.sub,
                  note: item.signal.naiveDescription
                }
              ]
            : []
        );
      });
    },

    async find(words, projects) {
      const jql = ticketJql(words, projects);
      if (!jql) return [];
      const params = new URLSearchParams({ jql, maxResults: "20", fields: "summary,status" });
      const page = await read<{ issues?: { key: string; fields?: { summary?: string; status?: { name?: string } } }[] }>(
        `/rest/api/3/search/jql?${params.toString()}`
      );
      return (page.issues ?? []).map((issue) => ({
        key: issue.key,
        title: issue.fields?.summary ?? "Untitled Jira issue",
        status: issue.fields?.status?.name,
        mine: false
      }));
    },

    async onTicket(key, started) {
      const from = new Date(started).getTime();
      const params = new URLSearchParams({
        startedAfter: String(from - 12 * 3_600_000),
        startedBefore: String(from + 12 * 3_600_000),
        maxResults: "1000"
      });
      const page = await read<{ worklogs?: RawWorklog[] }>(
        `/rest/api/3/issue/${encodeURIComponent(key)}/worklog?${params.toString()}`
      );
      return (page.worklogs ?? [])
        .filter((worklog) => worklog.author?.accountId === login.accountId)
        .map((worklog) => ({
          id: worklog.id,
          key,
          title: "",
          started: worklog.started,
          seconds: worklog.timeSpentSeconds,
          comment: adfToPlainText(worklog.comment) || undefined,
          updated: worklog.updated
        }));
    },

    async add(entry) {
      const result = await addWorklog({
        settings,
        issueKey: entry.key,
        startedISO: entry.started,
        timeSpentSeconds: entry.seconds,
        comment: entry.comment
      });
      return result.worklogId;
    },

    async update(entry) {
      await updateWorklog({
        settings,
        issueKey: entry.key,
        worklogId: entry.id,
        startedISO: entry.started,
        timeSpentSeconds: entry.seconds,
        comment: entry.comment
      });
    },

    async remove(key, id) {
      await deleteWorklog({ settings, issueKey: key, worklogId: id });
    }
  };
};

