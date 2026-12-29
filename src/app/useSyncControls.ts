import { useCallback, useState } from "react";
import type { AppSettings, SyncResult } from "../../shared/types";
import { isBitbucketConfigured } from "../domain/bitbucketReview";
import { formatSyncTime } from "./appHelpers";
import { OFFLINE_LABEL, SYNCING_LABEL, type AppSyncState } from "./syncStatus";
import type { RunJiraSyncOptions } from "./useJiraSync";

export type { AppSyncState };

interface UseSyncControlsOptions {
  settings: AppSettings;
  syncResult?: SyncResult;
  /** Jira worklog sync in flight: the only stage the week itself waits for. */
  isSyncing: boolean;
  /** Browser connectivity; offline outranks every state except an in-flight sync. */
  isOnline?: boolean;
  runSync: (settings?: AppSettings, options?: RunJiraSyncOptions) => Promise<unknown>;
  refreshTickets?: (settings?: AppSettings) => Promise<unknown>;
  runJiraActivitySync: (settings?: AppSettings) => Promise<unknown>;
  runReviewSync: (settings?: AppSettings) => Promise<unknown>;
}

/**
 * `stale` (nothing synced yet) outranks `offline` on purpose: it describes
 * absent data, not connectivity, and callers branch on it to offer a first
 * sync. `offline` therefore only means "we have data but cannot refresh it".
 */
const resolveSyncState = (isAnySyncing: boolean, isOnline: boolean, syncResult?: SyncResult): AppSyncState => {
  if (isAnySyncing) {
    return "syncing";
  }
  if (!syncResult) {
    return "stale";
  }
  return isOnline ? "synced" : "offline";
};

export const useSyncControls = ({
  settings,
  syncResult,
  isSyncing,
  isOnline = true,
  runSync,
  refreshTickets,
  runJiraActivitySync,
  runReviewSync
}: UseSyncControlsOptions) => {
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  // Tickets, Jira activity and Bitbucket reviews refresh in the background and
  // surface their own results; the sync affordance only tracks the worklogs.
  const isAnySyncing = isManualSyncing || isSyncing;
  const syncState = resolveSyncState(isAnySyncing, isOnline, syncResult);
  // Wall-clock variant, for the sidebar and Reconstruct; the week toolbar shows
  // the elapsed variant via `resolveRelativeSyncLabel`.
  const syncLabel =
    syncState === "syncing" ? SYNCING_LABEL : syncState === "offline" ? OFFLINE_LABEL : formatSyncTime(syncResult);

  const startBackgroundRefresh = useCallback(() => {
    // Each stage coalesces repeated requests for the same week and settings
    // itself, so an impatient second click does not stack more API requests.
    const stages: Array<() => Promise<unknown> | undefined> = [
      () => refreshTickets?.(settings),
      () => runJiraActivitySync(settings),
      () => (isBitbucketConfigured(settings) ? runReviewSync(settings) : undefined)
    ];
    void Promise.allSettled(stages.map(async (stage) => stage())).then((outcomes) => {
      for (const outcome of outcomes) {
        if (outcome.status === "rejected") {
          console.error("Unable to finish a background refresh stage.", outcome.reason);
        }
      }
    });
  }, [refreshTickets, runJiraActivitySync, runReviewSync, settings]);

  const runManualSync = useCallback(
    async (mode: NonNullable<RunJiraSyncOptions["mode"]>) => {
      setIsManualSyncing(true);
      try {
        // The stages are independent reads, so none waits for another. Only the
        // worklog sync holds the visible "syncing" state.
        startBackgroundRefresh();
        await runSync(settings, { mode, queueAfterCurrent: true });
      } finally {
        setIsManualSyncing(false);
      }
    },
    [runSync, settings, startBackgroundRefresh]
  );

  /** Everyday refresh: only what changed in Jira since the last sync, when a baseline exists. */
  const handleSync = useCallback(() => runManualSync("auto"), [runManualSync]);
  /** Explicit rescan of the whole bulk-worklog window, for when the local ledger looks wrong. */
  const handleFullSync = useCallback(() => runManualSync("full"), [runManualSync]);

  return {
    handleSync,
    handleFullSync,
    syncLabel,
    syncState
  };
};
