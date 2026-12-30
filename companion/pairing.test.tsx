import { expect, open, test } from "nsh/test";
import type { StubRequest } from "nsh/test";
import { createPairingKeys, formatPairingCode, openChannel, type ComputerReply, type PhoneMessage } from "../shared/phonePairing";

const site = "https://example.atlassian.net/rest/api/3";
const now = new Date("2026-06-17T18:40:00Z");
const login = { site: "https://example.atlassian.net", email: "me@example.com", token: "secret-token", weeklyTargetHours: 30, workingDays: [1, 2, 3, 4, 5] };

/** Stands in for the desktop app, with the messages of electron/phonePairing.ts. */
const fakeComputer = async ({ key = "K7QF", isTokenGood = true, isThere = true } = {}) => {
  const keys = await createPairingKeys();
  const heard: PhoneMessage[] = [];
  let attemptsLeft = 5;
  const reply = (message: PhoneMessage): ComputerReply => {
    if (message.type !== "key") return { type: "ready" };
    if (message.key === key) return { type: "login", login: { ...login, workingDays: [1, 2, 3, 4, 5] } };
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
      [`GET ${site}/myself`]: isTokenGood ? { body: { accountId: "me", displayName: "Me" } } : { status: 401, body: {} },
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
