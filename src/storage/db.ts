import { BACKUP_DB_VERSION, BACKUP_STORE_KEYS, RESTORE_PREFERENCES_KEY, isBackupPreference,
  readBackupPreferences, sanitizeBackupStores, validateBackup, type AppBackup, type BackupStores } from "../domain/backup";
import { trackDataOperation } from "./dataTransfer";
import type { PrAnalyticsCache, PrAnalyticsRepository } from "../../shared/prAnalytics";
import { analyticsUserKey } from "../../shared/prAnalytics";
import type {
  AppSettings,
  BitbucketReviewSyncResult,
  JiraActivitySyncResult,
  JiraWorklog,
  PersonalNote,
  RecurringEvent,
  RecurringOccurrence,
  RecapDraftRecord,
  SavedRecap,
  SyncResult,
  WeekOverride,
  WorklogAllocationPreference
} from "../../shared/types";
import { normalizeWorkingDays } from "../../shared/weekdays";
import { DEFAULT_SETTINGS } from "../domain/week";
import {
  isGlobalWorkspaceNoteContainerId,
  type NoteNotebook,
  type NoteTicketActivity,
  type WorkspaceNoteBucket,
  type WorkspaceNoteJiraScope
} from "../domain/ticketNotes";
import { addDays, fromLocalDateKey, toLocalDateKey } from "../utils/date";

const DB_NAME = "jira-week-tracker";
const DB_VERSION = BACKUP_DB_VERSION;
const SETTINGS_KEY = "default";
const JIRA_CONTEXT_KEY = "jira-context";
const FAVORITES_KEY = "default";
const RECURRING_EVENTS_KEY = "default";
const NOTEBOOKS_KEY = "default";

type StoreName =
  | "settings"
  | "weekOverrides"
  | "syncResults"
  | "jiraActivityResults"
  | "favorites"
  | "personalNotes"
  | "bitbucketReviewResults"
  | "prAnalytics"
  | "recurringEvents"
  | "recurringOccurrences"
  | "reconstructDrafts"
  | "reconstructAiDrafts"
  | "recapDrafts"
  | "savedRecaps"
  | "worklogAllocationPreferences"
  | "jiraWorklogs"
  | "workspaceNotes"
  | "noteNotebooks";

let dbPromise: Promise<IDBDatabase> | undefined;

interface CachedJiraWorklog {
  cacheKey: string;
  jiraSite: string;
  authorAccountId: string;
  worklog: JiraWorklog;
}

interface ActiveJiraContext {
  id: typeof JIRA_CONTEXT_KEY;
  jiraSite: string;
  authorAccountId: string;
  jiraEmail: string;
  syncedAt: string;
}

interface StoredWorkspaceNoteBucket
  extends Omit<WorkspaceNoteBucket, "containerId"> {
  /** IndexedDB key. Jira buckets encode site + account + logical Jira key. */
  containerId: string;
  logicalContainerId?: string;
  jiraSite?: string;
  authorAccountId?: string;
}

const workspaceNoteJiraOrigin = (value?: string) => {
  if (!value) {
    return undefined;
  }
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
};

const normalizeWorkspaceNoteScope = (
  scope?: WorkspaceNoteJiraScope
): WorkspaceNoteJiraScope | undefined => {
  const jiraSite = workspaceNoteJiraOrigin(scope?.jiraSite);
  const authorAccountId = scope?.authorAccountId.trim();
  return jiraSite && authorAccountId
    ? { jiraSite, authorAccountId }
    : undefined;
};

const workspaceNoteStorageKey = (
  scope: WorkspaceNoteJiraScope,
  logicalContainerId: string
) =>
  JSON.stringify([
    "jira",
    scope.jiraSite,
    scope.authorAccountId,
    logicalContainerId.trim().toUpperCase()
  ]);

const logicalWorkspaceNoteContainerId = (
  bucket: StoredWorkspaceNoteBucket
) => bucket.logicalContainerId ?? bucket.containerId;

const isLegacyJiraWorkspaceNoteBucket = (
  bucket: StoredWorkspaceNoteBucket
) =>
  !bucket.logicalContainerId &&
  !isGlobalWorkspaceNoteContainerId(bucket.containerId);

const mergeWorkspaceNoteBuckets = (
  logicalContainerId: string,
  buckets: StoredWorkspaceNoteBucket[]
): WorkspaceNoteBucket => {
  const notesById = new Map<string, WorkspaceNoteBucket["notes"][number]>();
  for (const bucket of buckets) {
    for (const note of bucket.notes) {
      notesById.set(note.id, note);
    }
  }
  const preferred = buckets[buckets.length - 1];
  return {
    containerId: logicalContainerId,
    jira: preferred.jira,
    document: preferred.document,
    notes: [...notesById.values()]
  };
};

let jiraWorklogCachePromise: Promise<CachedJiraWorklog[]> | undefined;

