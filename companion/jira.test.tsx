import { expect, open, test } from "nsh/test";
import type { StubRequest } from "nsh/test";

const site = "https://example.atlassian.net/rest/api/3";
const started = "2026-06-17T10:00:00.000+0000";
const now = new Date("2026-06-17T18:40:00Z");

/** A small Jira: one ticket, worklogs by POST, and a switch that swallows answers. */
const fakeJira = () => {
  const worklogs: Record<string, unknown>[] = [];
  const author = { accountId: "me", displayName: "Me" };
  const issue = { id: "1", key: "WEB-88", fields: { summary: "Tighten dashboard spacing", project: { key: "WEB", name: "Web" }, status: { name: "In progress", statusCategory: { key: "indeterminate" } } } };
  const state = { loseAnswers: false, jql: [] as string[] };
  const page = () => ({ body: { startAt: 0, maxResults: 100, total: worklogs.length, worklogs } });
  const list = `${site}/issue/WEB-88/worklog`;
  return {
    worklogs,
    state,
    seed: (seconds: number) => worklogs.push({ id: "500", issueId: "1", author, started, timeSpentSeconds: seconds, created: started, updated: started }),
    network: {
      [`GET ${site}/myself`]: { body: { accountId: "me", displayName: "Me" } },
      [`GET ${site}/search/jql*`]: (request: StubRequest) => {
        state.jql.push(decodeURIComponent(request.url).replace(/\+/g, " "));
        return { body: { issues: [issue], isLast: true } };
      },
      [`GET ${list}*`]: page,
      [`POST ${list}*`]: (request: StubRequest) => {
        const id = String(1000 + worklogs.length);
        worklogs.push({ id, issueId: "1", author, created: started, updated: started, ...JSON.parse(request.body!) });
        return state.loseAnswers ? { error: "connection lost" } : { status: 201, body: { id } };
      },
      [`PUT ${list}/500*`]: (request: StubRequest) => {
        Object.assign(worklogs[0], JSON.parse(request.body!));
        return { body: { id: "500" } };
      },
      [`GET ${site}/*`]: { body: { values: [], worklogs: [], comments: [], issues: [], total: 0, lastPage: true } },
      [`POST ${site}/*`]: { body: [] }
    }
  };
};

const connect = async (jira: ReturnType<typeof fakeJira>) => {
  const app = await open("./App.tsx", { clock: { time: now }, network: jira.network });
  await app.press("label:Settings");
  await app.press("text:Enter Jira details by hand");
  await app.type("label:Jira site", "example.atlassian.net");
  await app.type("label:Email", "me@example.com");
  await app.type("label:API token", "secret-token");
  await app.press("text:Connect");
  await app.clock!.runFor(3000);
  return app;
};

test("the desktop's Jira client runs on the phone and the token is not stored", async () => {
  const jira = fakeJira();
  jira.seed(3600);
  const app = await connect(jira);
  expect(app.texts("id:logged")).toEqual(["1h"]);
  expect(JSON.stringify(app.storage()).includes("secret-token")).toBe(false);
});

test("a send whose answer was lost ends up in Jira once", async () => {
  const jira = fakeJira();
  const app = await connect(jira);
  jira.state.loseAnswers = true;
  await app.press("text:Find a ticket");
  await app.type("id:query", "45m 88");
  await app.press("id:log:WEB-88");
  await app.clock!.runFor(2000);
  expect(jira.worklogs.length).toBe(1);
  await app.press("role:button[Done]");
  expect(app.shows("text:1 entry is waiting for a connection")).toBe(true);
  jira.state.loseAnswers = false;
  await app.clock!.runFor(31_000);
  expect(app.shows("text:1 entry is waiting for a connection")).toBe(false);
  expect(jira.worklogs.length).toBe(1);
  expect(app.texts("id:logged")).toEqual(["45m"]);
});

test("the search asks Jira for beginnings of words", async () => {
  const jira = fakeJira();
  const app = await connect(jira);
  await app.press("text:Find a ticket");
  await app.type("id:query", "spac");
  await app.clock!.runFor(1000);
  expect(jira.state.jql.some((url) => url.includes('summary ~ "spac*"'))).toBe(true);
});

test("an entry changed on the computer meanwhile is not overwritten", async () => {
  const jira = fakeJira();
  jira.seed(3600);
  const app = await connect(jira);
  await app.press("text:Tighten dashboard spacing");
  jira.worklogs[0].timeSpentSeconds = 7200;
  await app.press("text:30m");
  await app.press("id:save");
  await app.clock!.runFor(500);
  expect(app.shows("text:/^Changed in Jira meanwhile: 2h/")).toBe(true);
  expect(jira.worklogs[0].timeSpentSeconds).toBe(7200);
  await app.press("text:Use Jira's");
  await app.clock!.runFor(500);
  expect(app.texts("id:logged")).toEqual(["2h"]);
});
