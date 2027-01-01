import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getReleasedWhatsNew, isUnseenWhatsNew, WHATS_NEW } from "../domain/whatsNew";
import { readLocalPreference, writeLocalPreference } from "../utils/localPreference";

/** Version of the newest entry the user has closed (or started with). */
export const WHATS_NEW_SEEN_KEY = "yesterlog-whats-new-seen";

interface UseWhatsNewOptions {
  appVersion: string;
  isDemo: boolean;
  /** Demo deep link: start with the card or the dialog open. */
  demoOpen?: "card" | "all";
  isBooting: boolean;
  isConfigured: boolean;
}

/**
 * The card after an update and the dialog with all versions. The card shows once
 * per entry and stays until it is closed. A fresh install, which has no Jira
 * connection when it starts, counts the current entry as seen.
 */
export const useWhatsNew = ({ appVersion, isDemo, demoOpen, isBooting, isConfigured }: UseWhatsNewOptions) => {
  // The demo previews the entry that is being written for the next release.
  const releases = useMemo(() => (isDemo ? WHATS_NEW : getReleasedWhatsNew(appVersion)), [appVersion, isDemo]);
  const release = releases.at(0);
  const [isCardOpen, setIsCardOpen] = useState(isDemo && demoOpen === "card");
  const [isDialogOpen, setIsDialogOpen] = useState(isDemo && demoOpen === "all");
  const checkedRef = useRef(false);

  const markSeen = useCallback(() => {
    if (!isDemo && release) {
      writeLocalPreference(WHATS_NEW_SEEN_KEY, release.version);
    }
  }, [isDemo, release]);

  useEffect(() => {
    if (isDemo || isBooting || checkedRef.current || !release) {
      return;
    }
    checkedRef.current = true;
    if (!isConfigured) {
      markSeen();
    } else if (isUnseenWhatsNew(release, readLocalPreference(WHATS_NEW_SEEN_KEY))) {
      setIsCardOpen(true);
    }
  }, [isBooting, isConfigured, isDemo, markSeen, release]);

  const closeCard = useCallback(() => {
    setIsCardOpen(false);
    markSeen();
  }, [markSeen]);

  const openAll = useCallback(() => {
    closeCard();
    setIsDialogOpen(true);
  }, [closeCard]);

  const closeAll = useCallback(() => setIsDialogOpen(false), []);

  return { release, releases, isCardOpen, closeCard, isDialogOpen, openAll, closeAll };
};