const openDatabase = () => {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;

      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains("weekOverrides")) {
        db.createObjectStore("weekOverrides", { keyPath: "weekKey" });
      }

      if (!db.objectStoreNames.contains("syncResults")) {
        db.createObjectStore("syncResults", { keyPath: "weekKey" });
      }

      if (!db.objectStoreNames.contains("jiraActivityResults")) {
        db.createObjectStore("jiraActivityResults", { keyPath: "weekKey" });
      }

      if (!db.objectStoreNames.contains("favorites")) {
        db.createObjectStore("favorites", { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains("personalNotes")) {
        db.createObjectStore("personalNotes", { keyPath: "weekKey" });
      }

      if (!db.objectStoreNames.contains("prAnalytics")) {
        db.createObjectStore("prAnalytics", { keyPath: "cacheKey" });
      }

      if (!db.objectStoreNames.contains("bitbucketReviewResults")) {
        db.createObjectStore("bitbucketReviewResults", { keyPath: "weekKey" });
      }

      if (!db.objectStoreNames.contains("recurringEvents")) {
        db.createObjectStore("recurringEvents", { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains("recurringOccurrences")) {
        db.createObjectStore("recurringOccurrences", { keyPath: "weekKey" });
      }

      if (!db.objectStoreNames.contains("reconstructDrafts")) {
        db.createObjectStore("reconstructDrafts", { keyPath: "dateKey" });
      }

      if (!db.objectStoreNames.contains("reconstructAiDrafts")) {
        db.createObjectStore("reconstructAiDrafts", { keyPath: "dateKey" });
      }

      if (!db.objectStoreNames.contains("recapDrafts")) {
        db.createObjectStore("recapDrafts", { keyPath: "intervalKey" });
      }

      if (!db.objectStoreNames.contains("savedRecaps")) {
        db.createObjectStore("savedRecaps", { keyPath: "id" });
      }

      // Preferences introduced on the unreleased v11 schema were keyed by Jira
      // worklog ID alone. Recreate the local-only store with site/account scope.
      if (
        event.oldVersion > 0 &&
        event.oldVersion < 12 &&
        db.objectStoreNames.contains("worklogAllocationPreferences")
      ) {
        db.deleteObjectStore("worklogAllocationPreferences");
      }

      if (!db.objectStoreNames.contains("worklogAllocationPreferences")) {
        db.createObjectStore("worklogAllocationPreferences", { keyPath: "preferenceKey" });
      }

      // Version 10 briefly stored raw worklogs by Jira ID alone. Recreate this
      // derived cache so equal IDs from different Jira sites cannot collide.
      if (event.oldVersion === 10 && db.objectStoreNames.contains("jiraWorklogs")) {
        db.deleteObjectStore("jiraWorklogs");
      }

      if (!db.objectStoreNames.contains("jiraWorklogs")) {
        db.createObjectStore("jiraWorklogs", { keyPath: "cacheKey" });
      }

      if (!db.objectStoreNames.contains("workspaceNotes")) {
        db.createObjectStore("workspaceNotes", { keyPath: "containerId" });
      }

      if (!db.objectStoreNames.contains("noteNotebooks")) {
        db.createObjectStore("noteNotebooks", { keyPath: "id" });
      }

      // Version 14 stored Jira note buckets by issue key alone. Rewrite any
      // bucket that can be safely tied to the last authenticated Jira context;
      // unmatched legacy buckets remain quarantined instead of being exposed
      // to a different Jira identity.
      if (
        event.oldVersion > 0 &&
        event.oldVersion < 15 &&
        db.objectStoreNames.contains("settings") &&
        db.objectStoreNames.contains("workspaceNotes")
      ) {
        const transaction = request.transaction;
        if (transaction) {
          const settingsStore = transaction.objectStore("settings");
          const notesStore = transaction.objectStore("workspaceNotes");
          const contextRequest = settingsStore.get(JIRA_CONTEXT_KEY);
          const settingsRequest = settingsStore.get(SETTINGS_KEY);
          let contextLoaded = false;
          let settingsLoaded = false;
          let migrationStarted = false;
          const migrateLegacyBuckets = () => {
            if (
              migrationStarted ||
              !contextLoaded ||
              !settingsLoaded
            ) {
              return;
            }
            migrationStarted = true;
            const context = contextRequest.result as
              | ActiveJiraContext
              | undefined;
            const settings = settingsRequest.result as
              | ({ id: typeof SETTINGS_KEY } & AppSettings)
              | undefined;
            const scope = normalizeWorkspaceNoteScope(
              context
                ? {
                    jiraSite: context.jiraSite,
                    authorAccountId: context.authorAccountId
                  }
                : undefined
            );
            const configuredSite = settings
              ? jiraSiteFromSettings(settings.jiraBaseUrl)
              : undefined;
            const configuredEmail = settings
              ? normalizedJiraEmail(settings.jiraEmail)
              : undefined;
            if (
              !scope ||
              configuredSite !== scope.jiraSite ||
              configuredEmail !== normalizedJiraEmail(context?.jiraEmail ?? "")
            ) {
              return;
            }

            const cursorRequest = notesStore.openCursor();
            cursorRequest.onsuccess = () => {
              const cursor = cursorRequest.result;
              if (!cursor) {
                return;
              }
              const legacy = cursor.value as StoredWorkspaceNoteBucket;
              const legacySite = workspaceNoteJiraOrigin(legacy.jira?.url);
              if (
                !isLegacyJiraWorkspaceNoteBucket(legacy) ||
                (legacySite && legacySite !== scope.jiraSite)
              ) {
                cursor.continue();
                return;
              }

              const logicalContainerId = legacy.containerId
                .trim()
                .toUpperCase();
              const targetKey = workspaceNoteStorageKey(
                scope,
                logicalContainerId
              );
              const existingRequest = notesStore.get(targetKey);
              existingRequest.onsuccess = () => {
                const existing = existingRequest.result as
                  | StoredWorkspaceNoteBucket
                  | undefined;
                const merged = mergeWorkspaceNoteBuckets(
                  logicalContainerId,
                  existing ? [legacy, existing] : [legacy]
                );
                notesStore.put({
                  ...merged,
                  containerId: targetKey,
                  logicalContainerId,
                  jiraSite: scope.jiraSite,
                  authorAccountId: scope.authorAccountId
                } satisfies StoredWorkspaceNoteBucket);
                cursor.delete();
                cursor.continue();
              };
            };
          };
          contextRequest.onsuccess = () => {
            contextLoaded = true;
            migrateLegacyBuckets();
          };
          settingsRequest.onsuccess = () => {
            settingsLoaded = true;
            migrateLegacyBuckets();
          };
        }
      }
    };

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

  return dbPromise;
};

const readStore = async <T>(storeName: StoreName, key: IDBValidKey) => {
  const db = await openDatabase();

  return new Promise<T | undefined>((resolve, reject) => {
    const transaction = db.transaction(storeName, "readonly");
    const request = transaction.objectStore(storeName).get(key);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result as T | undefined);
  });
};

const writeStore = async <T>(storeName: StoreName, value: T) => trackDataOperation(async () => {
  const db = await openDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, "readwrite");
    const request = transaction.objectStore(storeName).put(value);

    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
  });
});

