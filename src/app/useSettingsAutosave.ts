import { useCallback, useEffect, useRef, useState } from "react";
import type { AppSettings } from "../../shared/types";

export const SETTINGS_AUTOSAVE_DELAY_MS = 700;

interface UseSettingsAutosaveOptions {
  isBooting: boolean;
  setSettingsDraft: (settings: AppSettings) => void;
  /** Cleans, persists and applies a draft; resolves with the cleaned settings. */
  commitSettings: (draft: AppSettings) => Promise<AppSettings>;
  onError: (message: string) => void;
  delayMs?: number;
}

/**
 * Settings save themselves: every edit goes through `editDraft`, and the
 * latest draft is committed after a short pause in typing. The draft the user
 * is typing into is left as typed (no trimming under the cursor); `flush`
 * commits anything pending immediately and hands back the cleaned settings so
 * the caller can replace the draft once the user has left Settings.
 */
export const useSettingsAutosave = ({
  isBooting,
  setSettingsDraft,
  commitSettings,
  onError,
  delayMs = SETTINGS_AUTOSAVE_DELAY_MS
}: UseSettingsAutosaveOptions) => {
  const [pendingDraft, setPendingDraft] = useState<AppSettings>();
  const pendingRef = useRef<AppSettings | undefined>(undefined);
  const commitRef = useRef(commitSettings);
  commitRef.current = commitSettings;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const commitPending = useCallback(async (): Promise<AppSettings | undefined> => {
    const draft = pendingRef.current;
    if (!draft) return undefined;
    pendingRef.current = undefined;
    setPendingDraft(undefined);
    try {
      return await commitRef.current(draft);
    } catch {
      onErrorRef.current("Unable to save settings.");
      return undefined;
    }
  }, []);

  const editDraft = useCallback(
    (next: AppSettings) => {
      setSettingsDraft(next);
      if (isBooting) return;
      pendingRef.current = next;
      setPendingDraft(next);
    },
    [isBooting, setSettingsDraft]
  );

  useEffect(() => {
    if (!pendingDraft) return;
    const timer = window.setTimeout(() => void commitPending(), delayMs);
    return () => window.clearTimeout(timer);
  }, [commitPending, delayMs, pendingDraft]);

  return {
    editDraft,
    flush: commitPending,
    isSaving: pendingDraft !== undefined
  };
};
