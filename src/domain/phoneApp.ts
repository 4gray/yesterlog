export interface PhoneAppLinks {
  /** A page that opens the store of the phone it is opened on; the QR code leads here. */
  download: string;
  appStore: string;
  googlePlay: string;
}

/**
 * Fill in with the release that ships after the phone app can be downloaded from
 * both stores. It shows the download step and the hint in the sidebar, and takes
 * Settings › Phone out of Labs.
 */
export const PHONE_APP_LINKS: PhoneAppLinks | undefined = undefined;

export const PHONE_APP_PUBLISHED = Boolean(PHONE_APP_LINKS);