const addStore = async <T>(storeName: StoreName, value: T) => trackDataOperation(async () => {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, "readwrite");
    const request = transaction.objectStore(storeName).add(value);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
  });
});

const deleteStore = async (storeName: StoreName, key: IDBValidKey) => trackDataOperation(async () => {
  const db = await openDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, "readwrite");
    const request = transaction.objectStore(storeName).delete(key);

    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
  });
});

const readAllStore = async <T>(storeName: StoreName) => {
  const db = await openDatabase();

  return new Promise<T[]>((resolve, reject) => {
    const transaction = db.transaction(storeName, "readonly");
    const request = transaction.objectStore(storeName).getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result as T[]);
  });
};

const readJiraWorklogCache = () => {
  jiraWorklogCachePromise ??= readAllStore<CachedJiraWorklog>("jiraWorklogs");
  return jiraWorklogCachePromise;
};

const invalidateJiraWorklogCache = () => {
  jiraWorklogCachePromise = undefined;
};

export const getSettings = async (): Promise<AppSettings> => {
  const stored = await readStore<AppSettings & { id: string }>("settings", SETTINGS_KEY);
  const { id: _id, ...settings } = stored ?? { id: SETTINGS_KEY, ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...settings,
    // Settings saved before Labs existed keep every feature on (undefined);
    // only a fresh install starts from the focused DEFAULT_SETTINGS.labs.
    labs: stored ? settings.labs : DEFAULT_SETTINGS.labs,
    workingDays: normalizeWorkingDays(settings.workingDays)
  };
};

export const saveSettings = (settings: AppSettings) => {
  return writeStore("settings", {
    id: SETTINGS_KEY,
    ...settings,
    workingDays: normalizeWorkingDays(settings.workingDays)
  });
};

export const getWeekOverride = async (weekKey: string): Promise<WeekOverride> => {
  return (await readStore<WeekOverride>("weekOverrides", weekKey)) ?? { weekKey, skippedDates: [] };
};

export const getWeekOverrides = () => readAllStore<WeekOverride>("weekOverrides");

export const saveWeekOverride = (override: WeekOverride) => {
  return writeStore("weekOverrides", override);
};

const rawCachedWorklog = (worklog: JiraWorklog): JiraWorklog => {
  const { allocation: _allocation, ...raw } = worklog;
  return raw;
};

const jiraSiteFromUrl = workspaceNoteJiraOrigin;

const jiraSiteFromWorklog = (worklog?: JiraWorklog) => jiraSiteFromUrl(worklog?.issueUrl);

const jiraSiteForResult = (result?: SyncResult) =>
  result?.jiraSite ??
  result?.sourceWorklogs?.map(jiraSiteFromWorklog).find((site): site is string => Boolean(site)) ??
  Object.values(result?.daySummaries ?? {})
    .flatMap((bucket) => bucket.worklogs)
    .map(jiraSiteFromWorklog)
    .find((site): site is string => Boolean(site)) ??
  Object.values(result?.daySummaries ?? {})
    .flatMap((bucket) => bucket.issues)
    .map((issue) => jiraSiteFromUrl(issue.url))
    .find((site): site is string => Boolean(site));

const jiraSiteFromSettings = (rawSite: string) => {
  const trimmed = rawSite.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return undefined;
  }
  const candidate = trimmed.includes("://")
    ? trimmed
    : `https://${trimmed.includes(".") ? trimmed : `${trimmed}.atlassian.net`}`;
  try {
    return new URL(candidate).origin;
  } catch {
    return undefined;
  }
};

const normalizedJiraEmail = (email: string) => email.trim().toLocaleLowerCase();

const getConfiguredJiraContext = async () => {
  const [settings, storedContext] = await Promise.all([
    getSettings(),
    readStore<ActiveJiraContext>("settings", JIRA_CONTEXT_KEY)
  ]);
  const jiraSite = jiraSiteFromSettings(settings.jiraBaseUrl);
  const jiraEmail = normalizedJiraEmail(settings.jiraEmail);
  const storedJiraSite = workspaceNoteJiraOrigin(storedContext?.jiraSite);
  const activeContext =
    storedContext &&
    storedJiraSite &&
    storedJiraSite === jiraSite &&
    normalizedJiraEmail(storedContext.jiraEmail) === jiraEmail
      ? { ...storedContext, jiraSite: storedJiraSite }
      : undefined;
  return { jiraSite, jiraEmail, activeContext, hasStoredContext: Boolean(storedContext) };
};

export const getWorkspaceNoteJiraScope = async (): Promise<
  WorkspaceNoteJiraScope | undefined
