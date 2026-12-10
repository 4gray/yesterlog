import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppSettings } from "../shared/types";
import {
  fetchAssignedTickets,
  fetchJiraIssueDetails,
  moveWorklog,
  searchJiraTickets,
  syncJiraActivity,
  syncJiraWorklogs,
  testJiraConnection
} from "./jira";

const settings: AppSettings = {
  jiraBaseUrl: "https://example.atlassian.net",
  jiraEmail: "person@example.test",
  jiraApiToken: "token",
  bitbucketEmail: "",
  bitbucketApiToken: "",
  bitbucketWorkspace: "",
  bitbucketRepositories: "",
  bitbucketReviewBucketIssueKey: "",
  weeklyTargetHours: 40,
  workingDays: [1, 2, 3, 4, 5],
  reminderTime: "16:30",
  remindersEnabled: true,
  aiEnabled: false,
  ollamaEndpoint: "http://localhost:11434",
  ollamaModel: "llama3.1:8b",
};

const jiraSearchResponse = (issues: unknown[] = []) =>
  new Response(
    JSON.stringify({
      issues,
      isLast: true
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json"
      }
    }
  );

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json"
    }
  });

describe("syncJiraWorklogs", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps the visible week raw while retaining earlier worklogs for bulk projection", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));
      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me" });
      }
      if (requestedUrl.pathname === "/rest/api/3/search/jql") {
        return jiraSearchResponse([
          {
            id: "10001",
            key: "OPS-77",
            fields: { summary: "Long migration" }
          }
        ]);
      }
      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/worklog") {
        return jsonResponse({
          startAt: 0,
          maxResults: 100,
          total: 2,
          worklogs: [
            {
              id: "bulk",
              author: { accountId: "me" },
              started: "2026-07-01T09:00:00.000+0000",
              created: "2026-07-14T17:00:00.000+0000",
              updated: "2026-07-14T17:00:00.000+0000",
              timeSpentSeconds: 80 * 3600
            },
            {
              id: "visible",
              author: { accountId: "me" },
              started: "2026-07-14T09:00:00.000+0000",
              created: "2026-07-14T10:00:00.000+0000",
              updated: "2026-07-14T10:00:00.000+0000",
              timeSpentSeconds: 3600
            }
          ]
        });
      }
      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncJiraWorklogs({
      settings,
      weekKey: "2026-07-13",
      weekStartISO: "2026-07-13T00:00:00.000Z",
      weekEndExclusiveISO: "2026-07-20T00:00:00.000Z"
    });

    const searchRequest = fetchMock.mock.calls
      .map(([url]) => new URL(String(url)))
      .find((url) => url.pathname === "/rest/api/3/search/jql");
    const worklogRequest = fetchMock.mock.calls
      .map(([url]) => new URL(String(url)))
      .find((url) => url.pathname === "/rest/api/3/issue/OPS-77/worklog");

    expect(searchRequest?.searchParams.get("jql")).toContain('worklogDate >= "2026-04-14"');
    expect(Number(worklogRequest?.searchParams.get("startedAfter"))).toBeLessThan(new Date("2026-07-01").getTime());
    expect(result.jiraSite).toBe("https://example.atlassian.net");
    expect(result.sourceWorklogs?.map((worklog) => worklog.id)).toEqual(["bulk", "visible"]);
    expect(result.sourceWorklogs?.[0]).toMatchObject({
      created: "2026-07-14T17:00:00.000+0000",
      updated: "2026-07-14T17:00:00.000+0000"
    });
    expect(result.daySummaries["2026-07-14"].worklogs.map((worklog) => worklog.id)).toEqual(["visible"]);
    expect(result.trackedSeconds).toBe(3600);
    expect(result.worklogSyncCursorMs).toEqual(expect.any(Number));
    expect(result.diagnostics).toMatchObject({
      mode: "full",
      requestCount: 3,
      candidateIssueCount: 1
    });
  });

  it("applies updated and deleted worklog feeds without repeating the expanded issue scan", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    let worklogListAttempts = 0;
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const requestedUrl = new URL(String(url));
      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me" });
      }
      if (requestedUrl.pathname === "/rest/api/3/worklog/updated") {
        expect(requestedUrl.searchParams.get("since")).toBe("1000");
        return jsonResponse({
          since: 1000,
          until: 5000,
          lastPage: true,
          values: [
            { worklogId: 20001, updatedTime: 4000 },
            { worklogId: 20003, updatedTime: 4500 }
          ]
        });
      }
      if (requestedUrl.pathname === "/rest/api/3/worklog/deleted") {
        return jsonResponse({
          since: 1000,
          until: 4500,
          lastPage: true,
          values: [{ worklogId: 20002, updatedTime: 4200 }]
        });
      }
      if (requestedUrl.pathname === "/rest/api/3/worklog/list") {
        expect(init?.method).toBe("POST");
        expect(JSON.parse(String(init?.body))).toEqual({ ids: [20001, 20003] });
        worklogListAttempts += 1;
        if (worklogListAttempts === 1) {
          return new Response(null, { status: 503, headers: { "Retry-After": "0" } });
        }
        return jsonResponse([
          {
            id: "20001",
            issueId: "10001",
            author: { accountId: "me" },
            started: "2026-07-14T09:00:00.000+0000",
            timeSpentSeconds: 7200,
            updated: "2026-07-15T09:00:00.000+0000"
          },
          {
            id: "20003",
            issueId: "10003",
            author: { accountId: "me" },
            started: "2026-07-15T11:00:00.000+0000",
            timeSpentSeconds: 1800,
            updated: "2026-07-15T11:30:00.000+0000"
          }
        ]);
      }
      if (requestedUrl.pathname === "/rest/api/3/issue/10003") {
        return jsonResponse({
          id: "10003",
          key: "OPS-88",
          fields: { summary: "New delta issue", project: { key: "OPS", name: "Operations" } }
        });
      }
      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncJiraWorklogs({
      settings,
      weekKey: "2026-07-13",
      weekStartISO: "2026-07-13T00:00:00.000Z",
      weekEndExclusiveISO: "2026-07-20T00:00:00.000Z",
      mode: "delta",
      baseline: {
        weekKey: "2026-07-13",
        weekStartISO: "2026-07-13T00:00:00.000Z",
        weekEndExclusiveISO: "2026-07-20T00:00:00.000Z",
        accountId: "me",
        jiraSite: "https://example.atlassian.net",
        scanStartISO: "2026-04-14T00:00:00.000Z",
        scanEndExclusiveISO: "2026-12-31T00:00:00.000Z",
        worklogSyncCursorMs: 1000,
        sourceWorklogs: [
          {
            id: "20001",
            issueId: "10001",
            issueKey: "OPS-77",
            issueSummary: "Existing issue",
            issueUrl: "https://example.atlassian.net/browse/OPS-77",
            authorAccountId: "me",
            started: "2026-07-14T09:00:00.000+0000",
            timeSpentSeconds: 3600
          },
          {
            id: "20002",
            issueId: "10002",
            issueKey: "OPS-79",
            issueSummary: "Deleted issue",
            issueUrl: "https://example.atlassian.net/browse/OPS-79",
            authorAccountId: "me",
            started: "2026-07-14T12:00:00.000+0000",
            timeSpentSeconds: 1800
          }
        ]
      }
    });

    expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).not.toContain("/rest/api/3/search/jql");
    expect(result.sourceWorklogs?.map((worklog) => worklog.id)).toEqual(["20001", "20003"]);
    expect(worklogListAttempts).toBe(2);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("after 503"));
    expect(result.sourceWorklogs?.[0]).toMatchObject({ timeSpentSeconds: 7200 });
    expect(result.sourceWorklogs?.[1]).toMatchObject({ issueKey: "OPS-88", issueSummary: "New delta issue" });
    expect(result.worklogSyncCursorMs).toBe(3500);
    expect(result.diagnostics).toMatchObject({
      mode: "delta",
      requestCount: 5,
      changedWorklogCount: 2,
      deletedWorklogCount: 1
    });
  });

  it("falls back to a bounded full scan when a delta baseline has no cursor", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));
      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me" });
      }
      if (requestedUrl.pathname === "/rest/api/3/search/jql") {
        return jiraSearchResponse();
      }
      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncJiraWorklogs({
      settings,
      weekKey: "2026-07-13",
      weekStartISO: "2026-07-13T00:00:00.000Z",
      weekEndExclusiveISO: "2026-07-20T00:00:00.000Z",
      mode: "delta",
      baseline: {
        weekKey: "2026-07-13",
        weekStartISO: "2026-07-13T00:00:00.000Z",
        weekEndExclusiveISO: "2026-07-20T00:00:00.000Z",
        accountId: "me",
        sourceWorklogs: [],
        scanStartISO: "2026-04-14T00:00:00.000Z",
        scanEndExclusiveISO: "2026-07-20T00:00:00.000Z"
      }
    });

    expect(result.diagnostics).toMatchObject({
      mode: "full",
      fallbackReason: "baseline has no delta cursor"
    });
  });

  it("extends an advancing current-week scan with only the newly uncovered date range", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-16T12:00:00.000Z"));
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));
      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me" });
      }
      if (requestedUrl.pathname === "/rest/api/3/worklog/updated" || requestedUrl.pathname === "/rest/api/3/worklog/deleted") {
        return jsonResponse({ since: 1000, until: 5000, lastPage: true, values: [] });
      }
      if (requestedUrl.pathname === "/rest/api/3/search/jql") {
        expect(requestedUrl.searchParams.get("jql")).toContain('worklogDate >= "2026-07-16"');
        return jiraSearchResponse([
          { id: "10004", key: "OPS-91", fields: { summary: "Newly uncovered worklog" } }
        ]);
      }
      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-91/worklog") {
        return jsonResponse({
          startAt: 0,
          maxResults: 100,
          total: 1,
          worklogs: [
            {
              id: "20004",
              author: { accountId: "me" },
              started: "2026-07-16T10:00:00.000+0000",
              timeSpentSeconds: 1800
            }
          ]
        });
      }
      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncJiraWorklogs({
      settings,
      weekKey: "2026-07-13",
      weekStartISO: "2026-07-13T00:00:00.000Z",
      weekEndExclusiveISO: "2026-07-20T00:00:00.000Z",
      mode: "delta",
      baseline: {
        weekKey: "2026-07-13",
        weekStartISO: "2026-07-13T00:00:00.000Z",
        weekEndExclusiveISO: "2026-07-20T00:00:00.000Z",
        accountId: "me",
        jiraSite: "https://example.atlassian.net",
        scanStartISO: "2026-04-01T00:00:00.000Z",
        scanEndExclusiveISO: "2026-07-16T00:00:00.000Z",
        worklogSyncCursorMs: 1000,
        sourceWorklogs: []
      }
    });

    expect(result.sourceWorklogs?.map((worklog) => worklog.id)).toEqual(["20004"]);
    expect(result.diagnostics).toMatchObject({
      mode: "delta",
      requestCount: 5,
      changedWorklogCount: 0,
      deletedWorklogCount: 0,
      extendedRangeIssueCount: 1
    });
  });
});

