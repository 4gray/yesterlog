import { useCallback, useEffect, useState } from "react";
import type { PhonePairingState } from "../../shared/phonePairing";
import { nativeApi } from "../api/native";
import { PHONE_APP_PUBLISHED } from "../domain/phoneApp";
import { readLocalPreference, writeLocalPreference } from "../utils/localPreference";

export const PHONE_HINT_DONE_KEY = "yesterlog-phone-hint-done";

interface UsePhoneHintOptions {
  isDemo: boolean;
  /** Demo deep link: show the hint. */
  demoOpen?: boolean;
  /** The user has logged time before: the hint waits for that. */
  hasLoggedTime: boolean;
  /** Something else is asking for attention, e.g. the What's new card. */
  isHeldBack: boolean;
  published?: boolean;
  client?: { onPhonePairingState(callback: (state: PhonePairingState) => void): () => void };
}

/** The sidebar hint about the phone app. It stays until it is closed or a phone connects, then never returns. */
export const usePhoneHint = ({
  isDemo,
  demoOpen = false,
  hasLoggedTime,
  isHeldBack,
  published = PHONE_APP_PUBLISHED,
  client = nativeApi
}: UsePhoneHintOptions) => {
  const [isDone, setIsDone] = useState(() =>
    isDemo ? !demoOpen : readLocalPreference(PHONE_HINT_DONE_KEY) === "1"
  );

  const dismiss = useCallback(() => {
    setIsDone(true);
    if (!isDemo) {
      writeLocalPreference(PHONE_HINT_DONE_KEY, "1");
    }
  }, [isDemo]);

  useEffect(() => {
    if (isDemo || isDone) {
      return undefined;
    }
    return client.onPhonePairingState((state) => {
      if (state.status === "connected") {
        dismiss();
      }
    });
  }, [client, dismiss, isDemo, isDone]);

  return { isVisible: !isDone && (isDemo || (published && hasLoggedTime)) && !isHeldBack, dismiss };
};