> => {
  const { activeContext } = await getConfiguredJiraContext();
  return normalizeWorkspaceNoteScope(
    activeContext
      ? {
          jiraSite: activeContext.jiraSite,
          authorAccountId: activeContext.authorAccountId
        }
      : undefined
  );
};

const resolveWorkspaceNoteJiraScope = (
  scope?: WorkspaceNoteJiraScope | null
) =>
  scope === undefined
    ? getWorkspaceNoteJiraScope()
    : Promise.resolve(scope ? normalizeWorkspaceNoteScope(scope) : undefined);

const saveActiveJiraContext = async (result: SyncResult) => {
  const jiraSite = jiraSiteForResult(result);
  if (!jiraSite || !result.accountId) {
    return;
  }
  const settings = await getSettings();
  if (jiraSiteFromSettings(settings.jiraBaseUrl) !== jiraSite) {
    return;
  }
  await writeStore("settings", {
    id: JIRA_CONTEXT_KEY,
    jiraSite,
    authorAccountId: result.accountId,
    jiraEmail: normalizedJiraEmail(settings.jiraEmail),
    syncedAt: result.syncedAt
  } satisfies ActiveJiraContext);
};

const jiraWorklogCacheKey = (jiraSite: string, worklogId: string) => JSON.stringify([jiraSite, worklogId]);

const summarizeWorklogsForWeek = (
  sourceWorklogs: JiraWorklog[],
  weekStart: Date,
  weekEndExclusive: Date
) => {
  const daySummaries: SyncResult["daySummaries"] = {};
  const visibleWorklogIds = new Set<string>();
  const visibleIssueKeys = new Set<string>();

  for (const worklog of sourceWorklogs) {
    const started = new Date(worklog.started);
    if (Number.isNaN(started.getTime()) || started < weekStart || started >= weekEndExclusive) {
      continue;
    }

    const dateKey = toLocalDateKey(started);
    const bucket = daySummaries[dateKey] ?? { trackedSeconds: 0, issues: [], worklogs: [] };
    bucket.trackedSeconds += worklog.timeSpentSeconds;
    bucket.worklogs.push(worklog);

    const issue = bucket.issues.find((candidate) => candidate.key === worklog.issueKey);
    if (issue) {
      issue.loggedSeconds += worklog.timeSpentSeconds;
      if (worklog.comment) {
        issue.comments = Array.from(new Set([...(issue.comments ?? []), worklog.comment]));
      }
    } else {
      bucket.issues.push({
        id: worklog.issueId,
        key: worklog.issueKey,
        summary: worklog.issueSummary,
        url: worklog.issueUrl,
        issueType: worklog.issueType,
        epic: worklog.epic,
        loggedSeconds: worklog.timeSpentSeconds,
        comments: worklog.comment ? [worklog.comment] : []
      });
    }

    daySummaries[dateKey] = bucket;
    visibleWorklogIds.add(worklog.id);
    visibleIssueKeys.add(worklog.issueKey);
  }

  for (const bucket of Object.values(daySummaries)) {
    bucket.worklogs.sort(
      (left, right) => new Date(left.started).getTime() - new Date(right.started).getTime()
    );
  }

  return {
    daySummaries,
    trackedSeconds: Object.values(daySummaries).reduce(
      (total, bucket) => total + bucket.trackedSeconds,
      0
    ),
    issueCount: visibleIssueKeys.size,
    worklogCount: visibleWorklogIds.size
  };
};

const reconcileJiraWorklogCache = async (result: SyncResult) => {
  const jiraSite = jiraSiteForResult(result);
  if (!result.sourceWorklogs || !jiraSite) {
    return;
  }

  const db = await openDatabase();
  const existing = await readJiraWorklogCache();
  const incoming = result.sourceWorklogs.map(rawCachedWorklog).map(
    (worklog): CachedJiraWorklog => ({
      cacheKey: jiraWorklogCacheKey(jiraSite, worklog.id),
      jiraSite,
      authorAccountId: worklog.authorAccountId,
      worklog
    })
  );
  const incomingKeys = new Set(incoming.map((entry) => entry.cacheKey));
  const scanStart = result.scanStartISO ? new Date(result.scanStartISO) : undefined;
  const scanEnd = result.scanEndExclusiveISO ? new Date(result.scanEndExclusiveISO) : undefined;

  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("jiraWorklogs", "readwrite");
    const store = transaction.objectStore("jiraWorklogs");

    if (scanStart && scanEnd && !Number.isNaN(scanStart.getTime()) && !Number.isNaN(scanEnd.getTime())) {
      for (const entry of existing) {
        const started = new Date(entry.worklog.started);
        if (
          entry.jiraSite === jiraSite &&
          entry.authorAccountId === result.accountId &&
          started >= scanStart &&
          started < scanEnd &&
          !incomingKeys.has(entry.cacheKey)
        ) {
          store.delete(entry.cacheKey);
        }
      }
    }

    for (const entry of incoming) {
      store.put(entry);
    }

    transaction.onerror = () => {
      invalidateJiraWorklogCache();
      reject(transaction.error);
    };
    transaction.oncomplete = () => {
      invalidateJiraWorklogCache();
      resolve();
    };
  });
};

