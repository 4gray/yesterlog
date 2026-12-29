// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppSettings, JiraTicket, JiraWorklog, SyncResult, WorklogAllocationPreference } from "../../shared/types";
import type { RunJiraSync } from "./backgroundJiraRefresh";
import { useJiraWorklogs, type JiraWorklogPayload, type JiraWorklogsClient } from "./useJiraWorklogs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settings: AppSettings = {
  jiraBaseUrl: "https://example.atlassian.net",
  jiraEmail: "person@example.com",
  jiraApiToken: "token",
  bitbucketEmail: "",
  bitbucketApiToken: "",
  bitbucketWorkspace: "",
  bitbucketRepositories: "",
  bitbucketReviewBucketIssueKey: "",
  weeklyTargetHours: 40,
  workingDays: [1, 2, 3, 4, 5],
  reminderTime: "16:30",
  remindersEnabled: true,
  aiEnabled: false,
  ollamaEndpoint: "http://localhost:11434",
  ollamaModel: "llama3.1:8b",
};

const ticket: JiraTicket = {
  id: "10022",
  key: "TB-22",
  summary: "Wire immediate worklog refresh",
  projectKey: "TB",
  projectName: "Yesterlog",
  statusName: "In Progress",
  statusCategory: "indeterminate",
  loggedSecondsTotal: 0,
  issueType: { name: "Task" },
  url: "https://example.atlassian.net/browse/TB-22"
};

const targetTicket: JiraTicket = {
  ...ticket,
  id: "10023",
  key: "TB-23",
  summary: "Correct Jira issue",
  url: "https://example.atlassian.net/browse/TB-23"
};

const editingWorklog: JiraWorklog = {
  id: "20001",
  issueId: "10022",
  issueKey: "TB-22",
  issueSummary: "Wire immediate worklog refresh",
  issueUrl: "https://example.atlassian.net/browse/TB-22",
  authorAccountId: "account-1",
  started: "2026-06-18T08:00:00.000Z",
  timeSpentSeconds: 1800,
  comment: "Existing work"
};

const payload: JiraWorklogPayload = {
  issueKey: "TB-22",
  ticket,
  timeSpentSeconds: 1800,
  startedISO: "2026-06-18T11:00:00.000Z",
  comment: "Added through the modal"
};

const deferred = <T,>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

const syncResult = (overrides: Partial<SyncResult> = {}): SyncResult => ({
  weekKey: "2026-06-15",
  weekStartISO: "2026-06-15T00:00:00.000Z",
  weekEndExclusiveISO: "2026-06-22T00:00:00.000Z",
  syncedAt: "2026-06-18T08:00:00.000Z",
  accountId: "account-1",
  jiraSite: "https://example.atlassian.net",
  displayName: "Dev User",
  trackedSeconds: 0,
  issueCount: 0,
  worklogCount: 0,
  daySummaries: {},
  ...overrides
});

const syncResultWithEditingWorklog = () =>
  syncResult({
    trackedSeconds: editingWorklog.timeSpentSeconds,
    issueCount: 1,
    worklogCount: 1,
    daySummaries: {
      "2026-06-18": {
        trackedSeconds: editingWorklog.timeSpentSeconds,
        issues: [
          {
            id: editingWorklog.issueId,
            key: editingWorklog.issueKey,
            summary: editingWorklog.issueSummary,
            loggedSeconds: editingWorklog.timeSpentSeconds
          }
        ],
        worklogs: [editingWorklog]
      }
    },
    sourceWorklogs: [editingWorklog]
  });

type JiraWorklogsApi = ReturnType<typeof useJiraWorklogs>;

