import { afterEach, describe, expect, it } from "vitest";
import {
  createPairingKeys,
  openChannel,
  parsePairingCode,
  PAIRING_PATH,
  type ComputerReply,
  type PhoneLogin,
  type PhoneMessage,
  type PhonePairingState
} from "../shared/phonePairing";
import { localAddresses, startPhonePairing, type PhonePairing } from "./phonePairing";

const login: PhoneLogin = {
  site: "https://example.atlassian.net",
  email: "me@example.com",
  token: "secret-token",
  weeklyTargetHours: 40,
  workingDays: [1, 2, 3, 4, 5]
};

let pairing: PhonePairing | undefined;
afterEach(() => pairing?.stop());

const begin = async (lifetimeMs?: number) => {
  const states: PhonePairingState[] = [];
  pairing = await startPhonePairing(login, (state) => states.push(state), { addresses: ["127.0.0.1"], lifetimeMs });
  return { code: pairing.code, states };
};

const scan = async (code: string) => {
  const { computerKey, addresses } = parsePairingCode(code)!;
  const own = await createPairingKeys();
  const channel = await openChannel("phone", own, computerKey);
  const post = (body: string) => fetch(`http://${addresses[0]}${PAIRING_PATH}`, { method: "POST", body });
  const send = async (message: PhoneMessage): Promise<ComputerReply | number> => {
    const response = await post(JSON.stringify({ from: own.publicKey, sealed: await channel.seal(message) }));
    return response.ok ? channel.open<ComputerReply>(((await response.json()) as { sealed: string }).sealed) : response.status;
  };
  return { send, post, own };
};

const keyIn = (states: PhonePairingState[]) => {
  const state = states.at(-1);
  if (state?.status !== "key") throw new Error("no key shown");
  return state.key;
};

describe("startPhonePairing", () => {
  it("shows the key once a phone scanned, and hands over the login for it", async () => {
    const { code, states } = await begin();
    expect(code).not.toContain("secret-token");
    expect(states).toEqual([{ status: "scan" }]);

    const phone = await scan(code);
    expect(await phone.send({ type: "hello", device: "iPhone" })).toEqual({ type: "ready" });
    const key = keyIn(states);
    expect(key).toMatch(/^[2-9A-Z]{4}$/);
    expect(code).not.toContain(key);

    expect(await phone.send({ type: "key", key })).toEqual({ type: "login", login });
    // The answer got lost: the same phone may ask again, another may not.
    expect(await phone.send({ type: "key", key })).toEqual({ type: "login", login });
    expect(await (await scan(code)).send({ type: "key", key })).toBe(409);

    await phone.send({ type: "result", ok: true });
    expect(states.map(({ status }) => status)).toEqual(["scan", "key", "sent", "connected"]);
    await expect(phone.send({ type: "key", key })).rejects.toThrow();
  });

  it("closes after five wrong keys", async () => {
    const { code, states } = await begin();
    const phone = await scan(code);
    await phone.send({ type: "hello", device: "iPhone" });
    const key = keyIn(states);
    for (const attemptsLeft of [4, 3, 2, 1, 0]) {
      expect(await phone.send({ type: "key", key: "0000" })).toEqual({ type: "wrong-key", attemptsLeft });
    }
    expect(states.at(-1)).toEqual({ status: "blocked" });
    await expect(phone.send({ type: "key", key })).rejects.toThrow();
  });

  it("ignores whoever did not scan this code", async () => {
    const { code, states } = await begin();
    const phone = await scan(code);
    const stranger = await createPairingKeys();
    const channel = await openChannel("phone", stranger, phone.own.publicKey);
    const sealed = await channel.seal({ type: "hello", device: "Stranger" });
    expect((await phone.post(JSON.stringify({ from: stranger.publicKey, sealed }))).status).toBe(400);
    expect((await phone.post("not json")).status).toBe(400);
    expect((await phone.post("x".repeat(10_000))).status).toBe(400);
    expect(states).toEqual([{ status: "scan" }]);
  });

  it("closes when its time is up", async () => {
    const { code, states } = await begin(20);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(states.at(-1)).toEqual({ status: "expired" });
    await expect((await scan(code)).send({ type: "hello", device: "iPhone" })).rejects.toThrow();
  });

  it("needs a network", async () => {
    await expect(startPhonePairing(login, () => undefined, { addresses: [] })).rejects.toThrow("not on a network");
  });
});

describe("localAddresses", () => {
  const address = (value: string, extra = {}) => ({ address: value, family: "IPv4", internal: false, ...extra }) as never;
  it("puts home and office networks first and leaves out loopback", () => {
    expect(
      localAddresses({
        lo: [address("127.0.0.1", { internal: true })],
        utun3: [address("100.80.1.2")],
        bridge: [address("172.17.0.1"), address("169.254.3.4")],
        en0: [address("fe80::1", { family: "IPv6" }), address("192.168.1.20")]
      })
    ).toEqual(["192.168.1.20", "172.17.0.1", "100.80.1.2"]);
  });
});

describe("parsePairingCode", () => {
  const key = "a".repeat(43);
  it("reads only its own codes", () => {
    expect(parsePairingCode(`yesterlog://pair?v=1&k=${key}&a=10.0.0.2:5000`)).toEqual({ computerKey: key, addresses: ["10.0.0.2:5000"] });
    for (const other of ["https://example.com", `yesterlog://pair?v=2&k=${key}&a=10.0.0.2:5000`, `yesterlog://pair?v=1&k=${key}&a=evil.example:80`, `yesterlog://pair?v=1&k=short&a=10.0.0.2:5000`]) {
      expect(parsePairingCode(other)).toBeUndefined();
    }
  });
});
