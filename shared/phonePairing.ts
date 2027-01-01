import type { WeekdayNumber } from "./types";

/**
 * How a phone gets the Jira login from this computer.
 *
 * The QR code holds the computer's address and a public key made for this one
 * pairing, never the token. The phone answers over the local network with a key
 * of its own, so both can seal their messages: listening on the Wi-Fi, even
 * with a photo of the code, is not enough to read them. The four characters shown on the
 * computer then prove that whoever scanned the code also sees the screen.
 */

export const PAIRING_SCHEME = "yesterlog";
export const PAIRING_PATH = "/pair";
export const PAIRING_KEY_LENGTH = 4;
/** No 0/O, 1/I/L or U/V: read from one screen, typed on another. */
export const PAIRING_KEY_ALPHABET = "23456789ABCDEFGHJKMNPQRSTWXYZ";
export const PAIRING_ATTEMPTS = 5;

/** Read-only access to Bitbucket, for suggestions from commits and reviews. */
export interface PhoneBitbucket {
  email: string;
  token: string;
  workspace: string;
  /** Slugs as typed in Settings, separated by commas or lines. */
  repositories: string;
}

export interface PhoneLogin {
  site: string;
  email: string;
  token: string;
  weeklyTargetHours: number;
  workingDays: WeekdayNumber[];
  /** Only when Bitbucket is connected on the computer and the user left it ticked. */
  bitbucket?: PhoneBitbucket;
}

export interface PairingCode {
  /** The computer's public key, base64url. */
  computerKey: string;
  /** `host:port` of every network the computer is on; the phone tries them all. */
  addresses: string[];
}

export type PhoneMessage =
  | { type: "hello"; device: string }
  | { type: "key"; key: string }
  /** Whether Jira accepted the login, so the computer can say so. */
  | { type: "result"; ok: boolean };

export type ComputerReply =
  | { type: "ready" }
  | { type: "login"; login: PhoneLogin }
  | { type: "wrong-key"; attemptsLeft: number };

/** What Settings shows while a pairing is open. */
export type PhonePairingState =
  | { status: "scan" }
  | { status: "key"; key: string; device: string }
  | { status: "sent"; device: string }
  | { status: "connected"; device: string }
  | { status: "rejected"; device: string }
  | { status: "blocked" }
  | { status: "expired" };

export interface PhonePairingStart {
  code: string;
  expiresAt: number;
}

export const formatPairingCode = ({ computerKey, addresses }: PairingCode) =>
  `${PAIRING_SCHEME}://pair?v=1&k=${computerKey}&a=${addresses.join(",")}`;

const ADDRESS = /^\d{1,3}(\.\d{1,3}){3}:\d{1,5}$/;

export const parsePairingCode = (text: string): PairingCode | undefined => {
  const query = text.trim().match(/^yesterlog:\/\/pair\/?\?(.+)$/i)?.[1];
  if (!query) return undefined;
  const params = new URLSearchParams(query);
  const computerKey = params.get("k") ?? "";
  const addresses = (params.get("a") ?? "").split(",").filter((address) => ADDRESS.test(address)).slice(0, 4);
  if (params.get("v") !== "1" || !/^[\w-]{43}$/.test(computerKey) || !addresses.length) return undefined;
  return { computerKey, addresses };
};

type Bytes = Uint8Array<ArrayBuffer>;
/** `CryptoKey`, named this way because the phone's runtime does not declare the type. */
type Key = Awaited<ReturnType<typeof crypto.subtle.importKey>>;
const CURVE = { name: "X25519" };
const encoder = new TextEncoder();

export const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromBase64Url = (text: string): Bytes =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (letter) => letter.charCodeAt(0));

export interface PairingKeys {
  publicKey: string;
  privateKey: Key;
}

export const createPairingKeys = async (): Promise<PairingKeys> => {
  const pair = (await crypto.subtle.generateKey(CURVE, true, ["deriveBits"])) as { publicKey: Key; privateKey: Key };
  const raw = await crypto.subtle.exportKey("raw", pair.publicKey);
  return { publicKey: toBase64Url(new Uint8Array(raw)), privateKey: pair.privateKey };
};

export interface Channel {
  seal(message: PhoneMessage | ComputerReply): Promise<string>;
  /** Rejects when the message was not sealed by the other side of this pairing. */
  open<T extends PhoneMessage | ComputerReply>(sealed: string): Promise<T>;
}

/** One key per direction, so a message cannot be played back to its sender. */
export const openChannel = async (side: "phone" | "computer", own: PairingKeys, otherPublicKey: string): Promise<Channel> => {
  const other = await crypto.subtle.importKey("raw", fromBase64Url(otherPublicKey), CURVE, true, []);
  const secret = await crypto.subtle.deriveBits({ ...CURVE, public: other }, own.privateKey, 256);
  const material = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  const publicKeys = side === "phone" ? own.publicKey + otherPublicKey : otherPublicKey + own.publicKey;
  const directionKey = async (from: "phone" | "computer") => {
    const bits = await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: encoder.encode(publicKeys), info: encoder.encode(`yesterlog pairing v1 from ${from}`) },
      material,
      256
    );
    return crypto.subtle.importKey("raw", bits, "AES-GCM", false, ["encrypt", "decrypt"]);
  };
  const [outgoing, incoming] = await Promise.all([directionKey(side), directionKey(side === "phone" ? "computer" : "phone")]);
  return {
    async seal(message) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, outgoing, encoder.encode(JSON.stringify(message))));
      const joined = new Uint8Array(iv.length + sealed.length);
      joined.set(iv);
      joined.set(sealed, iv.length);
      return toBase64Url(joined);
    },
    async open(sealed) {
      const bytes = fromBase64Url(sealed);
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, incoming, bytes.slice(12));
      return JSON.parse(new TextDecoder().decode(plain));
    }
  };
};
