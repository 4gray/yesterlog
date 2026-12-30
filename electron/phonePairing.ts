import { randomInt } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces, type NetworkInterfaceInfo } from "node:os";
import {
  createPairingKeys,
  formatPairingCode,
  openChannel,
  PAIRING_ATTEMPTS,
  PAIRING_KEY_ALPHABET,
  PAIRING_KEY_LENGTH,
  PAIRING_PATH,
  type ComputerReply,
  type PhoneLogin,
  type PhoneMessage,
  type PhonePairingStart,
  type PhonePairingState
} from "../shared/phonePairing";

const PAIRING_MS = 5 * 60_000;
const MAX_BODY = 4096;

const rank = (address: string) =>
  /^192\.168\./.test(address) ? 0 : /^10\./.test(address) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(address) ? 2 : 3;

/** This computer's IPv4 addresses, home and office networks first. */
export const localAddresses = (interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = networkInterfaces()) =>
  Object.values(interfaces)
    .flatMap((list) => list ?? [])
    .filter(({ family, internal, address }) => family === "IPv4" && !internal && !address.startsWith("169.254."))
    .map(({ address }) => address)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 4);

const createKey = () =>
  Array.from({ length: PAIRING_KEY_LENGTH }, () => PAIRING_KEY_ALPHABET[randomInt(PAIRING_KEY_ALPHABET.length)]).join("");

const readBody = async (request: IncomingMessage) => {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY) throw new Error("Too long");
  }
  return body;
};

export interface PhonePairing extends PhonePairingStart {
  stop(): void;
}

interface PairingOptions {
  addresses?: string[];
  lifetimeMs?: number;
}

/**
 * Listens on the local network for one phone, only while Settings shows the
 * code. Closes itself after five minutes, five wrong keys or one phone.
 */
export const startPhonePairing = async (
  login: PhoneLogin,
  onState: (state: PhonePairingState) => void,
  { addresses = localAddresses(), lifetimeMs = PAIRING_MS }: PairingOptions = {}
): Promise<PhonePairing> => {
  if (!addresses.length) throw new Error("This computer is not on a network. Join the Wi-Fi your phone uses and try again.");

  const keys = await createPairingKeys();
  const key = createKey();
  let attemptsLeft = PAIRING_ATTEMPTS;
  let device = "";
  /** The one phone that typed the right key. It may ask again if the answer got lost. */
  let accepted: string | undefined;
  let isOpen = true;

  const stop = () => {
    isOpen = false;
    clearTimeout(timer);
    server.close();
  };
  const finish = (state: PhonePairingState) => {
    stop();
    onState(state);
  };

  const answer = (phoneKey: string, message: PhoneMessage): ComputerReply | undefined => {
    if (accepted && accepted !== phoneKey) return undefined;
    if (message.type === "hello") {
      if (!accepted) {
        device = String(message.device).slice(0, 40) || "Phone";
        onState({ status: "key", key, device });
      }
      return { type: "ready" };
    }
    if (message.type === "key") {
      if (!accepted && message.key !== key) {
        attemptsLeft -= 1;
        if (attemptsLeft === 0) finish({ status: "blocked" });
        return { type: "wrong-key", attemptsLeft };
      }
      if (!accepted) {
        accepted = phoneKey;
        onState({ status: "sent", device });
      }
      return { type: "login", login };
    }
    if (message.type === "result" && accepted) {
      finish({ status: message.ok ? "connected" : "rejected", device });
      return { type: "ready" };
    }
    return undefined;
  };

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    const refuse = (status: number) => response.writeHead(status, { Connection: "close" }).end();
    if (!isOpen || request.method !== "POST" || request.url !== PAIRING_PATH) return refuse(404);
    try {
      const { from, sealed } = JSON.parse(await readBody(request)) as { from: string; sealed: string };
      const channel = await openChannel("computer", keys, from);
      const message = await channel.open<PhoneMessage>(sealed);
      // Checked again: another request may have ended the pairing while this one was read.
      const reply = isOpen ? answer(from, message) : undefined;
      if (!reply) return refuse(409);
      const body = JSON.stringify({ sealed: await channel.seal(reply) });
      response.writeHead(200, { "Content-Type": "application/json", Connection: "close" }).end(body);
    } catch {
      // Not from a phone that scanned this code. Does not count as a wrong key.
      refuse(400);
    }
  };

  const server = createServer({ requestTimeout: 10_000, headersTimeout: 10_000 }, (request, response) => {
    void handle(request, response);
  });
  server.maxConnections = 16;
  // A login already sent stays "sent": the phone just never said what Jira answered.
  const timer = setTimeout(() => (accepted ? stop() : finish({ status: "expired" })), lifetimeMs);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "0.0.0.0", resolve);
  }).catch((error) => {
    stop();
    throw error;
  });
  const { port } = server.address() as AddressInfo;

  onState({ status: "scan" });
  return {
    code: formatPairingCode({ computerKey: keys.publicKey, addresses: addresses.map((address) => `${address}:${port}`) }),
    expiresAt: Date.now() + lifetimeMs,
    stop
  };
};