export const getSyncResult = async (weekKey: string) => {
  let stored = await readStore<SyncResult>("syncResults", weekKey);
  const configuredContext = await getConfiguredJiraContext();
  let accountId = configuredContext.activeContext?.authorAccountId;
  let jiraSite = configuredContext.activeContext?.jiraSite;

  if (!configuredContext.activeContext) {
    if (configuredContext.hasStoredContext) {
      return undefined;
    }
    const storedSite = jiraSiteForResult(stored);
    if (
      !stored ||
      (storedSite && configuredContext.jiraSite && storedSite !== configuredContext.jiraSite)
    ) {
      return undefined;
    }
    // A legacy stored week without site context remains usable as-is, but must
    // never be combined with or used to synthesize from a global ledger.
    return stored;
  }

  const storedSite = jiraSiteForResult(stored);
  if (
    stored &&
    (stored.accountId !== accountId || (storedSite !== undefined && storedSite !== jiraSite))
  ) {
    stored = undefined;
  }

  if (!accountId || !jiraSite) {
    return stored;
  }

  // All week loaders share one in-memory ledger read. Persisted sync results
  // remain the source of truth for which dates Jira was actually scanned.
  const [cachedEntries, persistedResults] = await Promise.all([
    readJiraWorklogCache(),
    readAllStore<SyncResult>("syncResults")
  ]);
  const ledgerWorklogs = cachedEntries
    .filter((entry) => entry.jiraSite === jiraSite && entry.authorAccountId === accountId)
    .map((entry) => entry.worklog);
  const isLegacyStored = Boolean(stored && (!stored.jiraSite || stored.sourceWorklogs === undefined));
  const legacyStoredWorklogs = isLegacyStored
    ? Object.values(stored?.daySummaries ?? {})
        .flatMap((bucket) => bucket.worklogs)
        .filter((worklog) => worklog.authorAccountId === accountId)
        .map(rawCachedWorklog)
    : [];
  const sourceWorklogs = [
    ...new Map(
      [...legacyStoredWorklogs, ...ledgerWorklogs].map((worklog) => [worklog.id, worklog])
    ).values()
  ];

  const weekStart = fromLocalDateKey(weekKey);
  const weekEndExclusive = addDays(weekStart, 7);
  const coveringScan = persistedResults
    .filter((result) => result.accountId === accountId && jiraSiteForResult(result) === jiraSite)
    .flatMap((result) => {
      if (!result.scanStartISO || !result.scanEndExclusiveISO) return [];
      const start = new Date(result.scanStartISO);
      const end = new Date(result.scanEndExclusiveISO);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= weekEndExclusive || end <= weekStart) return [];
      const overlapStart = start > weekStart ? start : weekStart;
      const overlapEnd = end < weekEndExclusive ? end : weekEndExclusive;
      return [{ result, overlapMs: overlapEnd.getTime() - overlapStart.getTime() }];
    })
    .sort((left, right) =>
      right.overlapMs - left.overlapMs || right.result.syncedAt.localeCompare(left.result.syncedAt)
    )[0]?.result;
  if (!stored && sourceWorklogs.length === 0 && !coveringScan) {
    return undefined;
  }

  const summary = summarizeWorklogsForWeek(sourceWorklogs, weekStart, weekEndExclusive);

  if (stored) {
    if (
      isLegacyStored &&
      legacyStoredWorklogs.length === 0 &&
      Object.keys(stored.daySummaries).length > 0 &&
      Object.keys(summary.daySummaries).length === 0
    ) {
      return stored;
    }
    return {
      ...stored,
      jiraSite,
      trackedSeconds: summary.trackedSeconds,
      issueCount: summary.issueCount,
      worklogCount: summary.worklogCount,
      daySummaries: summary.daySummaries,
      sourceWorklogs,
      ...(coveringScan ? {
        scanStartISO: coveringScan.scanStartISO,
        scanEndExclusiveISO: coveringScan.scanEndExclusiveISO,
        worklogSyncCursorMs: coveringScan.worklogSyncCursorMs ?? stored.worklogSyncCursorMs,
        diagnostics: coveringScan.diagnostics ?? stored.diagnostics
      } : {})
    };
  }

  const sourceSyncedAt = sourceWorklogs.reduce(
    (latest, worklog) => {
      const candidate = worklog.updated ?? worklog.created;
      const candidateTime = candidate ? new Date(candidate).getTime() : Number.NaN;
      return candidate && Number.isFinite(candidateTime) && candidateTime > latest.time
        ? { time: candidateTime, value: candidate }
        : latest;
    },
    { time: 0, value: new Date(0).toISOString() }
  ).value;
  const syncedAt = sourceWorklogs.length ? sourceSyncedAt : coveringScan?.syncedAt ?? sourceSyncedAt;

  return {
    weekKey,
    weekStartISO: weekStart.toISOString(),
    weekEndExclusiveISO: weekEndExclusive.toISOString(),
    syncedAt,
    accountId,
    jiraSite,
    trackedSeconds: summary.trackedSeconds,
    issueCount: summary.issueCount,
    worklogCount: summary.worklogCount,
    daySummaries: summary.daySummaries,
    sourceWorklogs,
    ...(coveringScan ? {
      scanStartISO: coveringScan.scanStartISO,
      scanEndExclusiveISO: coveringScan.scanEndExclusiveISO,
      worklogSyncCursorMs: coveringScan.worklogSyncCursorMs,
      diagnostics: coveringScan.diagnostics
    } : {})
  } satisfies SyncResult;
};

export const saveSyncResult = async (result: SyncResult) => trackDataOperation(async () => {
  // A failed week write must not leave its parallel ledger write running past a restore.
  const writes = await Promise.allSettled([
    writeStore("syncResults", result),
    reconcileJiraWorklogCache(result),
    saveActiveJiraContext(result)
  ]);
  const failed = writes.find((write) => write.status === "rejected");
  if (failed?.status === "rejected") throw failed.reason;
});

export const getWorklogAllocationPreferences = () =>
  readAllStore<WorklogAllocationPreference>("worklogAllocationPreferences");

