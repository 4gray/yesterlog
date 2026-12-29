import { useEffect, useRef } from "react";
import type {
  AppSettings,
  BitbucketReviewSyncResult,
  JiraActivitySyncResult,
  ReminderSchedulePayload,
  ReminderScheduleResult,
  SyncResult
} from "../../shared/types";
import { nativeApi } from "../api/native";

export interface AppLifecycleClient {
  scheduleReminder(payload: ReminderSchedulePayload): Promise<ReminderScheduleResult>;
}

interface UseAppLifecycleEffectsOptions {
  isDemo: boolean;
  isBooting: boolean;
  isConfigured: boolean;
  isBitbucketReady: boolean;
  settings: AppSettings;
  weekKey: string;
  skippedDates: string[];
  remainingWeekHours: number;
  todayDateKey: string;
  runSync: () => Promise<SyncResult | undefined>;
  runJiraActivitySync: () => Promise<JiraActivitySyncResult | undefined>;
  runReviewSync: () => Promise<BitbucketReviewSyncResult | undefined>;
  client?: AppLifecycleClient;
}

export const useAppLifecycleEffects = ({
  isDemo,
  isBooting,
  isConfigured,
  isBitbucketReady,
  settings,
  weekKey,
  skippedDates,
  remainingWeekHours,
  todayDateKey,
  runSync,
  runJiraActivitySync,
  runReviewSync,
  client = nativeApi
}: UseAppLifecycleEffectsOptions) => {
  const startupSyncCheckedRef = useRef(false);

  useEffect(() => {
    if (isDemo || isBooting || startupSyncCheckedRef.current) {
      return;
    }

    startupSyncCheckedRef.current = true;

    if (!isConfigured) {
      return;
    }

    // Independent reads: the week must not wait for activity or Bitbucket.
    void runSync();
    void runJiraActivitySync();
    if (isBitbucketReady) {
      void runReviewSync();
    }
  }, [isBitbucketReady, isBooting, isConfigured, isDemo, runJiraActivitySync, runReviewSync, runSync]);

  useEffect(() => {
    if (isDemo) {
      return;
    }

    void client
      .scheduleReminder({
        settings,
        weekKey,
        skippedDates,
        remainingWeekHours,
        todayDateKey
      })
      .then((result) => {
        if (result.reason === "unsupported" && result.message) {
          console.warn(result.message);
        }
      })
      .catch((error) => {
        console.warn("Unable to schedule reminder.", error);
      });
  }, [client, isDemo, remainingWeekHours, settings, skippedDates, todayDateKey, weekKey]);
};
