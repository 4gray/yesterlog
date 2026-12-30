import { platform } from "nsh";
import {
  createPairingKeys,
  openChannel,
  PAIRING_PATH,
  type ComputerReply,
  type PairingCode,
  type PhoneLogin,
  type PhoneMessage
} from "../../shared/phonePairing";

const ANSWER_MS = 4000;
const RETRY_MS = 1000;
/** Long enough to answer iOS's question about the local network, which fails requests until then. */
const FIND_MS = 25_000;

export type KeyAnswer = { login: PhoneLogin } | { attemptsLeft: number };

export interface Computer {
  tryKey(key: string): Promise<KeyAnswer>;
  report(ok: boolean): Promise<void>;
}

const device = () => (platform.os === "ios" ? "iPhone" : platform.os === "android" ? "Android phone" : "Phone");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Finds the computer that showed the code. It answers by showing the key. */
export const findComputer = async (code: PairingCode, isWanted: () => boolean = () => true): Promise<Computer> => {
  const own = await createPairingKeys();
  const channel = await openChannel("phone", own, code.computerKey);

  const send = async (address: string, message: PhoneMessage): Promise<ComputerReply> => {
    const response = await fetch(`http://${address}${PAIRING_PATH}`, {
      method: "POST",
      body: JSON.stringify({ from: own.publicKey, sealed: await channel.seal(message) }),
      signal: AbortSignal.timeout(ANSWER_MS)
    });
    if (!response.ok) throw new Error(`The computer answered ${response.status}.`);
    return channel.open<ComputerReply>(((await response.json()) as { sealed: string }).sealed);
  };

  const hello = (address: string) => send(address, { type: "hello", device: device() }).then(() => address);
  const until = Date.now() + FIND_MS;
  let address: string | undefined;
  while (!address && isWanted() && Date.now() < until) {
    address = await Promise.any(code.addresses.map(hello)).catch(() => undefined);
    if (!address) await pause(RETRY_MS);
  }
  if (!address) throw new Error("Your computer did not answer.");
  const found = address;

  return {
    async tryKey(key) {
      const message: PhoneMessage = { type: "key", key };
      // Once more if the answer got lost; the computer gives this phone the same one.
      const reply = await send(found, message).catch(() => send(found, message));
      if (reply.type === "login") return { login: reply.login };
      if (reply.type === "wrong-key") return { attemptsLeft: reply.attemptsLeft };
      throw new Error("The computer sent something unexpected.");
    },
    async report(ok) {
      // Only tells the computer what to show.
      await send(found, { type: "result", ok }).catch(() => undefined);
    }
  };
};
