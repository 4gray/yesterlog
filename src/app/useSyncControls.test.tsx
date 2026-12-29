// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppSettings, SyncResult } from "../../shared/types";
import { useSyncControls } from "./useSyncControls";
import type { RunJiraSyncOptions } from "./useJiraSync";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settings: AppSettings = {
  jiraBaseUrl: "https://example.atlassian.net",
  jiraEmail: "person@example.com",
  jiraApiToken: "token",
  bitbucketEmail: "reviewer@example.com",
  bitbucketApiToken: "bb-token",
  bitbucketWorkspace: "yesterlog",
  bitbucketRepositories: "app",
  bitbucketReviewBucketIssueKey: "REV-1",
  weeklyTargetHours: 40,
  workingDays: [1, 2, 3, 4, 5],
  reminderTime: "16:30",
  remindersEnabled: true,
  aiEnabled: false,
  ollamaEndpoint: "http://localhost:11434",
  ollamaModel: "llama3.1:8b",
};

const jiraOnlySettings: AppSettings = {
  ...settings,
  bitbucketEmail: "",
  bitbucketApiToken: "",
  bitbucketWorkspace: "",
  bitbucketRepositories: "",
  bitbucketReviewBucketIssueKey: ""
};

const syncResult: SyncResult = {
  weekKey: "2026-06-15",
  weekStartISO: "2026-06-15T00:00:00.000Z",
  weekEndExclusiveISO: "2026-06-22T00:00:00.000Z",
  syncedAt: "2026-06-17T12:00:00.000Z",
  accountId: "account-1",
  displayName: "Person Example",
  trackedSeconds: 0,
  issueCount: 0,
  worklogCount: 0,
  daySummaries: {}
};

type SyncControlsApi = ReturnType<typeof useSyncControls>;

let container: HTMLDivElement;
let root: Root;
let api: SyncControlsApi | undefined;
let runSync: ReturnType<typeof vi.fn<(settings?: AppSettings, options?: RunJiraSyncOptions) => Promise<void>>>;
let refreshTickets: ReturnType<typeof vi.fn<(settings?: AppSettings) => Promise<void>>>;
let runJiraActivitySync: ReturnType<typeof vi.fn<(settings?: AppSettings) => Promise<void>>>;
let runReviewSync: ReturnType<typeof vi.fn<(settings?: AppSettings) => Promise<void>>>;

interface HarnessProps {
  currentSettings?: AppSettings;
  currentSyncResult?: SyncResult;
  isSyncing?: boolean;
  isOnline?: boolean;
}

function Harness({
  currentSettings = settings,
  currentSyncResult,
  isSyncing = false,
  isOnline = true
}: HarnessProps) {
  api = useSyncControls({
    settings: currentSettings,
    syncResult: currentSyncResult,
    isSyncing,
    isOnline,
    runSync,
    refreshTickets,
    runJiraActivitySync,
    runReviewSync
  });
  return null;
}

const getApi = () => {
  if (!api) {
    throw new Error("Sync controls hook was not rendered.");
  }
  return api;
};

const renderHarness = (props: HarnessProps = {}) => {
  act(() => {
    root.render(<Harness {...props} />);
  });
};