describe("Jira request resilience", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("honors Retry-After and retries a rate-limited read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "0" } }))
      .mockResolvedValueOnce(jsonResponse({ accountId: "me", displayName: "Me" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(testJiraConnection(settings)).resolves.toMatchObject({ ok: true, accountId: "me" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("after 429"));
  });

  it("bounds a stalled Jira request with a 30 second timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        })
      )
    );

    const pending = testJiraConnection(settings);
    await vi.advanceTimersByTimeAsync(30_000);

    await expect(pending).resolves.toMatchObject({
      ok: false,
      message: "Jira request timed out after 30s."
    });
  });
});

describe("moveWorklog", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("moves one worklog with Jira's atomic endpoint and automatic estimate adjustment", async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(null, { status: 204 })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      moveWorklog({
        settings,
        sourceIssueKey: "OLD-1",
        targetIssueKey: "NEW-2",
        worklogId: "20001",
        adjustEstimate: "auto"
      })
    ).resolves.toEqual({
      ok: true,
      sourceIssueKey: "OLD-1",
      targetIssueKey: "NEW-2",
      worklogId: "20001",
      adjustEstimate: "auto"
    });

    const [url, init] = fetchMock.mock.calls[0];
    const requestedUrl = new URL(String(url));
    expect(requestedUrl.pathname).toBe("/rest/api/3/issue/OLD-1/worklog/move");
    expect(requestedUrl.searchParams.get("adjustEstimate")).toBe("auto");
    expect(init).toMatchObject({ method: "POST" });
    expect(JSON.parse(String(init?.body))).toEqual({ ids: [20001], issueIdOrKey: "NEW-2" });
  });

  it("adds the required Jira permission hint when the move is rejected", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ errorMessages: ["You do not have permission to move this worklog."] }), {
          status: 400,
          statusText: "Bad Request",
          headers: { "Content-Type": "application/json" }
        })
      )
    );

    await expect(
      moveWorklog({
        settings,
        sourceIssueKey: "OLD-1",
        targetIssueKey: "NEW-2",
        worklogId: "20001",
        adjustEstimate: "leave"
      })
    ).rejects.toThrow("Delete all worklogs permissions");
  });

  it("does not retry an ambiguous failed write response", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ errorMessages: ["Temporarily unavailable"] }), {
        status: 503,
        statusText: "Service Unavailable",
        headers: { "Content-Type": "application/json" }
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      moveWorklog({
        settings,
        sourceIssueKey: "OLD-1",
        targetIssueKey: "NEW-2",
        worklogId: "20001",
        adjustEstimate: "auto"
      })
    ).rejects.toThrow("Temporarily unavailable");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("fetchAssignedTickets", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const searchedJql = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls
      .map(([url]) => new URL(String(url)))
      .filter((url) => url.pathname === "/rest/api/3/search/jql")
      .map((url) => url.searchParams.get("jql"));

  const issue = (key: string, statusCategory: string, extra: Record<string, unknown> = {}) => ({
    id: key,
    key,
    fields: { summary: key, status: { name: statusCategory, statusCategory: { key: statusCategory } }, ...extra }
  });

  it("scopes ticket buckets to the current user and adds my recent activity", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));
      return requestedUrl.pathname === "/rest/api/3/myself"
        ? jsonResponse({ accountId: "me" })
        : jiraSearchResponse();
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchAssignedTickets({ settings });

    expect(searchedJql(fetchMock)).toEqual([
      "assignee = currentUser() AND statusCategory != Done ORDER BY statusCategory DESC, updated DESC",
      "assignee = currentUser() AND statusCategory = Done AND statusCategoryChangedDate >= -14d ORDER BY statusCategoryChangedDate DESC",
      'worklogAuthor = currentUser() AND worklogDate >= "-14d" ORDER BY updated DESC',
      'issue in updatedBy("me", "-14d") ORDER BY updated DESC'
    ]);
    expect(result.touched).toEqual([]);
  });

  it("collects touched tickets, activity signals and my-worklog checks for Done issues", async () => {
    const worklogAuthors: Record<string, string> = { "ACT-1": "me", "ACT-9": "me", "TEAM-5": "teammate" };
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));
      if (requestedUrl.pathname === "/rest/api/3/myself") return jsonResponse({ accountId: "me" });
      const worklogMatch = requestedUrl.pathname.match(/^\/rest\/api\/3\/issue\/([^/]+)\/worklog$/);
      if (worklogMatch) {
        const author = worklogAuthors[decodeURIComponent(worklogMatch[1])];
        return jsonResponse({ startAt: 0, maxResults: 100, total: 1, worklogs: [{ id: "1", author: { accountId: author } }] });
      }
      const jql = requestedUrl.searchParams.get("jql") ?? "";
      if (jql.startsWith("assignee = currentUser() AND statusCategory != Done")) {
        return jiraSearchResponse([issue("ACT-1", "indeterminate")]);
      }
      if (jql.startsWith("assignee = currentUser() AND statusCategory = Done")) {
        return jiraSearchResponse([issue("ACT-2", "done"), issue("ACT-3", "done")]);
      }
      if (jql.startsWith("worklogAuthor")) {
        // TEAM-5 matches only because a teammate logged recently; it must be dropped.
        return jiraSearchResponse([issue("ACT-1", "indeterminate"), issue("TEAM-5", "indeterminate"), issue("ACT-9", "done")]);
      }
      if (jql.startsWith("issue in updatedBy")) {
        return jiraSearchResponse([issue("REV-4", "indeterminate"), issue("ACT-1", "indeterminate")]);
      }
      if (jql.startsWith("key in")) {
        return jiraSearchResponse([issue("ACT-3", "done")]);
      }
      return jiraSearchResponse();
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchAssignedTickets({ settings });

    expect(searchedJql(fetchMock)).toContain("key in (ACT-2, ACT-3, ACT-9) AND worklogAuthor = currentUser()");
    expect(result.inProgress.map((ticket) => [ticket.key, ticket.activity])).toEqual([
      ["ACT-1", { loggedRecently: true, updatedByMe: true }]
    ]);
    expect(result.recentlyClosed.map((ticket) => [ticket.key, ticket.activity])).toEqual([
      ["ACT-2", { hasMyWorklog: false }],
      ["ACT-3", { hasMyWorklog: true }]
    ]);
    expect(result.touched?.map((ticket) => [ticket.key, ticket.activity])).toEqual([
      ["ACT-9", { loggedRecently: true, hasMyWorklog: true }],
      ["REV-4", { updatedByMe: true }]
    ]);
  });

  it("falls back to resolution dates and tolerates failing activity queries", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));
      if (requestedUrl.pathname === "/rest/api/3/myself") return jsonResponse({ accountId: "me" });
      const jql = requestedUrl.searchParams.get("jql") ?? "";
      if (jql.includes("statusCategoryChangedDate") || jql.includes("updatedBy") || jql.startsWith("worklogAuthor")) {
        return jsonResponse({ errorMessages: ["Unsupported JQL"] }, 400);
      }
      if (jql.includes("resolved >= -14d")) return jiraSearchResponse([issue("ACT-2", "done")]);
      if (jql.startsWith("key in")) return jsonResponse({ errorMessages: ["nope"] }, 400);
      return jiraSearchResponse();
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchAssignedTickets({ settings });

    expect(searchedJql(fetchMock)).toContain(
      "assignee = currentUser() AND statusCategory = Done AND resolved >= -14d ORDER BY resolved DESC"
    );
    expect(result.recentlyClosed.map((ticket) => ticket.key)).toEqual(["ACT-2"]);
    expect(result.recentlyClosed[0].activity).toBeUndefined();
    expect(result.touched).toEqual([]);
  });

  it("can fetch accessible tickets across assignees", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));
      return requestedUrl.pathname === "/rest/api/3/myself"
        ? jsonResponse({ accountId: "me" })
        : jiraSearchResponse();
    });
    vi.stubGlobal("fetch", fetchMock);

    await fetchAssignedTickets({ settings, assignedOnly: false });

    const jql = fetchMock.mock.calls
      .map(([url]) => new URL(String(url)))
      .filter((url) => url.pathname === "/rest/api/3/search/jql")
      .map((url) => url.searchParams.get("jql"));
    expect(jql).toEqual([
      "statusCategory != Done ORDER BY statusCategory DESC, updated DESC",
      "statusCategory = Done AND resolved >= -14d ORDER BY resolved DESC"
    ]);
  });
});

