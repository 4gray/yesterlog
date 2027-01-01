import { expect, open, test } from "nsh/test";
import type { StubRequest } from "nsh/test";
import { createPairingKeys, formatPairingCode, openChannel, type ComputerReply, type PhoneBitbucket, type PhoneMessage } from "../shared/phonePairing";

const site = "https://example.atlassian.net/rest/api/3";
const now = new Date("2026-06-17T18:40:00Z");
const login = { site: "https://example.atlassian.net", email: "me@example.com", token: "secret-token", weeklyTargetHours: 30, workingDays: [1, 2, 3, 4, 5] };

/** Stands in for the desktop app, with the messages of electron/phonePairing.ts. */
const fakeComputer = async ({ key = "K7QF", isTokenGood = true, isSiteGood = true, isThere = true, bitbucket = undefined as PhoneBitbucket | undefined } = {}) => {
  const keys = await createPairingKeys();
  const heard: PhoneMessage[] = [];
  let attemptsLeft = 5;
  const reply = (message: PhoneMessage): ComputerReply => {
    if (message.type !== "key") return { type: "ready" };
    if (message.key === key) return { type: "login", login: { ...login, workingDays: [1, 2, 3, 4, 5], bitbucket } };
    attemptsLeft -= 1;
    return { type: "wrong-key", attemptsLeft };
  };
  return {
    heard,
    link: formatPairingCode({ computerKey: keys.publicKey, addresses: ["192.168.1.20:5000", "10.0.0.4:5000"] }),
    network: {
      "POST http://192.168.1.20:5000/pair": async (request: StubRequest) => {
        if (!isThere) return { error: "no route" };
        const { from, sealed } = JSON.parse(request.body!);
        const channel = await openChannel("computer", keys, from);
        const message = await channel.open<PhoneMessage>(sealed);
        heard.push(message);
        return { body: { sealed: await channel.seal(reply(message)) } };
      },
      "POST http://10.0.0.4:5000/pair": { error: "no route" },
      [`GET ${site}/myself`]: !isSiteGood ? { status: 404, body: {} } : isTokenGood ? { body: { accountId: "me", displayName: "Me" } } : { status: 401, body: {} },
      [`GET ${site}/*`]: { body: { values: [], worklogs: [], comments: [], issues: [], total: 0, lastPage: true } },
      [`POST ${site}/*`]: { body: [] }
    }
  };
};

const scan = async (computer: Awaited<ReturnType<typeof fakeComputer>>) => {
  const app = await open("./App.tsx", { clock: { time: now }, network: computer.network });
  await app.openWithUrl(computer.link);
  await app.clock!.runFor(500);
  return app;
};

test("the scanned code and the key sign the phone in", async () => {
  const computer = await fakeComputer();
  const app = await scan(computer);
  expect(app.shows("text:Enter the key from your computer")).toBe(true);
  await app.type("id:key", "k7qf");
  await app.clock!.runFor(3000);
  expect(app.shows("text:of 6h")).toBe(true);
  expect(computer.heard.map(({ type }) => type)).toEqual(["hello", "key", "result"]);
  expect(computer.heard[2]).toEqual({ type: "result", ok: true });
  expect(JSON.stringify(app.storage()).includes("secret-token")).toBe(false);
});

test("a wrong key can be typed again, five times", async () => {
  const app = await scan(await fakeComputer());
  await app.type("id:key", "AAAA");
  await app.clock!.runFor(500);
  expect(app.texts("id:problem")).toEqual(["That is not the key. 4 tries left."]);
  for (let round = 0; round < 4; round += 1) {
    await app.type("id:key", "BBBB");
    await app.clock!.runFor(500);
  }
  expect(app.shows("text:Not connected")).toBe(true);
  expect(app.shows("text:/^Five wrong keys/")).toBe(true);
});

test("a token Jira refuses is reported to the computer", async () => {
  const computer = await fakeComputer({ isTokenGood: false });
  const app = await scan(computer);
  await app.type("id:key", "K7QF");
  await app.clock!.runFor(3000);
  expect(app.shows("text:Not connected")).toBe(true);
  expect(computer.heard.at(-1)).toEqual({ type: "result", ok: false });
});

test("a site without a Jira is named and reported to the computer", async () => {
  const computer = await fakeComputer({ isSiteGood: false });
  const app = await scan(computer);
  await app.type("id:key", "K7QF");
  await app.clock!.runFor(3000);
  expect(app.shows("text:There is no Jira at example.atlassian.net. Check the address.")).toBe(true);
  expect(computer.heard.at(-1)).toEqual({ type: "result", ok: false });
});

