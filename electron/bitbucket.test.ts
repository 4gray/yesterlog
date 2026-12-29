import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppSettings } from "../shared/types";
import {
  buildCommitGroupsForPullRequest,
  resetBitbucketSyncCache,
  syncBitbucketReviewSessions,
  testBitbucketConnection
} from "./bitbucket";

const settings: AppSettings = {
  jiraBaseUrl: "https://example.atlassian.net",
  jiraEmail: "person@example.test",
  jiraApiToken: "jira-token",
  bitbucketEmail: "person@example.test",
  bitbucketApiToken: "bb-token",
  bitbucketWorkspace: "team",
  bitbucketRepositories: "explorer-web",
  bitbucketReviewBucketIssueKey: "TEAM-77",
  weeklyTargetHours: 40,
  workingDays: [1, 2, 3, 4, 5],
  reminderTime: "16:30",
  remindersEnabled: true,
  aiEnabled: false,
  ollamaEndpoint: "http://localhost:11434",
  ollamaModel: "llama3.1:8b",
};

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "Content-Type": "application/json"
    }
  });

const bitbucketUser = {
  uuid: "{reviewer}",
  account_id: "reviewer-account",
  display_name: "Demo Reviewer"
};

describe("Bitbucket review sync", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetBitbucketSyncCache();
  });

  it("tests credentials against the current user and first configured repository", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);

      if (url.endsWith("/2.0/user")) {
        return jsonResponse(bitbucketUser);
      }

      if (url.includes("/2.0/repositories/team/explorer-web") && !url.includes("pullrequests")) {
        return jsonResponse({ slug: "explorer-web", name: "Explorer Web" });
      }

      return new Response("Not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await testBitbucketConnection(settings);

    expect(result).toMatchObject({
      ok: true,
      accountId: "reviewer-account",
      displayName: "Demo Reviewer",
      workspace: "team"
    });
  });

  it("builds dated review sessions from PR comments and approvals by the current user", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);

      if (url.endsWith("/2.0/user")) {
        return jsonResponse(bitbucketUser);
      }

      if (url.includes("/2.0/repositories/team/explorer-web") && !url.includes("pullrequests")) {
        return jsonResponse({ slug: "explorer-web", name: "Explorer Web" });
      }

      if (url.includes("/pullrequests?") && url.includes("state=OPEN")) {
        return jsonResponse({
          values: [
            {
              id: 214,
              title: "YLOG-328 Active interrupt handling for poller",
              description: "Review notes",
              state: "OPEN",
              updated_on: "2026-06-15T12:00:00.000Z",
              author: { uuid: "{author}", account_id: "author-account", display_name: "Feature Author" },
              source: { branch: { name: "feature/YLOG-328-poller" } },
              destination: { branch: { name: "main" } },
              links: {
                html: {
                  href: "https://bitbucket.org/team/explorer-web/pull-requests/214"
                }
              }
            }
          ]
        });
      }

      if (url.includes("/pullrequests?")) {
        return jsonResponse({ values: [] });
      }

      if (url.includes("/pullrequests/214/activity")) {
        return jsonResponse({
          values: [
            {
              comment: {
                id: 1,
                created_on: "2026-06-15T09:45:00.000Z",
                user: bitbucketUser,
                content: { raw: "Small naming question." }
              }
            },
            {
              approval: {
                date: "2026-06-15T10:20:00.000Z",
                user: bitbucketUser
              }
            },
            {
              comment: {
                id: 2,
                created_on: "2026-06-15T11:00:00.000Z",
                user: { uuid: "{other}", display_name: "Other Reviewer" },
                content: { raw: "Not ours." }
              }
            }
          ]
        });
      }

      return new Response("Not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncBitbucketReviewSessions({
      settings,
      weekKey: "2026-06-15",
      weekStartISO: "2026-06-15T00:00:00.000Z",
      weekEndExclusiveISO: "2026-06-22T00:00:00.000Z"
    });

    expect(result).toMatchObject({
      weekKey: "2026-06-15",
      workspace: "team",
      repositoryCount: 1,
      pullRequestCount: 1,
      sessionCount: 1
    });
    expect(result.sessions[0]).toMatchObject({
      repositorySlug: "explorer-web",
      pullRequestId: 214,
      pullRequestAuthorAccountId: "author-account",
      pullRequestAuthorDisplayName: "Feature Author",
      isPullRequestAuthor: false,
      jiraIssueKey: "YLOG-328",
      reviewStateLabel: "APPROVED",
      commentCount: 1,
      activityCount: 2,
      confidence: "high",
      status: "unlogged"
    });
    expect(result.sessions[0].estimatedSeconds).toBe(45 * 60);
  });
});