describe("searchJiraTickets", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("adds the assigned-to-me filter to Jira search JQL when requested", async () => {
    const fetchMock = vi.fn(async () => jiraSearchResponse());
    vi.stubGlobal("fetch", fetchMock);

    await searchJiraTickets({
      settings,
      query: "metadata",
      assignedOnly: true,
      sortMode: "createdAsc",
      limit: 40
    });

    const requestedUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(requestedUrl.pathname).toBe("/rest/api/3/search/jql");
    expect(requestedUrl.searchParams.get("maxResults")).toBe("40");
    expect(requestedUrl.searchParams.get("jql")).toBe(
      'assignee = currentUser() AND (text ~ "metadata") ORDER BY created ASC'
    );
  });

  it("leaves Jira search unassigned-scoped by default", async () => {
    const fetchMock = vi.fn(async () => jiraSearchResponse());
    vi.stubGlobal("fetch", fetchMock);

    await searchJiraTickets({
      settings,
      query: "metadata",
      sortMode: "createdDesc"
    });

    const requestedUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(requestedUrl.searchParams.get("jql")).toBe('(text ~ "metadata") ORDER BY created DESC');
  });

  it("can browse assigned Jira tickets without a text query", async () => {
    const fetchMock = vi.fn(async () => jiraSearchResponse());
    vi.stubGlobal("fetch", fetchMock);

    await searchJiraTickets({
      settings,
      query: "",
      assignedOnly: true,
      allowEmptyQuery: true,
      sortMode: "createdDesc",
      limit: 20
    });

    const requestedUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(requestedUrl.searchParams.get("jql")).toBe("assignee = currentUser() ORDER BY created DESC");
  });

  it("can browse accessible Jira tickets without the assigned filter", async () => {
    const fetchMock = vi.fn(async () => jiraSearchResponse());
    vi.stubGlobal("fetch", fetchMock);

    await searchJiraTickets({
      settings,
      query: "",
      allowEmptyQuery: true,
      sortMode: "createdAsc"
    });

    const requestedUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(requestedUrl.searchParams.get("jql")).toBe("created <= now() ORDER BY created ASC");
  });

  it("requests and normalizes Jira issue status and assignee fields", async () => {
    const fetchMock = vi.fn(async () =>
      jiraSearchResponse([
        {
          id: "10001",
          key: "OPS-77",
          fields: {
            summary: "Pair on incident review notes",
            project: { key: "OPS", name: "Operations" },
            status: {
              name: "Refused",
              statusCategory: { key: "completed" }
            },
            updated: "2026-06-19T12:00:00.000Z",
            assignee: { displayName: "Sam Rivera" }
          }
        }
      ])
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchJiraTickets({
      settings,
      query: "incident",
      sortMode: "createdDesc"
    });

    const requestedUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(requestedUrl.searchParams.get("fields")?.split(",")).toContain("status");
    expect(requestedUrl.searchParams.get("fields")?.split(",")).toContain("updated");
    expect(requestedUrl.searchParams.get("fields")?.split(",")).toContain("assignee");
    expect(result.issues[0]).toMatchObject({
      key: "OPS-77",
      statusName: "Refused",
      statusCategory: "done",
      updatedAt: "2026-06-19T12:00:00.000Z",
      assigneeDisplayName: "Sam Rivera"
    });
  });
});

