/** ext/companion-vault, linked on iOS and Android only (nsh.json). */
declare module "companion-vault" {
  export const Vault: {
    read(): Promise<string | null | undefined>;
    write(text: string): Promise<void>;
    clear(): Promise<void>;
  };
  export const Widget: {
    read(): Promise<string | null | undefined>;
    write(day: string, login: string): Promise<void>;
  };
}