beforeEach(() => {
  api = undefined;
  runSync = vi.fn(async () => undefined);
  refreshTickets = vi.fn(async () => undefined);
  runJiraActivitySync = vi.fn(async () => undefined);
  runReviewSync = vi.fn(async () => undefined);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("useSyncControls", () => {
  it("reports offline only when there is data it cannot refresh", () => {
    renderHarness({ currentSyncResult: syncResult, isOnline: false });

    expect(getApi().syncState).toBe("offline");
    expect(getApi().syncLabel).toBe("OFFLINE");
  });

  it("keeps never-synced as stale even while offline", () => {
    // `stale` drives the "sync for the first time" affordances; connectivity
    // must not mask the fact that there is no data at all.
    renderHarness({ isOnline: false });

    expect(getApi().syncState).toBe("stale");
    expect(getApi().syncLabel).toBe("NOT SYNCED");
  });

  it("lets an in-flight sync outrank offline", () => {
    renderHarness({ currentSyncResult: syncResult, isOnline: false, isSyncing: true });

    expect(getApi().syncState).toBe("syncing");
    expect(getApi().syncLabel).toBe("SYNCING…");
  });

  it("reports stale, synced, and syncing labels from current sync state", () => {
    renderHarness();

    expect(getApi().syncState).toBe("stale");
    expect(getApi().syncLabel).toBe("NOT SYNCED");

    renderHarness({ currentSyncResult: syncResult });

    expect(getApi().syncState).toBe("synced");
    expect(getApi().syncLabel).toMatch(/^SYNCED /);

    renderHarness({ isSyncing: true });

    expect(getApi().syncState).toBe("syncing");
    expect(getApi().syncLabel).toBe("SYNCING…");
  });

  it("refreshes only Jira changes and starts every stage without waiting for another", async () => {
    let finishWorklogs!: () => void;
    runSync.mockReturnValueOnce(new Promise<void>((resolve) => { finishWorklogs = resolve; }));
    renderHarness();

    let pending!: Promise<void>;
    await act(async () => {
      pending = getApi().handleSync();
    });

    // Worklogs are still in flight, yet the slower stages have already begun.
    expect(runSync).toHaveBeenCalledWith(settings, { mode: "auto", queueAfterCurrent: true });
    expect(refreshTickets).toHaveBeenCalledWith(settings);
    expect(runJiraActivitySync).toHaveBeenCalledWith(settings);
    expect(runReviewSync).toHaveBeenCalledWith(settings);
    expect(getApi().syncState).toBe("syncing");

    await act(async () => {
      finishWorklogs();
      await pending;
    });
  });

  it("stops showing syncing once worklogs are done even if Bitbucket is still running", async () => {
    runReviewSync.mockReturnValueOnce(new Promise<void>(() => undefined));
    renderHarness({ currentSyncResult: syncResult });

    await act(async () => {
      await getApi().handleSync();
    });

    expect(getApi().syncState).toBe("synced");
  });

  it("does not stack background stages when refreshed again before they finish", async () => {
    let finishReviews!: () => void;
    runReviewSync.mockReturnValueOnce(new Promise<void>((resolve) => { finishReviews = resolve; }));
    renderHarness();

    await act(async () => {
      await getApi().handleSync();
      await getApi().handleSync();
    });

    expect(runSync).toHaveBeenCalledTimes(2);
    expect(refreshTickets).toHaveBeenCalledTimes(1);
    expect(runJiraActivitySync).toHaveBeenCalledTimes(1);
    expect(runReviewSync).toHaveBeenCalledTimes(1);

    await act(async () => {
      finishReviews();
      await Promise.resolve();
    });
    await act(async () => {
      await getApi().handleSync();
    });

    expect(runReviewSync).toHaveBeenCalledTimes(2);
  });

  it("offers an explicit full rescan", async () => {
    renderHarness();

    await act(async () => {
      await getApi().handleFullSync();
    });

    expect(runSync).toHaveBeenCalledWith(settings, { mode: "full", queueAfterCurrent: true });
  });

  it("skips Bitbucket review sync when Bitbucket settings are incomplete", async () => {
    renderHarness({ currentSettings: jiraOnlySettings });

    await act(async () => {
      await getApi().handleSync();
    });

    expect(runSync).toHaveBeenCalledWith(jiraOnlySettings, { mode: "auto", queueAfterCurrent: true });
    expect(refreshTickets).toHaveBeenCalledWith(jiraOnlySettings);
    expect(runJiraActivitySync).toHaveBeenCalledTimes(1);
    expect(runReviewSync).not.toHaveBeenCalled();
  });

  it("keeps the other stages running when one of them rejects", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    runJiraActivitySync.mockRejectedValueOnce(new Error("Jira activity unavailable"));
    renderHarness();

    await act(async () => {
      await getApi().handleSync();
    });

    expect(runSync).toHaveBeenCalledTimes(1);
    expect(refreshTickets).toHaveBeenCalledTimes(1);
    expect(runReviewSync).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("surfaces a rejected worklog sync and clears the syncing state", async () => {
    runSync.mockRejectedValueOnce(new Error("Jira unavailable"));
    renderHarness({ currentSyncResult: syncResult });

    await act(async () => {
      await expect(getApi().handleSync()).rejects.toThrow("Jira unavailable");
    });

    expect(getApi().syncState).toBe("synced");
  });
});