describe("buildCommitGroupsForPullRequest", () => {
  const me = { account_id: "me", uuid: "{me}" };
  const weekStart = new Date(2026, 5, 15);
  const weekEndExclusive = new Date(2026, 5, 22);
  const pullRequest = {
    id: 220,
    title: "Auth middleware",
    source: { branch: { name: "feature/YLOG-328-auth" } },
    destination: { branch: { name: "main" } },
    author: me
  };
  const repository = { slug: "explorer-web", name: "explorer-web" };

  it("groups the user's own commits by day, maps the ticket, and estimates duration", () => {
    const groups = buildCommitGroupsForPullRequest({
      workspace: "team",
      repository,
      pullRequest,
      currentUser: me,
      weekStart,
      weekEndExclusive,
      commits: [
        { hash: "a", date: "2026-06-15T09:12:00", message: "YLOG-328 add middleware", author: { user: me } },
        { hash: "b", date: "2026-06-15T11:05:00", message: "wip", author: { user: me } },
        // other author — excluded
        { hash: "c", date: "2026-06-15T12:00:00", message: "tweak", author: { user: { account_id: "other" } } },
        // before the window — excluded
        { hash: "d", date: "2026-06-10T09:00:00", message: "old", author: { user: me } }
      ]
    });

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      dateKey: "2026-06-15",
      jiraIssueKey: "YLOG-328",
      pullRequestId: 220,
      branch: "feature/YLOG-328-auth",
      commitCount: 2,
      primaryMessage: "add middleware",
      confidence: "high"
    });
    expect(groups[0].estimatedSeconds).toBeGreaterThan(0);
  });
});