describe("fetchJiraIssueDetails", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests Jira issue basics and sums only the current user's worklogs", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));

      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me" });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77") {
        return jsonResponse({
          id: "10001",
          key: "OPS-77",
          fields: {
            summary: "Pair on incident review notes",
            description: {
              type: "doc",
              version: 1,
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Write the incident follow-up." }]
                }
              ]
            },
            aggregatetimespent: 12_600,
            project: { key: "OPS", name: "Operations" },
            status: {
              name: "In Progress",
              statusCategory: { key: "indeterminate" }
            },
            assignee: { displayName: "Sam Rivera" },
            issuetype: { name: "Task", hierarchyLevel: 0 }
          }
        });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/worklog") {
        return jsonResponse({
          startAt: 0,
          maxResults: 100,
          total: 3,
          worklogs: [
            { id: "1", author: { accountId: "me" }, started: "2026-06-22T09:00:00.000+0000", timeSpentSeconds: 3600 },
            { id: "2", author: { accountId: "other" }, started: "2026-06-22T10:00:00.000+0000", timeSpentSeconds: 7200 },
            { id: "3", author: { accountId: "me" }, started: "2026-06-23T09:00:00.000+0000", timeSpentSeconds: 1800 }
          ]
        });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/comment") {
        return jsonResponse({
          startAt: 0,
          maxResults: 100,
          total: 3,
          comments: [
            {
              id: "comment-1",
              author: { accountId: "other", displayName: "Anna K." },
              created: "2026-06-22T11:00:00.000+0000",
              body: {
                type: "doc",
                version: 1,
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "Confirm the rollback plan." }]
                  }
                ]
              }
            },
            {
              id: "comment-2",
              author: { accountId: "me", displayName: "Me" },
              created: "2026-06-22T12:00:00.000+0000",
              body: {
                type: "doc",
                version: 1,
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "Added the missing metrics." }]
                  }
                ]
              }
            },
            {
              id: "comment-3",
              author: { accountId: "other", displayName: "Other" },
              created: "2026-06-22T13:00:00.000+0000",
              body: {
                type: "doc",
                version: 1,
                content: [{ type: "paragraph" }]
              }
            }
          ]
        });
      }

      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchJiraIssueDetails({ settings, issueKey: "ops-77" });
    const issueRequest = fetchMock.mock.calls
      .map((call) => new URL(String(call[0])))
      .find((url) => url.pathname === "/rest/api/3/issue/OPS-77");

    expect(issueRequest?.searchParams.get("fields")?.split(",")).toContain("description");
    expect(result).toMatchObject({
      key: "OPS-77",
      summary: "Pair on incident review notes",
      description: "Write the incident follow-up.",
      descriptionAdf: {
        type: "doc",
        version: 1
      },
      comments: ["Confirm the rollback plan.", "Added the missing metrics."],
      statusName: "In Progress",
      statusCategory: "indeterminate",
      assigneeDisplayName: "Sam Rivera",
      loggedSecondsTotal: 12_600,
      myLoggedSecondsTotal: 5400,
      myWorklogCount: 2
    });
  });

  it("keeps ticket details usable when Jira comments are unavailable", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));

      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me" });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77") {
        return jsonResponse({
          id: "10001",
          key: "OPS-77",
          fields: {
            summary: "Restricted discussion",
            project: { key: "OPS", name: "Operations" },
            status: {
              name: "In Progress",
              statusCategory: { key: "indeterminate" }
            }
          }
        });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/worklog") {
        return jsonResponse({
          startAt: 0,
          maxResults: 100,
          total: 0,
          worklogs: []
        });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/comment") {
        return new Response(JSON.stringify({ errorMessages: ["Forbidden"] }), {
          status: 403,
          headers: { "Content-Type": "application/json" }
        });
      }

      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchJiraIssueDetails({ settings, issueKey: "OPS-77" })
    ).resolves.toMatchObject({
      key: "OPS-77",
      summary: "Restricted discussion",
      comments: [],
      myLoggedSecondsTotal: 0,
      myWorklogCount: 0
    });
  });

  it("uses the most recent comment page for large issues", async () => {
    const comment = (id: number) => ({
      id: `comment-${id}`,
      created: `2026-06-${String(id).padStart(2, "0")}T12:00:00.000+0000`,
      body: {
        type: "doc",
        version: 1,
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: `Comment ${id}` }]
          }
        ]
      }
    });
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));

      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me" });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77") {
        return jsonResponse({
          id: "10001",
          key: "OPS-77",
          fields: {
            summary: "Large discussion",
            project: { key: "OPS", name: "Operations" },
            status: {
              name: "In Progress",
              statusCategory: { key: "indeterminate" }
            }
          }
        });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/worklog") {
        return jsonResponse({
          startAt: 0,
          maxResults: 100,
          total: 0,
          worklogs: []
        });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/comment") {
        const startAt = Number(requestedUrl.searchParams.get("startAt") ?? "0");
        const ids = startAt === 0
          ? Array.from({ length: 20 }, (_, index) => index + 1)
          : Array.from({ length: 20 }, (_, index) => index + 6);
        return jsonResponse({
          startAt,
          maxResults: 20,
          total: 25,
          comments: ids.map(comment)
        });
      }

      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchJiraIssueDetails({ settings, issueKey: "OPS-77" });
    const commentRequests = fetchMock.mock.calls
      .map((call) => new URL(String(call[0])))
      .filter((url) => url.pathname.endsWith("/comment"));

    expect(commentRequests).toHaveLength(2);
    expect(commentRequests[1]?.searchParams.get("startAt")).toBe("5");
    expect(result.comments).toHaveLength(20);
    expect(result.comments?.[0]).toBe("Comment 6");
    expect(result.comments?.at(-1)).toBe("Comment 25");
  });
});