let container: HTMLDivElement;
let root: Root;
let api: JiraWorklogsApi | undefined;
let activeEditingWorklog: JiraWorklog | undefined;
let addWorklog: ReturnType<typeof vi.fn<JiraWorklogsClient["addWorklog"]>>;
let updateWorklog: ReturnType<typeof vi.fn<JiraWorklogsClient["updateWorklog"]>>;
let deleteWorklog: ReturnType<typeof vi.fn<JiraWorklogsClient["deleteWorklog"]>>;
let moveWorklog: ReturnType<typeof vi.fn<JiraWorklogsClient["moveWorklog"]>>;
let saveSyncResult: ReturnType<typeof vi.fn<(result: SyncResult) => Promise<void>>>;
let saveWorklogAllocationPreference: ReturnType<typeof vi.fn<(preference: WorklogAllocationPreference) => Promise<void>>>;
let deleteWorklogAllocationPreference: ReturnType<typeof vi.fn<(preferenceKey: string) => Promise<void>>>;
let onWorklogAllocationPreference: ReturnType<typeof vi.fn<(preference: WorklogAllocationPreference) => void>>;
let onWorklogAllocationPreferenceRemoved: ReturnType<typeof vi.fn<(preferenceKey: string) => void>>;
let runSync: ReturnType<typeof vi.fn<RunJiraSync>>;
let loadTickets: ReturnType<typeof vi.fn<(settingsForLoad?: AppSettings) => Promise<void>>>;
let onSyncResult: ReturnType<typeof vi.fn<(result: SyncResult) => void>>;
let showSuccess: ReturnType<typeof vi.fn<(message: string) => void>>;
let showError: ReturnType<typeof vi.fn<(message: string) => void>>;
let client: JiraWorklogsClient;

function Harness({
  isDemo = false,
  currentSyncResult = syncResult(),
  currentEditingWorklog = editingWorklog
}: {
  isDemo?: boolean;
  currentSyncResult?: SyncResult;
  currentEditingWorklog?: JiraWorklog | null;
}) {
  const [editingWorklogValue, setEditingWorklog] = useState<JiraWorklog | undefined>(
    currentEditingWorklog ?? undefined
  );

  activeEditingWorklog = editingWorklogValue;
  api = useJiraWorklogs({
    settings,
    syncResult: currentSyncResult,
    editingWorklog: editingWorklogValue,
    isDemo,
    client,
    saveSyncResult,
    saveWorklogAllocationPreference,
    deleteWorklogAllocationPreference,
    onWorklogAllocationPreference,
    onWorklogAllocationPreferenceRemoved,
    runSync,
    loadTickets,
    onSyncResult,
    setEditingWorklog,
    showSuccess,
    showError
  });
  return null;
}

const getApi = () => {
  if (!api) {
    throw new Error("Jira worklogs hook was not rendered.");
  }
  return api;
};

const renderHarness = (props: Parameters<typeof Harness>[0] = {}) => {
  act(() => {
    root.render(<Harness {...props} />);
  });
};