export const saveWorklogAllocationPreference = (preference: WorklogAllocationPreference) =>
  writeStore("worklogAllocationPreferences", preference);

export const deleteWorklogAllocationPreference = (preferenceKey: string) =>
  deleteStore("worklogAllocationPreferences", preferenceKey);

export const getJiraActivityResult = (weekKey: string) => {
  return readStore<JiraActivitySyncResult>("jiraActivityResults", weekKey);
};

export const saveJiraActivityResult = (result: JiraActivitySyncResult) => {
  return writeStore("jiraActivityResults", result);
};

export const getBitbucketReviewResult = (weekKey: string) => {
  return readStore<BitbucketReviewSyncResult>("bitbucketReviewResults", weekKey);
};

export const getBitbucketReviewResults = () =>
  readAllStore<BitbucketReviewSyncResult>("bitbucketReviewResults");

export const saveBitbucketReviewResult = (result: BitbucketReviewSyncResult) => {
  return writeStore("bitbucketReviewResults", result);
};

export const getFavoriteKeys = async (): Promise<string[]> => {
  const stored = await readStore<{ id: string; keys: string[] }>("favorites", FAVORITES_KEY);
  return stored?.keys ?? [];
};

export const saveFavoriteKeys = (keys: string[]) => {
  return writeStore("favorites", { id: FAVORITES_KEY, keys });
};

export const getPersonalNotes = async (weekKey: string): Promise<PersonalNote[]> => {
  const stored = await readStore<{ weekKey: string; notes: PersonalNote[] }>("personalNotes", weekKey);
  return stored?.notes ?? [];
};

export const savePersonalNotes = (weekKey: string, notes: PersonalNote[]) => {
  return writeStore("personalNotes", { weekKey, notes });
};

const encodeWorkspaceNoteBucket = (
  bucket: WorkspaceNoteBucket,
  scope?: WorkspaceNoteJiraScope
): StoredWorkspaceNoteBucket => {
  if (isGlobalWorkspaceNoteContainerId(bucket.containerId)) {
    return { ...bucket };
  }
  if (!scope) {
    throw new Error(
      "Sync Jira once before saving ticket notes for this account."
    );
  }
  const logicalContainerId = bucket.containerId.trim().toUpperCase();
  return {
    ...bucket,
    containerId: workspaceNoteStorageKey(scope, logicalContainerId),
    logicalContainerId,
    jiraSite: scope.jiraSite,
    authorAccountId: scope.authorAccountId
  };
};

const decodeWorkspaceNoteBucket = (
  bucket: StoredWorkspaceNoteBucket
): WorkspaceNoteBucket => ({
  containerId: logicalWorkspaceNoteContainerId(bucket),
  jira: bucket.jira,
  document: bucket.document,
  notes: bucket.notes
});

export const getWorkspaceNoteBuckets = async (
  scope?: WorkspaceNoteJiraScope | null
): Promise<WorkspaceNoteBucket[]> => {
  const [storedBuckets, resolvedScope] = await Promise.all([
    readAllStore<StoredWorkspaceNoteBucket>("workspaceNotes"),
    resolveWorkspaceNoteJiraScope(scope)
  ]);
  const globalBuckets = storedBuckets
    .filter(
      (bucket) =>
        !bucket.logicalContainerId &&
        isGlobalWorkspaceNoteContainerId(bucket.containerId)
    )
    .map(decodeWorkspaceNoteBucket);

  if (!resolvedScope) {
    return globalBuckets;
  }

  const scopedBuckets = storedBuckets
    .filter(
      (bucket) =>
        Boolean(bucket.logicalContainerId) &&
        bucket.jiraSite === resolvedScope.jiraSite &&
        bucket.authorAccountId === resolvedScope.authorAccountId
    )
    .map(decodeWorkspaceNoteBucket);

  return [...globalBuckets, ...scopedBuckets];
};

export const saveWorkspaceNoteBucket = async (
  bucket: WorkspaceNoteBucket,
  scope?: WorkspaceNoteJiraScope | null
) => trackDataOperation(async () => {
  const resolvedScope = isGlobalWorkspaceNoteContainerId(bucket.containerId)
    ? undefined
    : await resolveWorkspaceNoteJiraScope(scope);
  return writeStore(
    "workspaceNotes",
    encodeWorkspaceNoteBucket(bucket, resolvedScope)
  );
});

export const saveWorkspaceNoteBuckets = async (
  buckets: WorkspaceNoteBucket[],
  scope?: WorkspaceNoteJiraScope | null
) => trackDataOperation(async () => {
  const needsJiraScope = buckets.some(
    (bucket) => !isGlobalWorkspaceNoteContainerId(bucket.containerId)
  );
  const resolvedScope = needsJiraScope
    ? await resolveWorkspaceNoteJiraScope(scope)
    : undefined;
  const encodedBuckets = buckets.map((bucket) =>
    encodeWorkspaceNoteBucket(bucket, resolvedScope)
  );
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("workspaceNotes", "readwrite");
    const store = transaction.objectStore("workspaceNotes");
    for (const bucket of encodedBuckets) {
      store.put(bucket);
    }
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Could not save local notes."));
    transaction.oncomplete = () => resolve();
  });
});

export const deleteWorkspaceNoteBucket = async (
  containerId: string,
  scope?: WorkspaceNoteJiraScope | null
) => trackDataOperation(async () => {
  if (isGlobalWorkspaceNoteContainerId(containerId)) {
    return deleteStore("workspaceNotes", containerId);
  }
  const resolvedScope = await resolveWorkspaceNoteJiraScope(scope);
  if (!resolvedScope) {
    throw new Error(
      "Sync Jira once before deleting ticket notes for this account."
    );
  }
  return deleteStore(
    "workspaceNotes",
    workspaceNoteStorageKey(resolvedScope, containerId)
  );
});

