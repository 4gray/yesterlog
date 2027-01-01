import { platform, Storage } from "nsh";
import type { SavedLogin } from "./jira";

/** The system's store for secrets. */
export interface Keychain {
  read(): Promise<string | null | undefined>;
  write(text: string): Promise<void>;
  clear(): Promise<void>;
}

const MARK = "has-login";

export const createVault = (keychain: Keychain, marks: Pick<typeof Storage, "getItem" | "setItem" | "removeItem"> = Storage) => ({
  async read(): Promise<SavedLogin | undefined> {
    // The Keychain outlives a deleted app: a fresh install starts signed out.
    if (!(await marks.getItem(MARK))) {
      await keychain.clear();
      return undefined;
    }
    const text = await keychain.read();
    return text ? (JSON.parse(text) as SavedLogin) : undefined;
  },
  async write(login: SavedLogin) {
    await keychain.write(JSON.stringify(login));
    await marks.setItem(MARK, "1");
    return true;
  },
  async clear() {
    await marks.removeItem(MARK);
    await keychain.clear();
  }
});

/** iOS keeps the login in the Keychain, Android under a Keystore key. A browser has neither. */
export const hasVault = platform.os === "ios" || platform.os === "android";

/** Without a vault the login lives in memory and the app asks again after a restart. */
export const openVault = async () => {
  if (!hasVault) return undefined;
  try {
    return createVault((await import("companion-vault")).Vault);
  } catch (error) {
    console.warn("no store for the login", error);
    return undefined;
  }
};