describe("syncJiraActivity", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalizes created issues, comments, status changes, and field-change markers by current user", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));

      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me Example" });
      }

      if (requestedUrl.pathname === "/rest/api/3/search/jql") {
        return jiraSearchResponse([
          {
            id: "10001",
            key: "OPS-77",
            fields: {
              summary: "Pair on incident review notes",
              created: "2026-06-15T09:05:00.000+0000",
              creator: { accountId: "me", displayName: "Me Example" },
              issuetype: { name: "Task", hierarchyLevel: 0 }
            }
          }
        ]);
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/comment") {
        return jsonResponse({
          startAt: 0,
          maxResults: 100,
          total: 2,
          comments: [
            {
              id: "20001",
              author: { accountId: "me", displayName: "Me Example" },
              updateAuthor: { accountId: "me", displayName: "Me Example" },
              created: "2026-06-15T10:30:00.000+0000",
              updated: "2026-06-15T10:30:00.000+0000",
              body: {
                type: "doc",
                version: 1,
                content: [{ type: "paragraph", content: [{ type: "text", text: "Left follow-up notes." }] }]
              }
            },
            {
              id: "20002",
              author: { accountId: "other", displayName: "Other" },
              created: "2026-06-15T11:30:00.000+0000",
              updated: "2026-06-15T11:30:00.000+0000"
            }
          ]
        });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-77/changelog") {
        return jsonResponse({
          startAt: 0,
          maxResults: 100,
          total: 4,
          values: [
            {
              id: "30001",
              author: { accountId: "me", displayName: "Me Example" },
              created: "2026-06-15T12:00:00.000+0000",
              items: [{ field: "status", fromString: "To Do", toString: "In Progress" }]
            },
            {
              id: "30002",
              author: { accountId: "me", displayName: "Me Example" },
              created: "2026-06-15T13:00:00.000+0000",
              items: [{ field: "Priority", fromString: "Medium", toString: "High" }]
            },
            {
              id: "30003",
              author: { accountId: "me", displayName: "Me Example" },
              created: "2026-06-15T14:00:00.000+0000",
              items: [{ field: "timeSpent", fromString: "0", toString: "1h" }]
            },
            {
              id: "30004",
              author: { accountId: "other", displayName: "Other" },
              created: "2026-06-15T15:00:00.000+0000",
              items: [{ field: "status", fromString: "In Progress", toString: "Done" }]
            }
          ]
        });
      }

      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncJiraActivity({
      settings,
      weekKey: "2026-06-15",
      weekStartISO: "2026-06-15T00:00:00.000Z",
      weekEndExclusiveISO: "2026-06-22T00:00:00.000Z"
    });

    const searchRequest = fetchMock.mock.calls.map((call) => new URL(String(call[0]))).find((url) => url.pathname === "/rest/api/3/search/jql");
    expect(searchRequest?.searchParams.get("jql")).toBe(
      'issuekey in updatedBy("me", "2026-06-15", "2026-06-21") ORDER BY updated DESC'
    );
    expect(searchRequest?.searchParams.get("fields")).toBe("summary,issuetype,parent,project,components,created,creator");
    expect(result.issueCount).toBe(1);
    expect(result.activityCount).toBe(4);
    expect(result.isPartial).toBeUndefined();
    expect(result.activities.map((activity) => activity.kind)).toEqual([
      "issue-created",
      "comment",
      "status-change",
      "field-change"
    ]);
    expect(result.activities[1]).toMatchObject({
      issueKey: "OPS-77",
      title: "Commented on OPS-77",
      commentBody: "Left follow-up notes.",
      estimatedSeconds: 900,
      confidence: "medium"
    });
    expect(result.activities[2]).toMatchObject({
      title: "Moved OPS-77",
      fieldName: "status",
      fromValue: "To Do",
      toValue: "In Progress",
      estimatedSeconds: 600
    });
    expect(result.activities[3]).toMatchObject({
      title: "Updated Jira fields on OPS-77",
      estimatedSeconds: 0,
      confidence: "low"
    });
  });

  it("does not treat reporter as issue creator", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));

      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me Example" });
      }

      if (requestedUrl.pathname === "/rest/api/3/search/jql") {
        return jiraSearchResponse([
          {
            id: "10088",
            key: "OPS-88",
            fields: {
              summary: "Reported by me but created by someone else",
              created: "2026-06-15T09:05:00.000+0000",
              creator: { accountId: "other", displayName: "Other Person" },
              reporter: { accountId: "me", displayName: "Me Example" }
            }
          }
        ]);
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-88/comment") {
        return jsonResponse({ startAt: 0, maxResults: 100, total: 0, comments: [] });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-88/changelog") {
        return jsonResponse({ startAt: 0, maxResults: 100, total: 0, values: [] });
      }

      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncJiraActivity({
      settings,
      weekKey: "2026-06-15",
      weekStartISO: "2026-06-15T00:00:00.000Z",
      weekEndExclusiveISO: "2026-06-22T00:00:00.000Z"
    });

    expect(result.activities).toHaveLength(0);
  });

  it("bounds Jira activity issue scans and marks the result partial", async () => {
    const issues = Array.from({ length: 50 }, (_, index) => ({
      id: `limit-${index}`,
      key: `OPS-${index + 1}`,
      fields: {
        summary: `Busy issue ${index + 1}`,
        created: "2026-06-15T09:05:00.000+0000",
        creator: { accountId: "other", displayName: "Other Person" }
      }
    }));
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));

      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me Example" });
      }

      if (requestedUrl.pathname === "/rest/api/3/search/jql") {
        expect(requestedUrl.searchParams.get("maxResults")).toBe("50");
        return jsonResponse({ issues, isLast: false, nextPageToken: "next" });
      }

      if (requestedUrl.pathname.endsWith("/comment")) {
        return jsonResponse({ startAt: 0, maxResults: 100, total: 0, comments: [] });
      }

      if (requestedUrl.pathname.endsWith("/changelog")) {
        return jsonResponse({ startAt: 0, maxResults: 100, total: 0, values: [] });
      }

      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncJiraActivity({
      settings,
      weekKey: "2026-06-15",
      weekStartISO: "2026-06-15T00:00:00.000Z",
      weekEndExclusiveISO: "2026-06-22T00:00:00.000Z"
    });

    const commentRequestCount = fetchMock.mock.calls
      .map((call) => new URL(String(call[0])).pathname)
      .filter((pathname) => pathname.endsWith("/comment")).length;
    expect(commentRequestCount).toBe(50);
    expect(result).toMatchObject({
      issueCount: 50,
      scannedIssueCount: 50,
      isPartial: true,
      truncatedIssueCount: 1
    });
  });

  it("bounds paged comment and changelog scans per issue", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const requestedUrl = new URL(String(url));

      if (requestedUrl.pathname === "/rest/api/3/myself") {
        return jsonResponse({ accountId: "me", displayName: "Me Example" });
      }

      if (requestedUrl.pathname === "/rest/api/3/search/jql") {
        return jiraSearchResponse([
          {
            id: "10099",
            key: "OPS-99",
            fields: {
              summary: "Issue with deep activity history",
              created: "2026-06-15T09:05:00.000+0000",
              creator: { accountId: "other", displayName: "Other Person" }
            }
          }
        ]);
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-99/comment") {
        const startAt = Number(requestedUrl.searchParams.get("startAt") ?? "0");
        return jsonResponse({
          startAt,
          maxResults: 100,
          total: 400,
          comments: []
        });
      }

      if (requestedUrl.pathname === "/rest/api/3/issue/OPS-99/changelog") {
        const startAt = Number(requestedUrl.searchParams.get("startAt") ?? "0");
        return jsonResponse({
          startAt,
          maxResults: 100,
          total: 400,
          values: []
        });
      }

      throw new Error(`Unexpected Jira request: ${requestedUrl.pathname}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncJiraActivity({
      settings,
      weekKey: "2026-06-15",
      weekStartISO: "2026-06-15T00:00:00.000Z",
      weekEndExclusiveISO: "2026-06-22T00:00:00.000Z"
    });

    const paths = fetchMock.mock.calls.map((call) => new URL(String(call[0])).pathname);
    expect(paths.filter((pathname) => pathname.endsWith("/comment"))).toHaveLength(3);
    expect(paths.filter((pathname) => pathname.endsWith("/changelog"))).toHaveLength(3);
    expect(result).toMatchObject({
      isPartial: true,
      truncatedDetailIssueCount: 1
    });
  });
});