export const getNoteNotebooks = async (): Promise<NoteNotebook[]> => {
  const stored = await readStore<{ id: string; notebooks: NoteNotebook[] }>(
    "noteNotebooks",
    NOTEBOOKS_KEY
  );
  return stored?.notebooks ?? [];
};

export const saveNoteNotebooks = (notebooks: NoteNotebook[]) =>
  writeStore("noteNotebooks", { id: NOTEBOOKS_KEY, notebooks });

/**
 * Builds the Notes workspace's all-time ticket activity index from the
 * site/account-scoped local Jira ledger. Only issue metadata and worklog totals
 * leave this storage layer; settings and credentials never do.
 */
export const getNoteTicketActivity = async (
  scope?: WorkspaceNoteJiraScope | null
): Promise<NoteTicketActivity[]> => {
  const resolvedScope = await resolveWorkspaceNoteJiraScope(scope);
  if (!resolvedScope) {
    return [];
  }

  const cachedEntries = await readJiraWorklogCache();
  const activity = new Map<
    string,
    NoteTicketActivity & { lastWorkedTime: number }
  >();

  for (const entry of cachedEntries) {
    if (
      entry.jiraSite !== resolvedScope.jiraSite ||
      entry.authorAccountId !== resolvedScope.authorAccountId
    ) {
      continue;
    }

    const worklog = entry.worklog;
    const key = worklog.issueKey.trim().toUpperCase();
    const lastWorkedTime = Date.parse(worklog.started);
    if (!key || !Number.isFinite(lastWorkedTime)) {
      continue;
    }

    const existing = activity.get(key);
    const loggedSeconds = Number.isFinite(worklog.timeSpentSeconds)
      ? Math.max(0, worklog.timeSpentSeconds)
      : 0;
    const useThisSnapshot = !existing || lastWorkedTime >= existing.lastWorkedTime;

    if (!existing) {
      activity.set(key, {
        key,
        summary: worklog.issueSummary.trim() || key,
        url: worklog.issueUrl,
        issueType: worklog.issueType,
        epic: worklog.epic,
        lastWorkedAt: worklog.started,
        lastWorkedTime,
        loggedSeconds
      });
      continue;
    }

    existing.loggedSeconds += loggedSeconds;
    if (useThisSnapshot) {
      existing.summary = worklog.issueSummary.trim() || existing.summary;
      existing.url = worklog.issueUrl ?? existing.url;
      existing.issueType = worklog.issueType ?? existing.issueType;
      existing.epic = worklog.epic ?? existing.epic;
      existing.lastWorkedAt = worklog.started;
      existing.lastWorkedTime = lastWorkedTime;
    }
  }

  return [...activity.values()]
    .sort(
      (left, right) =>
        right.lastWorkedTime - left.lastWorkedTime ||
        left.key.localeCompare(right.key, undefined, { numeric: true })
    )
    .map(({ lastWorkedTime: _lastWorkedTime, ...item }) => item);
};

export const getRecurringEvents = async (): Promise<RecurringEvent[] | undefined> => {
  const stored = await readStore<{ id: string; events: RecurringEvent[] }>(
    "recurringEvents",
    RECURRING_EVENTS_KEY
  );
  return stored?.events;
};

export const saveRecurringEvents = (events: RecurringEvent[]) => {
  return writeStore("recurringEvents", { id: RECURRING_EVENTS_KEY, events });
};

export const getRecurringOccurrences = async (weekKey: string): Promise<RecurringOccurrence[]> => {
  const stored = await readStore<{ weekKey: string; occurrences: RecurringOccurrence[] }>(
    "recurringOccurrences",
    weekKey
  );
  return stored?.occurrences ?? [];
};

export const saveRecurringOccurrences = (weekKey: string, occurrences: RecurringOccurrence[]) => {
  return writeStore("recurringOccurrences", { weekKey, occurrences });
};

interface StoredReconstructDraft {
  placements: Record<string, number>;
  /** signalId → overridden duration in minutes (optional; falls back to the estimate). */
  durations: Record<string, number>;
}

/** Per-day Day-Reconstruction draft: signal placements + duration overrides. */
export const getReconstructDraft = async (dateKey: string): Promise<StoredReconstructDraft | undefined> => {
  const stored = await readStore<{ dateKey: string } & Partial<StoredReconstructDraft>>("reconstructDrafts", dateKey);
  if (!stored) {
    return undefined;
  }
  return { placements: stored.placements ?? {}, durations: stored.durations ?? {} };
};

export const saveReconstructDraft = (
  dateKey: string,
  placements: Record<string, number>,
  durations: Record<string, number>
) => {
  return writeStore("reconstructDrafts", { dateKey, placements, durations });
};

interface StoredAiDrafts {
  entries: Record<string, string>;
  gaps: Record<string, string>;
}

/** Per-day cached local-AI drafts (signalId → prose, hour → gap note). */
export const getReconstructAiDrafts = async (dateKey: string): Promise<StoredAiDrafts | undefined> => {
  const stored = await readStore<{ dateKey: string; drafts: StoredAiDrafts }>("reconstructAiDrafts", dateKey);
  return stored?.drafts;
};

export const saveReconstructAiDrafts = (dateKey: string, drafts: StoredAiDrafts) => {
  return writeStore("reconstructAiDrafts", { dateKey, drafts });
};