beforeEach(() => {
  api = undefined;
  activeEditingWorklog = undefined;
  addWorklog = vi.fn();
  updateWorklog = vi.fn();
  deleteWorklog = vi.fn();
  moveWorklog = vi.fn();
  saveSyncResult = vi.fn(async () => undefined);
  saveWorklogAllocationPreference = vi.fn(async () => undefined);
  deleteWorklogAllocationPreference = vi.fn(async () => undefined);
  onWorklogAllocationPreference = vi.fn();
  onWorklogAllocationPreferenceRemoved = vi.fn();
  runSync = vi.fn(async () => syncResult());
  loadTickets = vi.fn(async () => undefined);
  onSyncResult = vi.fn();
  showSuccess = vi.fn();
  showError = vi.fn();
  client = {
    addWorklog,
    updateWorklog,
    deleteWorklog,
    moveWorklog
  };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("useJiraWorklogs", () => {
  it("logs demo work without calling Jira", async () => {
    renderHarness({ isDemo: true });

    await act(async () => {
      await expect(getApi().handleAddWorklog(payload)).resolves.toBe(true);
    });

    expect(addWorklog).not.toHaveBeenCalled();
    expect(runSync).not.toHaveBeenCalled();
    expect(loadTickets).not.toHaveBeenCalled();
    expect(showSuccess).toHaveBeenCalledWith("Demo logged 0h 30m to TB-22.");
    expect(getApi().isLogging).toBe(false);
  });

  it("finishes logging as soon as Jira accepts while reconciliation stays pending", async () => {
    const pendingSync = deferred<SyncResult | undefined>();
    const pendingTickets = deferred<void>();
    addWorklog.mockResolvedValue({
      ok: true,
      worklogId: "20002",
      issueKey: "TB-22",
      timeSpentSeconds: 1800
    });
    runSync.mockReturnValue(pendingSync.promise);
    loadTickets.mockReturnValue(pendingTickets.promise);
    renderHarness({ currentSyncResult: syncResult() });

    await act(async () => {
      await expect(getApi().handleAddWorklog(payload)).resolves.toBe(true);
    });

    expect(getApi().isLogging).toBe(false);
    expect(showSuccess).toHaveBeenCalledWith("Logged 0h 30m to TB-22.");
    expect(onSyncResult).toHaveBeenCalledTimes(1);
    expect(runSync).toHaveBeenCalledWith(settings, expect.objectContaining({
      queueAfterCurrent: true,
      mode: "delta",
      reconcile: expect.any(Function)
    }));
    expect(loadTickets).toHaveBeenCalledWith(settings);

    pendingSync.resolve(syncResult());
    pendingTickets.resolve(undefined);
    await act(async () => {
      await Promise.all([pendingSync.promise, pendingTickets.promise]);
    });
  });

  it("creates a Jira worklog, queues sync, saves an optimistic merge, and refreshes tickets", async () => {
    const baseSync = syncResult();
    const freshSync = syncResult({ syncedAt: "2026-06-18T11:00:00.000Z" });
    addWorklog.mockResolvedValue({
      ok: true,
      worklogId: "20002",
      issueKey: "TB-22",
      timeSpentSeconds: 1800
    });
    runSync.mockResolvedValue(freshSync);
    renderHarness({ currentSyncResult: baseSync });

    await act(async () => {
      await expect(getApi().handleAddWorklog(payload)).resolves.toBe(true);
    });

    expect(addWorklog).toHaveBeenCalledWith({
      settings,
      issueKey: "TB-22",
      timeSpentSeconds: 1800,
      startedISO: "2026-06-18T11:00:00.000Z",
      comment: "Added through the modal"
    });
    expect(showSuccess).toHaveBeenCalledWith("Logged 0h 30m to TB-22.");
    expect(runSync).toHaveBeenCalledWith(settings, expect.objectContaining({
      queueAfterCurrent: true,
      mode: "delta",
      reconcile: expect.any(Function)
    }));
    expect(saveSyncResult).toHaveBeenCalledTimes(1);
    expect(onSyncResult).toHaveBeenCalledTimes(1);
    expect(onSyncResult.mock.calls[0][0]).toMatchObject({
      trackedSeconds: 1800,
      worklogCount: 1,
      issueCount: 1
    });
    expect(onSyncResult.mock.calls[0][0].daySummaries["2026-06-18"].worklogs[0]).toMatchObject({
      id: "20002",
      issueKey: "TB-22",
      timeSpentSeconds: 1800,
      comment: "Added through the modal"
    });
    const reconciled = await runSync.mock.calls[0]?.[1]?.reconcile?.(freshSync);
    expect(reconciled?.daySummaries["2026-06-18"].worklogs[0]).toMatchObject({ id: "20002" });
    expect(loadTickets).toHaveBeenCalledTimes(1);
    expect(getApi().logError).toBeUndefined();
    expect(getApi().isLogging).toBe(false);
  });

  it("keeps the optimistic cache without reapplying when the fresh sync already contains the worklog", async () => {
    const freshSync = syncResult({
      trackedSeconds: 1800,
      issueCount: 1,
      worklogCount: 1,
      daySummaries: {
        "2026-06-18": {
          trackedSeconds: 1800,
          issues: [],
          worklogs: [{ ...editingWorklog, id: "20002", started: payload.startedISO }]
        }
      }
    });
    addWorklog.mockResolvedValue({
      ok: true,
      worklogId: "20002",
      issueKey: "TB-22",
      timeSpentSeconds: 1800
    });
    runSync.mockResolvedValue(freshSync);
    renderHarness({ currentSyncResult: syncResult() });

    await act(async () => {
      await expect(getApi().handleAddWorklog(payload)).resolves.toBe(true);
    });

    await expect(runSync.mock.calls[0]?.[1]?.reconcile?.(freshSync)).resolves.toBe(freshSync);
    expect(saveSyncResult).toHaveBeenCalledTimes(1);
    expect(onSyncResult).toHaveBeenCalledTimes(1);
    expect(loadTickets).toHaveBeenCalledTimes(1);
  });

  it("stores an exact local distribution preference without sending it to Jira", async () => {
    addWorklog.mockResolvedValue({
      ok: true,
      worklogId: "bulk-20002",
      issueKey: "TB-22",
      timeSpentSeconds: 80 * 3600
    });
    renderHarness({ currentSyncResult: syncResult() });

    await act(async () => {
      await expect(
        getApi().handleAddWorklog({
          ...payload,
          timeSpentSeconds: 80 * 3600,
          allocationDirection: "backward"
        })
      ).resolves.toBe(true);
    });

    expect(addWorklog).toHaveBeenCalledWith({
      settings,
      issueKey: "TB-22",
      timeSpentSeconds: 80 * 3600,
      startedISO: payload.startedISO,
      comment: payload.comment
    });
    expect(saveWorklogAllocationPreference).toHaveBeenCalledWith(
      expect.objectContaining({
        preferenceKey: JSON.stringify(["https://example.atlassian.net", "account-1", "bulk-20002"]),
        jiraSite: "https://example.atlassian.net",
        authorAccountId: "account-1",
        worklogId: "bulk-20002",
        direction: "backward"
      })
    );
    expect(onWorklogAllocationPreference).toHaveBeenCalledWith(
      expect.objectContaining({ worklogId: "bulk-20002", direction: "backward" })
    );
  });

  it("stores the chosen direction after the first sync supplies the current site account", async () => {
    addWorklog.mockResolvedValue({
      ok: true,
      worklogId: "bulk-first-sync",
      issueKey: "TB-22",
      timeSpentSeconds: 80 * 3600
    });
    runSync.mockImplementation(async (_settings, options) => {
      const fresh = syncResult();
      return options?.reconcile ? options.reconcile(fresh) : fresh;
    });
    renderHarness({
      currentEditingWorklog: null,
      currentSyncResult: syncResult({
        jiraSite: "https://old.atlassian.net",
        accountId: "old-account"
      })
    });

    await act(async () => {
      await expect(
        getApi().handleAddWorklog({
          ...payload,
          timeSpentSeconds: 80 * 3600,
          allocationDirection: "backward"
        })
      ).resolves.toBe(true);
    });

    expect(saveWorklogAllocationPreference).toHaveBeenCalledTimes(1);
    expect(saveWorklogAllocationPreference).toHaveBeenCalledWith(
      expect.objectContaining({
        preferenceKey: JSON.stringify([
          "https://example.atlassian.net",
          "account-1",
          "bulk-first-sync"
        ]),
        jiraSite: "https://example.atlassian.net",
        authorAccountId: "account-1",
        direction: "backward"
      })
    );
  });

  it("keeps a successful Jira write successful when the local direction cannot be saved", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    addWorklog.mockResolvedValue({
      ok: true,
      worklogId: "bulk-20003",
      issueKey: "TB-22",
      timeSpentSeconds: 80 * 3600
    });
    saveWorklogAllocationPreference.mockRejectedValue(new Error("IndexedDB unavailable"));
    renderHarness({ currentSyncResult: syncResult() });

    await act(async () => {
      await expect(
        getApi().handleAddWorklog({
          ...payload,
          timeSpentSeconds: 80 * 3600,
          allocationDirection: "forward"
        })
      ).resolves.toBe(true);
    });

    expect(addWorklog).toHaveBeenCalledTimes(1);
    expect(showSuccess).toHaveBeenCalled();
    expect(showError).not.toHaveBeenCalled();
    expect(onWorklogAllocationPreference).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(
      "Unable to save the local bulk-worklog direction.",
      expect.any(Error)
    );
  });

  it("removes a stale bulk preference when an update becomes a normal worklog", async () => {
    updateWorklog.mockResolvedValue({
      ok: true,
      worklogId: editingWorklog.id,
      issueKey: editingWorklog.issueKey,
      timeSpentSeconds: 7 * 3600
    });
    renderHarness({ currentSyncResult: syncResult() });

    await act(async () => {
      await expect(
        getApi().handleUpdateWorklog({
          ...payload,
          timeSpentSeconds: 7 * 3600,
          allocationDirection: undefined
        })
      ).resolves.toBe(true);
    });

    const preferenceKey = JSON.stringify([
      "https://example.atlassian.net",
      "account-1",
      editingWorklog.id
    ]);
    expect(deleteWorklogAllocationPreference).toHaveBeenCalledWith(preferenceKey);
    expect(onWorklogAllocationPreferenceRemoved).toHaveBeenCalledWith(preferenceKey);
    expect(saveWorklogAllocationPreference).not.toHaveBeenCalled();
  });

  it("reports Jira add failures", async () => {
    addWorklog.mockRejectedValue(new Error("Jira refused the worklog"));
    renderHarness();

    await act(async () => {
      await expect(getApi().handleAddWorklog(payload)).resolves.toBe(false);
    });

    expect(showError).toHaveBeenCalledWith("Jira refused the worklog");
    expect(getApi().logError).toBe("Jira refused the worklog");
    expect(runSync).not.toHaveBeenCalled();
    expect(loadTickets).not.toHaveBeenCalled();
    expect(getApi().isLogging).toBe(false);
  });

  it("updates the cached worklog immediately and refreshes in the background", async () => {
    updateWorklog.mockResolvedValue({
      ok: true,
      worklogId: "20001",
      issueKey: "TB-22",
      timeSpentSeconds: 3600
    });
    renderHarness({ currentSyncResult: syncResultWithEditingWorklog() });

    await act(async () => {
      await expect(getApi().handleUpdateWorklog({ ...payload, timeSpentSeconds: 3600 })).resolves.toBe(true);
    });

    expect(updateWorklog).toHaveBeenCalledWith({
      settings,
      issueKey: "TB-22",
      worklogId: "20001",
      timeSpentSeconds: 3600,
      startedISO: payload.startedISO,
      comment: payload.comment
    });
    expect(showSuccess).toHaveBeenCalledWith("Updated 1h on TB-22.");
    expect(onSyncResult.mock.calls[0][0].daySummaries["2026-06-18"].worklogs[0]).toMatchObject({
      id: editingWorklog.id,
      started: payload.startedISO,
      timeSpentSeconds: 3600,
      comment: payload.comment
    });
    expect(runSync).toHaveBeenCalledWith(settings, expect.objectContaining({
      queueAfterCurrent: true,
      mode: "delta",
      reconcile: expect.any(Function)
    }));
    expect(loadTickets).toHaveBeenCalledTimes(1);
    expect(getApi().isLogging).toBe(false);
  });

  it("finishes an update while its background refresh is still pending", async () => {
    const pendingSync = deferred<SyncResult | undefined>();
    const pendingTickets = deferred<void>();
    updateWorklog.mockResolvedValue({
      ok: true,
      worklogId: editingWorklog.id,
      issueKey: editingWorklog.issueKey,
      timeSpentSeconds: 3600
    });
    runSync.mockReturnValue(pendingSync.promise);
    loadTickets.mockReturnValue(pendingTickets.promise);
    renderHarness({ currentSyncResult: syncResultWithEditingWorklog() });

    await act(async () => {
      await expect(getApi().handleUpdateWorklog({ ...payload, timeSpentSeconds: 3600 })).resolves.toBe(true);
    });

    expect(getApi().isLogging).toBe(false);
    expect(onSyncResult).toHaveBeenCalledTimes(1);

    pendingSync.resolve(syncResultWithEditingWorklog());
    pendingTickets.resolve(undefined);
    await act(async () => {
      await Promise.all([pendingSync.promise, pendingTickets.promise]);
    });
  });

  it("moves an editing worklog to the selected ticket and updates the cached week immediately", async () => {
    const currentSync = syncResultWithEditingWorklog();
    moveWorklog.mockResolvedValue({
      ok: true,
      worklogId: editingWorklog.id,
      sourceIssueKey: editingWorklog.issueKey,
      targetIssueKey: targetTicket.key,
      adjustEstimate: "leave"
    });
    renderHarness({ currentSyncResult: currentSync });

    await act(async () => {
      await expect(
        getApi().handleUpdateWorklog({
          ...payload,
          issueKey: targetTicket.key,
          ticket: targetTicket,
          estimateAdjustment: "leave"
        })
      ).resolves.toBe(true);
    });

    expect(moveWorklog).toHaveBeenCalledWith({
      settings,
      sourceIssueKey: editingWorklog.issueKey,
      targetIssueKey: targetTicket.key,
      worklogId: editingWorklog.id,
      adjustEstimate: "leave"
    });
    expect(updateWorklog).not.toHaveBeenCalled();
    expect(onSyncResult).toHaveBeenCalledWith(
      expect.objectContaining({
        trackedSeconds: editingWorklog.timeSpentSeconds,
        worklogCount: 1,
        issueCount: 1
      })
    );
    expect(onSyncResult.mock.calls[0][0].daySummaries["2026-06-18"].worklogs[0]).toMatchObject({
      id: editingWorklog.id,
      issueKey: targetTicket.key,
      timeSpentSeconds: editingWorklog.timeSpentSeconds,
      comment: editingWorklog.comment
    });
    expect(saveSyncResult).toHaveBeenCalledTimes(1);
    expect(showSuccess).toHaveBeenCalledWith("Moved worklog from TB-22 to TB-23.");
    expect(runSync).toHaveBeenCalledWith(settings, expect.objectContaining({
      queueAfterCurrent: true,
      mode: "delta",
      reconcile: expect.any(Function)
    }));
    expect(loadTickets).toHaveBeenCalledTimes(1);
  });

  it("finishes an issue move while its background refresh is still pending", async () => {
    const pendingSync = deferred<SyncResult | undefined>();
    const pendingTickets = deferred<void>();
    moveWorklog.mockResolvedValue({
      ok: true,
      worklogId: editingWorklog.id,
      sourceIssueKey: editingWorklog.issueKey,
      targetIssueKey: targetTicket.key,
      adjustEstimate: "auto"
    });
    runSync.mockReturnValue(pendingSync.promise);
    loadTickets.mockReturnValue(pendingTickets.promise);
    renderHarness({ currentSyncResult: syncResultWithEditingWorklog() });

    await act(async () => {
      await expect(
        getApi().handleUpdateWorklog({
          ...payload,
          issueKey: targetTicket.key,
          ticket: targetTicket
        })
      ).resolves.toBe(true);
    });

    expect(getApi().isLogging).toBe(false);
    expect(onSyncResult).toHaveBeenCalledTimes(1);

    pendingSync.resolve(syncResultWithEditingWorklog());
    pendingTickets.resolve(undefined);
    await act(async () => {
      await Promise.all([pendingSync.promise, pendingTickets.promise]);
    });
  });

  it("keeps an accepted Jira move successful when local persistence and refresh fail", async () => {
    moveWorklog.mockResolvedValue({
      ok: true,
      worklogId: editingWorklog.id,
      sourceIssueKey: editingWorklog.issueKey,
      targetIssueKey: targetTicket.key,
      adjustEstimate: "auto"
    });
    saveSyncResult.mockRejectedValue(new Error("IndexedDB unavailable"));
    runSync.mockRejectedValue(new Error("Sync unavailable"));
    loadTickets.mockRejectedValue(new Error("Ticket refresh unavailable"));
    renderHarness({ currentSyncResult: syncResultWithEditingWorklog() });

    await act(async () => {
      await expect(
        getApi().handleUpdateWorklog({
          ...payload,
          issueKey: targetTicket.key,
          ticket: targetTicket,
          estimateAdjustment: "auto"
        })
      ).resolves.toBe(true);
    });

    expect(onSyncResult).toHaveBeenCalledTimes(1);
    expect(saveSyncResult).toHaveBeenCalledTimes(1);
    expect(runSync).toHaveBeenCalledWith(settings, expect.objectContaining({
      queueAfterCurrent: true,
      mode: "delta",
      reconcile: expect.any(Function)
    }));
    expect(loadTickets).toHaveBeenCalledTimes(1);
    expect(showSuccess).toHaveBeenCalledWith("Moved worklog from TB-22 to TB-23.");
    expect(showError).not.toHaveBeenCalled();
    expect(getApi().logError).toBeUndefined();
  });

  it("leaves local state untouched when Jira rejects a worklog move", async () => {
    moveWorklog.mockRejectedValue(new Error("Delete all worklogs permission required"));
    renderHarness();

    await act(async () => {
      await expect(
        getApi().handleUpdateWorklog({
          ...payload,
          issueKey: targetTicket.key,
          ticket: targetTicket,
          estimateAdjustment: "auto"
        })
      ).resolves.toBe(false);
    });

    expect(onSyncResult).not.toHaveBeenCalled();
    expect(saveSyncResult).not.toHaveBeenCalled();
    expect(runSync).not.toHaveBeenCalled();
    expect(loadTickets).not.toHaveBeenCalled();
    expect(showError).toHaveBeenCalledWith("Delete all worklogs permission required");
  });

  it("skips update and delete when no worklog is being edited", async () => {
    renderHarness({ currentEditingWorklog: null });

    await expect(getApi().handleUpdateWorklog(payload)).resolves.toBe(false);
    await expect(getApi().handleDeleteWorklog()).resolves.toBe(false);

    expect(updateWorklog).not.toHaveBeenCalled();
    expect(deleteWorklog).not.toHaveBeenCalled();
  });

  it("deletes a demo worklog and clears edit state", async () => {
    renderHarness({ isDemo: true });

    await act(async () => {
      await expect(getApi().handleDeleteWorklog()).resolves.toBe(true);
    });

    expect(deleteWorklog).not.toHaveBeenCalled();
    expect(activeEditingWorklog).toBeUndefined();
    expect(showSuccess).toHaveBeenCalledWith("Demo deleted worklog from TB-22.");
    expect(getApi().isDeletingWorklog).toBe(false);
  });

  it("deletes the cached Jira worklog immediately and refreshes in the background", async () => {
    deleteWorklog.mockResolvedValue({
      ok: true,
      worklogId: "20001",
      issueKey: "TB-22"
    });
    renderHarness({ currentSyncResult: syncResultWithEditingWorklog() });

    await act(async () => {
      await expect(getApi().handleDeleteWorklog()).resolves.toBe(true);
    });

    expect(deleteWorklog).toHaveBeenCalledWith({
      settings,
      issueKey: "TB-22",
      worklogId: "20001"
    });
    expect(showSuccess).toHaveBeenCalledWith("Deleted worklog from TB-22.");
    expect(onSyncResult.mock.calls[0][0]).toMatchObject({
      trackedSeconds: 0,
      worklogCount: 0,
      issueCount: 0
    });
    expect(onSyncResult.mock.calls[0][0].daySummaries["2026-06-18"].worklogs).toEqual([]);
    expect(runSync).toHaveBeenCalledWith(settings, expect.objectContaining({
      queueAfterCurrent: true,
      mode: "delta",
      reconcile: expect.any(Function)
    }));
    expect(loadTickets).toHaveBeenCalledTimes(1);
    expect(getApi().isDeletingWorklog).toBe(false);
  });

  it("finishes a deletion while its background refresh is still pending", async () => {
    const pendingSync = deferred<SyncResult | undefined>();
    const pendingTickets = deferred<void>();
    deleteWorklog.mockResolvedValue({
      ok: true,
      worklogId: editingWorklog.id,
      issueKey: editingWorklog.issueKey
    });
    runSync.mockReturnValue(pendingSync.promise);
    loadTickets.mockReturnValue(pendingTickets.promise);
    renderHarness({ currentSyncResult: syncResultWithEditingWorklog() });

    await act(async () => {
      await expect(getApi().handleDeleteWorklog()).resolves.toBe(true);
    });

    expect(getApi().isDeletingWorklog).toBe(false);
    expect(onSyncResult).toHaveBeenCalledTimes(1);

    pendingSync.resolve(syncResultWithEditingWorklog());
    pendingTickets.resolve(undefined);
    await act(async () => {
      await Promise.all([pendingSync.promise, pendingTickets.promise]);
    });
  });

  it("reports delete failures", async () => {
    deleteWorklog.mockRejectedValue(new Error("Cannot delete worklog"));
    renderHarness();

    await act(async () => {
      await expect(getApi().handleDeleteWorklog()).resolves.toBe(false);
    });

    expect(showError).toHaveBeenCalledWith("Cannot delete worklog");
    expect(getApi().logError).toBe("Cannot delete worklog");
    expect(runSync).not.toHaveBeenCalled();
    expect(loadTickets).not.toHaveBeenCalled();
    expect(getApi().isDeletingWorklog).toBe(false);
  });


  it("books one worklog on several days with a single summary and one reconcile", async () => {
    addWorklog
      .mockResolvedValueOnce({ ok: true, worklogId: "30001", issueKey: "TB-22", timeSpentSeconds: 1800 })
      .mockResolvedValueOnce({ ok: true, worklogId: "30002", issueKey: "TB-22", timeSpentSeconds: 1800 });
    renderHarness({ currentSyncResult: syncResult() });

    let result: Awaited<ReturnType<JiraWorklogsApi["handleAddWorklogs"]>> | undefined;
    await act(async () => {
      result = await getApi().handleAddWorklogs([
        { ...payload, startedISO: new Date(2026, 5, 16, 11).toISOString() },
        { ...payload, startedISO: new Date(2026, 5, 18, 11).toISOString() }
      ]);
    });

    expect(result).toEqual({ created: 2, total: 2, error: undefined });
    expect(addWorklog).toHaveBeenCalledTimes(2);
    expect(onSyncResult).toHaveBeenCalledTimes(1);
    expect(runSync).toHaveBeenCalledTimes(1);
    expect(showSuccess).toHaveBeenCalledTimes(1);
    expect(showSuccess.mock.calls[0][0]).toMatch(/^Booked 0h 30m to TB-22 on Tuesday, Thursday\.$/);
    expect(showError).not.toHaveBeenCalled();
    expect(getApi().isLogging).toBe(false);
  });

  it("summarizes a mixed batch by entries and names the entry that failed", async () => {
    addWorklog
      .mockResolvedValueOnce({ ok: true, worklogId: "30001", issueKey: "TB-22", timeSpentSeconds: 1800 })
      .mockRejectedValueOnce(new Error("Jira is unavailable"));
    renderHarness({ currentSyncResult: syncResult() });

    await act(async () => {
      await getApi().handleAddWorklogs([
        { ...payload, startedISO: new Date(2026, 5, 16, 11).toISOString() },
        { ...payload, issueKey: "TB-23", startedISO: new Date(2026, 5, 17, 11).toISOString() }
      ]);
    });

    expect(showError).toHaveBeenCalledWith("Logged 1 of 2 entries. TB-23 on Wednesday failed: Jira is unavailable");
  });

  it("stops a multi-day booking at the first Jira error and reports the partial result", async () => {
    addWorklog
      .mockResolvedValueOnce({ ok: true, worklogId: "30001", issueKey: "TB-22", timeSpentSeconds: 1800 })
      .mockRejectedValueOnce(new Error("Jira is unavailable"));
    renderHarness({ currentSyncResult: syncResult() });

    let result: Awaited<ReturnType<JiraWorklogsApi["handleAddWorklogs"]>> | undefined;
    await act(async () => {
      result = await getApi().handleAddWorklogs([
        { ...payload, startedISO: new Date(2026, 5, 16, 11).toISOString() },
        { ...payload, startedISO: new Date(2026, 5, 17, 11).toISOString() },
        { ...payload, startedISO: new Date(2026, 5, 18, 11).toISOString() }
      ]);
    });

    expect(result).toEqual({ created: 1, total: 3, error: "Jira is unavailable" });
    expect(addWorklog).toHaveBeenCalledTimes(2);
    expect(onSyncResult).toHaveBeenCalledTimes(1);
    expect(showSuccess).not.toHaveBeenCalled();
    expect(showError).toHaveBeenCalledWith(
      "Booked 0h 30m to TB-22 on 1 of 3 days. Wednesday failed: Jira is unavailable"
    );
    expect(getApi().logError).toBe("Booked 0h 30m to TB-22 on 1 of 3 days. Wednesday failed: Jira is unavailable");
  });
});