describe("Bitbucket review sync request budget", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    resetBitbucketSyncCache();
  });

  const request = {
    settings,
    weekKey: "2026-06-15",
    weekStartISO: "2026-06-15T00:00:00.000Z",
    weekEndExclusiveISO: "2026-06-22T00:00:00.000Z"
  };
  const otherUser = { uuid: "{author}", account_id: "author-account", display_name: "Feature Author" };
  const pullRequest = (id: number, overrides: Record<string, unknown> = {}) => ({
    id,
    title: `YLOG-${id} change`,
    state: "OPEN",
    updated_on: "2026-06-15T12:00:00.000Z",
    author: otherUser,
    ...overrides
  });
  const myComment = {
    comment: { id: 1, created_on: "2026-06-15T09:45:00.000Z", user: bitbucketUser, content: { raw: "Looks fine." } }
  };

  const stubBitbucket = (
    listPullRequests: (url: string) => Response | Promise<Response>,
    activity: () => Response = () => jsonResponse({ values: [myComment] })
  ) => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/2.0/user")) return jsonResponse(bitbucketUser);
      if (url.includes("/pullrequests?")) return listPullRequests(url);
      if (url.includes("/activity")) return activity();
      if (url.includes("/commits")) return jsonResponse({ values: [] });
      if (url.includes("/2.0/repositories/team/explorer-web")) {
        return jsonResponse({ slug: "explorer-web", name: "Explorer Web" });
      }
      return new Response("Not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const calls = (fragment: string) =>
      fetchMock.mock.calls.filter(([input]) => String(input).includes(fragment)).length;
    return { fetchMock, calls };
  };

  it("lists all states in one filtered request per repository", async () => {
    const { fetchMock, calls } = stubBitbucket(() => jsonResponse({ values: [pullRequest(1)] }));

    await syncBitbucketReviewSessions(request);

    expect(calls("/pullrequests?")).toBe(1);
    const listUrl = new URL(
      String(fetchMock.mock.calls.find(([input]) => String(input).includes("/pullrequests?"))![0])
    );
    expect(listUrl.searchParams.getAll("state")).toEqual(["OPEN", "MERGED", "DECLINED"]);
    expect(listUrl.searchParams.get("q")).toBe('updated_on >= "2026-06-15T00:00:00.000Z"');
    expect(listUrl.searchParams.get("fields")).toBe("+values.participants");
  });

  it("skips the activity of pull requests the user never acted on", async () => {
    const { calls } = stubBitbucket(() =>
      jsonResponse({
        values: [
          pullRequest(1, { participants: [{ user: bitbucketUser, role: "REVIEWER", participated_on: "2026-06-15T09:45:00.000Z" }] }),
          // Listed as reviewer but silent so far.
          pullRequest(2, { participants: [{ user: bitbucketUser, role: "REVIEWER", approved: false, state: null, participated_on: null }] }),
          // Someone else's review entirely.
          pullRequest(3, { participants: [{ user: otherUser, role: "REVIEWER", approved: true }] }),
          // My own pull request: always inspected, even with no participant entry.
          pullRequest(4, { author: bitbucketUser, participants: [] })
        ]
      })
    );

    const result = await syncBitbucketReviewSessions(request);

    expect(result.pullRequestCount).toBe(4);
    expect(calls("/pullrequests/1/activity")).toBe(1);
    expect(calls("/pullrequests/2/activity")).toBe(0);
    expect(calls("/pullrequests/3/activity")).toBe(0);
    expect(calls("/pullrequests/4/activity")).toBe(1);
    expect(calls("/pullrequests/4/commits")).toBe(1);
  });

  it("reuses details for pull requests that have not changed since the last sync", async () => {
    let updatedOn = "2026-06-15T12:00:00.000Z";
    const { fetchMock, calls } = stubBitbucket(() => jsonResponse({ values: [pullRequest(1, { updated_on: updatedOn })] }));

    const first = await syncBitbucketReviewSessions(request);
    const requestsAfterFirst = fetchMock.mock.calls.length;
    const second = await syncBitbucketReviewSessions(request);

    expect(second.sessions).toEqual(first.sessions);
    expect(calls("/activity")).toBe(1);
    // Repeat refresh: the current user plus one listing, nothing per pull request.
    expect(fetchMock.mock.calls.length - requestsAfterFirst).toBe(2);

    updatedOn = "2026-06-16T08:00:00.000Z";
    await syncBitbucketReviewSessions(request);

    expect(calls("/activity")).toBe(2);
  });

  it("falls back to the unfiltered listing when Bitbucket rejects the filter", async () => {
    const { calls } = stubBitbucket((url) =>
      url.includes("fields=")
        ? new Response(JSON.stringify({ error: { message: "Invalid query" } }), { status: 400 })
        : jsonResponse({ values: [pullRequest(1), pullRequest(2, { updated_on: "2026-06-01T00:00:00.000Z" })] })
    );

    const result = await syncBitbucketReviewSessions(request);

    expect(calls("/pullrequests?")).toBe(2);
    // The stale pull request is still cut off client-side.
    expect(result.pullRequestCount).toBe(1);
    expect(result.sessionCount).toBe(1);
  });

  it("retries a short rate-limit pause and then completes", async () => {
    let limited = true;
    const { calls } = stubBitbucket(() => {
      if (limited) {
        limited = false;
        return new Response("", { status: 429, headers: { "Retry-After": "0" } });
      }
      return jsonResponse({ values: [pullRequest(1)] });
    });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const result = await syncBitbucketReviewSessions(request);

    expect(calls("/pullrequests?")).toBe(2);
    expect(result.sessionCount).toBe(1);
  });

  it("reports an exhausted hourly limit instead of waiting it out", async () => {
    stubBitbucket(() => new Response("", { status: 429, headers: { "Retry-After": "1800" } }));

    await expect(syncBitbucketReviewSessions(request)).rejects.toThrow(/hourly API request limit/);
  });
});