export const getRecapDraft = (intervalKey: string): Promise<RecapDraftRecord | undefined> =>
  readStore<RecapDraftRecord>("recapDrafts", intervalKey);

export const saveRecapDraft = (draft: RecapDraftRecord) => writeStore("recapDrafts", draft);

export const getSavedRecaps = async (): Promise<SavedRecap[]> =>
  (await readAllStore<SavedRecap>("savedRecaps")).sort((a, b) => b.savedAt.localeCompare(a.savedAt));

export const saveSavedRecap = (recap: SavedRecap) => addStore("savedRecaps", recap);

export const getPrAnalyticsCache = (cacheKey: string) => readStore<PrAnalyticsCache>("prAnalytics", cacheKey);

/** Replace one repository atomically; a new verified account discards the old account's data. */
export const savePrAnalyticsRepository = async (cacheKey: string, result: PrAnalyticsRepository) => trackDataOperation(async () => {
  const db = await openDatabase();
  return new Promise<PrAnalyticsCache>((resolve, reject) => {
    const transaction = db.transaction("prAnalytics", "readwrite");
    const store = transaction.objectStore("prAnalytics");
    const request = store.get(cacheKey);
    let saved: PrAnalyticsCache;
    request.onsuccess = () => {
      const prior = request.result as PrAnalyticsCache | undefined;
      const accountKey = analyticsUserKey(result.user);
      const repositories = prior?.accountKey === accountKey ? prior.repositories : [];
      saved = { cacheKey, accountKey, repositories: [...repositories.filter((r) => r.repository !== result.repository), result] };
      store.put(saved);
    };
    transaction.oncomplete = () => resolve(saved);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error("Analytics cache write was interrupted."));
  });
});


/** Raw records preserve all weeks and account scopes, including quarantined legacy notes. */
export const createBackupSnapshot = async (appVersion: string, storage: Storage): Promise<AppBackup> => {
  const db = await openDatabase();
  const names = Object.keys(BACKUP_STORE_KEYS) as (keyof BackupStores)[];
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(names, "readonly");
    const stores = {} as BackupStores;
    const preferences = readBackupPreferences(storage);
    for (const name of names) {
      const request = transaction.objectStore(name).getAll();
      request.onsuccess = () => { stores[name] = request.result; };
    }
    transaction.oncomplete = () => {
      try {
        resolve(validateBackup({ format: "yesterlog-backup", version: 1, appVersion,
          dbVersion: DB_VERSION, exportedAt: new Date().toISOString(),
          stores: sanitizeBackupStores(stores), preferences }));
      } catch (error) { reject(error); }
    };
    transaction.onabort = () => reject(transaction.error ?? new Error("Could not read the backup."));
  });
};

export const restoreBackupSnapshot = async (input: AppBackup) => {
  const backup = validateBackup(input);
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(Object.keys(BACKUP_STORE_KEYS), "readwrite");
    transaction.onabort = () => reject(transaction.error ?? new Error("Restore failed; your previous data was preserved."));
    transaction.oncomplete = () => { invalidateJiraWorklogCache(); resolve(); };
    try {
      for (const name of Object.keys(BACKUP_STORE_KEYS) as (keyof BackupStores)[]) {
        const store = transaction.objectStore(name);
        store.clear();
        for (const row of backup.stores[name]) store.add(row);
      }
      transaction.objectStore("settings").put({ id: RESTORE_PREFERENCES_KEY, preferences: backup.preferences });
    } catch (error) {
      transaction.abort();
      reject(error);
    }
  });
};

/** Durable handoff: retry on startup if localStorage was unavailable after the DB commit. */
export const applyRestoredPreferences = async (storage: Storage) => {
  const pending = await readStore<{ id: string; preferences: Record<string, string> }>("settings", RESTORE_PREFERENCES_KEY);
  if (!pending) return;
  if (!pending.preferences || Object.entries(pending.preferences).some(([key, value]) => !isBackupPreference(key) || typeof value !== "string")) {
    throw new Error("The restored UI preferences are invalid.");
  }
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
  for (const key of keys) if (key && isBackupPreference(key)) storage.removeItem(key);
  for (const [key, value] of Object.entries(pending.preferences)) storage.setItem(key, value);
  await deleteStore("settings", RESTORE_PREFERENCES_KEY);
};

export const hasAnalyticsCacheForConnection = async (connection: string) =>
  (await readAllStore<PrAnalyticsCache>("prAnalytics")).some((cache) => {
    try { return JSON.parse(cache.cacheKey)[0] === connection; } catch { return false; }
  });

/** Rebind only after the native Bitbucket identity has been verified. */
export const reuseVerifiedAnalyticsCache = async (connection: string, cacheKey: string, accountId: string) => trackDataOperation(async () => {
  const caches = await readAllStore<PrAnalyticsCache>("prAnalytics");
  const repositories = new Map<string, PrAnalyticsRepository>();
  for (const cache of caches) {
    let cacheConnection: unknown;
    try { [cacheConnection] = JSON.parse(cache.cacheKey); } catch { continue; }
    if (cacheConnection !== connection || cache.accountKey !== accountId) continue;
    for (const repository of cache.repositories) {
      if (analyticsUserKey(repository.user) !== accountId) continue;
      const existing = repositories.get(repository.repository);
      if (!existing || repository.syncedAt > existing.syncedAt) repositories.set(repository.repository, repository);
    }
  }
  if (!repositories.size) return undefined;
  const rebound: PrAnalyticsCache = { cacheKey, accountKey: accountId, repositories: [...repositories.values()] };
  await writeStore("prAnalytics", rebound);
  return rebound;
});