test("without a connection to Jira the received login can be tried again", async () => {
  const computer = await fakeComputer();
  let isOnline = false;
  const me = computer.network[`GET ${site}/myself`];
  const app = await scan({ ...computer, network: { ...computer.network, [`GET ${site}/myself`]: () => (isOnline ? me : { error: "no route" }) } } as never);
  await app.type("id:key", "K7QF");
  await app.clock!.runFor(10_000);
  expect(app.shows("text:Not connected")).toBe(true);
  expect(computer.heard.map(({ type }) => type)).toEqual(["hello", "key"]);
  isOnline = true;
  await app.press("text:Try again");
  await app.clock!.runFor(3000);
  expect(app.shows("text:of 6h")).toBe(true);
  expect(computer.heard.at(-1)).toEqual({ type: "result", ok: true });
});

test("a computer that does not answer is given time, then explained", async () => {
  const app = await scan(await fakeComputer({ isThere: false }));
  expect(app.shows("text:Looking for your computer")).toBe(true);
  await app.clock!.runFor(30_000);
  expect(app.shows("text:/^Your computer did not answer/")).toBe(true);
  expect(app.shows("text:Try again")).toBe(true);
});

test("a link that is not a pairing code opens nothing", async () => {
  const app = await open("./App.tsx", { clock: { time: now } });
  await app.openWithUrl("yesterlog://pair?v=1&k=short&a=evil.example:80");
  expect(app.shows("text:Find a ticket")).toBe(true);
});

const bitbucket = { email: "me@example.com", token: "bitbucket-token", workspace: "team", repositories: "web" };
const api = "https://api.bitbucket.org/2.0";
const author = { account_id: "me" };

/** One open pull request of mine with two commits this morning. */
const fakeBitbucket = () => ({
  [`GET ${api}/user`]: { body: author },
  [`GET ${api}/repositories/team/web`]: { body: { slug: "web", name: "Web" } },
  [`GET ${api}/repositories/team/web/pullrequests?*`]: {
    body: { values: [{ id: 7, title: "WEB-88 Tighten spacing", state: "OPEN", updated_on: "2026-06-17T11:00:00Z", author, source: { branch: { name: "WEB-88" } } }] }
  },
  [`GET ${api}/repositories/team/web/pullrequests/7/activity*`]: { body: { values: [] } },
  [`GET ${api}/repositories/team/web/pullrequests/7/commits*`]: {
    body: {
      values: [
        { hash: "b2", date: "2026-06-17T10:30:00Z", message: "WEB-88 Align the cards", author: { user: author } },
        { hash: "a1", date: "2026-06-17T09:00:00Z", message: "WEB-88 Use the new spacing", author: { user: author } }
      ]
    }
  }
});

const pairWith = async (stubs: object) => {
  const computer = await fakeComputer({ bitbucket });
  const app = await scan({ ...computer, network: { ...computer.network, ...stubs } } as never);
  await app.type("id:key", "K7QF");
  await app.clock!.runFor(3000);
  return app;
};

test("with Bitbucket handed over, commits become a suggestion", async () => {
  const app = await pairWith(fakeBitbucket());
  expect(app.shows("text:WEB-88")).toBe(true);
  expect(app.shows("text:/2 commits/")).toBe(true);
  expect(JSON.stringify(app.storage()).includes("bitbucket-token")).toBe(false);
  await app.press("label:Settings");
  expect(app.texts("id:bitbucket")).toEqual(["Commits and reviews from Bitbucket (team) become suggestions."]);
});

test("a token Bitbucket refuses is explained and leaves Jira alone", async () => {
  const app = await pairWith({ [`GET ${api}/*`]: { status: 401, body: {} } });
  expect(app.shows("text:of 6h")).toBe(true);
  expect(app.shows("text:/^Nothing right now/")).toBe(true);
  await app.press("label:Settings");
  expect(app.texts("id:bitbucket")[0].startsWith("Bitbucket did not accept the token.")).toBe(true);
});

test("a Bitbucket that hangs does not hold up the day", async () => {
  const app = await pairWith({ [`GET ${api}/*`]: { body: {}, delay: 60_000 } });
  expect(app.shows("text:of 6h")).toBe(true);
  expect(app.shows("text:Looking in Jira and Bitbucket…")).toBe(true);
  await app.clock!.runFor(12_000);
  expect(app.shows("text:/^Nothing right now/")).toBe(true);
});
