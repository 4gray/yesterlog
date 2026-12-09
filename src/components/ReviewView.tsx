import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Tooltip } from "./Tooltip";
import { Check, CircleHelp, ExternalLink, Loader2, RotateCw, X } from "lucide-react";
import type {
  AppSettings,
  BitbucketReviewSession,
  BitbucketReviewSyncResult,
  BitbucketReviewTargetMode,
  JiraIssueTypeInfo
} from "../../shared/types";
import { getReviewStats, getReviewTargetIssueKey } from "../domain/bitbucketReview";
import {
  formatClock,
  formatDuration,
  formatHm24,
  formatWeekRangeCompact,
  fromLocalDateKey,
  getIsoWeekNumber,
  toLocalDateKey
} from "../utils/date";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Modal } from "./Modal";
import { TicketKeyLink } from "./TicketKeyLink";
import { WeekNavigator } from "./WeekNavigator";
import { PageHeader } from "./PageHeader";
import { APP_LOCALE } from "../utils/locale";

interface ReviewViewProps {
  weekKey: string;
  weekStartISO: string;
  settings: AppSettings;
  result?: BitbucketReviewSyncResult;
  issueUrlsByKey: Record<string, string>;
  issueTypesByKey: Record<string, JiraIssueTypeInfo>;
  isConfigured: boolean;
  isSyncing: boolean;
  isLogging: boolean;
  targetMode: BitbucketReviewTargetMode;
  onTargetModeChange: (mode: BitbucketReviewTargetMode) => void;
  onSync: () => void;
  onLogSessions: (
    sessionIds: string[],
    targetMode: BitbucketReviewTargetMode,
    durationOverrides: Record<string, number>,
    startedISOOverrides: Record<string, string>
  ) => Promise<boolean>;
  onPreviousWeek: () => void;
  onCurrentWeek: () => void;
  onNextWeek: () => void;
}

const groupSessionsByDate = (sessions: BitbucketReviewSession[]) => {
  const groups = new Map<string, BitbucketReviewSession[]>();

  for (const session of sessions) {
    const group = groups.get(session.dateKey) ?? [];
    group.push(session);
    groups.set(session.dateKey, group);
  }

  return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right));
};

const confidenceCopy: Record<BitbucketReviewSession["confidence"], string> = {
  high: "HIGH",
  medium: "MED",
  low: "LOW"
};

const getDayTotalSeconds = (sessions: BitbucketReviewSession[]) =>
  sessions.reduce((sum, session) => sum + session.estimatedSeconds, 0);

const EMPTY_REVIEW_SESSIONS: BitbucketReviewSession[] = [];

const areSameIds = (left: string[], right: string[]) =>
  left.length === right.length && left.every((id, index) => id === right[index]);

type ReviewOwnershipFilter = "reviewed-by-me" | "my-pull-requests";

type ReviewDialogState =
  | { kind: "log" }
  | { kind: "target"; mode: BitbucketReviewTargetMode }
  | { kind: "estimate-info" }
  | undefined;

type ReviewDurationUnit = "m" | "h";

const ownershipFilterCopy: Record<ReviewOwnershipFilter, string> = {
  "reviewed-by-me": "Reviewed by me",
  "my-pull-requests": "My PRs"
};

const reviewDurationPresets = [
  { label: "0.5h", seconds: 30 * 60 },
  { label: "1h", seconds: 60 * 60 },
  { label: "2h", seconds: 2 * 60 * 60 },
  { label: "3h", seconds: 3 * 60 * 60 }
];

const targetModeCopy: Record<BitbucketReviewTargetMode, string> = {
  "reviewed-ticket": "The reviewed ticket",
  "review-bucket": "Code review bucket"
};

const getTargetModeHint = (settings: AppSettings, mode: BitbucketReviewTargetMode) =>
  mode === "review-bucket"
    ? settings.bitbucketReviewBucketIssueKey.trim().toUpperCase() || "review bucket"
    : "Each review goes to its PR ticket";

const getSessionAuthorLabel = (session: BitbucketReviewSession) => {
  if (session.isPullRequestAuthor) {
    return "author: you";
  }

  return `author: ${session.pullRequestAuthorDisplayName?.trim() || "unknown"}`;
};

const filterReviewSessions = (sessions: BitbucketReviewSession[], filter: ReviewOwnershipFilter) =>
  filter === "my-pull-requests"
    ? sessions.filter((session) => session.isPullRequestAuthor)
    : sessions.filter((session) => !session.isPullRequestAuthor);

const buildFilteredResult = (
  result: BitbucketReviewSyncResult | undefined,
  sessions: BitbucketReviewSession[]
): BitbucketReviewSyncResult | undefined =>
  result
    ? {
        ...result,
        sessionCount: sessions.length,
        sessions
      }
    : undefined;

const applyReviewSessionOverrides = (
  sessions: BitbucketReviewSession[],
  durationOverrides: Record<string, number>,
  startedISOOverrides: Record<string, string>
) =>
  sessions.map((session) => {
    const overrideSeconds = durationOverrides[session.id];
    const overrideStartedISO = startedISOOverrides[session.id];
    const hasDurationOverride = Boolean(overrideSeconds && overrideSeconds > 0);
    const hasStartedISOOverride = Boolean(
      overrideStartedISO && !Number.isNaN(new Date(overrideStartedISO).getTime())
    );

    if (!hasDurationOverride && !hasStartedISOOverride) {
      return session;
    }

    return {
      ...session,
      ...(hasDurationOverride ? { estimatedSeconds: overrideSeconds } : {}),
      ...(hasStartedISOOverride ? { startedISO: overrideStartedISO } : {})
    };
  });

const reviewCustomDurationToSeconds = (amountText: string, unit: ReviewDurationUnit) => {
  const amount = Number(amountText);
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }

  return Math.round(amount * (unit === "m" ? 60 : 3600));
};

interface ReviewSessionTargetPreview {
  session: BitbucketReviewSession;
  targetIssueKey?: string;
}

const buildTargetPreview = (
  sessions: BitbucketReviewSession[],
  settings: AppSettings,
  mode: BitbucketReviewTargetMode
): ReviewSessionTargetPreview[] =>
  sessions.map((session) => ({
    session,
    targetIssueKey: getReviewTargetIssueKey(session, settings, mode)
  }));

const formatReviewWorklogDay = (date: Date) =>
  new Intl.DateTimeFormat(APP_LOCALE, {
    weekday: "short",
    month: "short",
    day: "numeric"
  })
    .format(date)
    .toUpperCase();

const getReviewWorklogEnd = (session: BitbucketReviewSession) =>
  new Date(new Date(session.startedISO).getTime() + session.estimatedSeconds * 1000);

const areSameLocalDay = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth() &&
  left.getDate() === right.getDate();

const formatReviewTimeInput = (date: Date) =>
  `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

const reviewStartedISOAtDate = (session: BitbucketReviewSession, dateValue: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
    return undefined;
  }

  const date = fromLocalDateKey(dateValue);
  if (Number.isNaN(date.getTime()) || toLocalDateKey(date) !== dateValue) {
    return undefined;
  }

  const started = new Date(session.startedISO);
  started.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  return started.toISOString();
};

const reviewStartedISOAtTime = (session: BitbucketReviewSession, timeValue: string) => {
  const match = /^(\d{2}):(\d{2})$/.exec(timeValue);
  if (!match) {
    return undefined;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) {
    return undefined;
  }

  const started = new Date(session.startedISO);
  started.setHours(hours, minutes, 0, 0);
  return started.toISOString();
};

const formatReviewWorklogSchedule = (session: BitbucketReviewSession) => {
  const start = new Date(session.startedISO);
  const end = getReviewWorklogEnd(session);

  return areSameLocalDay(start, end)
    ? `${formatReviewWorklogDay(start)} · ${formatHm24(start)}–${formatHm24(end)}`
    : `${formatReviewWorklogDay(start)} · ${formatHm24(start)} → ${formatReviewWorklogDay(end)} · ${formatHm24(end)}`;
};

const getLoggedDurationDeltaClass = (deltaSeconds: number) => {
  if (deltaSeconds > 0) {
    return "is-over";
  }

  if (deltaSeconds < 0) {
    return "is-under";
  }

  return "is-even";
};

const getLoggedDurationDeltaLabel = (deltaSeconds: number) => {
  if (deltaSeconds === 0) {
    return "as suggested";
  }

  const prefix = deltaSeconds > 0 ? "+" : "-";
  return `${prefix}${formatClock(Math.abs(deltaSeconds))}`;
};

interface ReviewDialogFrameProps {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  footerHint: string;
  actions: ReactNode;
}

const ReviewDialogFrame = ({ title, eyebrow, onClose, children, footerHint, actions }: ReviewDialogFrameProps) => (
  <Modal label={title} onClose={onClose} panelClassName="review-dialog-panel">
    <div className="modal-head">
      <div className="modal-title-row">
        <span className="modal-title">{title}</span>
        {eyebrow ? <span className="modal-day">{eyebrow}</span> : null}
      </div>
      <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
        <X size={14} strokeWidth={2.2} />
      </button>
    </div>
    <div className="modal-body review-dialog-body">{children}</div>
    <div className="modal-foot">
      <span className="modal-foot-hint">{footerHint}</span>
      <div className="modal-foot-actions">{actions}</div>
    </div>
  </Modal>
);

interface ReviewPreviewListProps {
  items: ReviewSessionTargetPreview[];
  issueUrlsByKey: Record<string, string>;
  issueTypesByKey: Record<string, JiraIssueTypeInfo>;
  emptyText: string;
  onApplySessionSeconds: (sessionId: string, seconds: number) => void;
  onApplySessionStartedISO?: (sessionId: string, startedISO: string) => void;
}

interface ReviewSessionDurationEditorProps {
  sessionId: string;
  seconds: number;
  onApplySeconds: (sessionId: string, seconds: number) => void;
}

const ReviewSessionDurationEditor = ({ sessionId, seconds, onApplySeconds }: ReviewSessionDurationEditorProps) => {
  const [customOpen, setCustomOpen] = useState(false);
  const [customAmount, setCustomAmount] = useState("1");
  const [customUnit, setCustomUnit] = useState<ReviewDurationUnit>("h");
  const customSeconds = reviewCustomDurationToSeconds(customAmount, customUnit);
  const canApplyCustom = customSeconds > 0;

  return (
    <div className="review-row-duration-editor">
      <div className="review-duration-editor-controls">
        {reviewDurationPresets.map((preset) => (
          <button
            type="button"
            key={preset.label}
            className={seconds === preset.seconds ? "active" : ""}
            onClick={() => onApplySeconds(sessionId, preset.seconds)}
          >
            {preset.label}
          </button>
        ))}
        <button type="button" className={customOpen ? "active" : ""} onClick={() => setCustomOpen((current) => !current)}>
          Custom
        </button>
      </div>

      {customOpen ? (
        <div className="review-duration-custom">
          <input
            type="number"
            min={customUnit === "m" ? "1" : "0.25"}
            step={customUnit === "m" ? "5" : "0.25"}
            inputMode="decimal"
            value={customAmount}
            onChange={(event) => setCustomAmount(event.target.value)}
            aria-label="Custom review duration amount"
          />
          <div className="review-duration-unit-toggle" aria-label="Custom review duration unit">
            {(["m", "h"] as const).map((unit) => (
              <button
                type="button"
                key={unit}
                className={customUnit === unit ? "active" : ""}
                aria-pressed={customUnit === unit}
                onClick={() => setCustomUnit(unit)}
              >
                {unit.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="review-duration-apply"
            onClick={() => onApplySeconds(sessionId, customSeconds)}
            disabled={!canApplyCustom}
          >
            APPLY
          </button>
        </div>
      ) : null}
    </div>
  );
};

interface ReviewWorklogScheduleEditorProps {
  session: BitbucketReviewSession;
  onApplyStartedISO?: (sessionId: string, startedISO: string) => void;
}

const ReviewWorklogScheduleEditor = ({ session, onApplyStartedISO }: ReviewWorklogScheduleEditorProps) => {
  const start = new Date(session.startedISO);
  const end = getReviewWorklogEnd(session);
  const endLabel = areSameLocalDay(start, end)
    ? formatHm24(end)
    : `${formatReviewWorklogDay(end)} · ${formatHm24(end)}`;

  return (
    <div className="review-dialog-schedule" aria-label={`Worklog schedule: ${formatReviewWorklogSchedule(session)}`}>
      <span className="review-dialog-schedule-label">WHEN</span>
      <div className="review-dialog-schedule-controls">
        {onApplyStartedISO ? (
          <>
            <input
              className="review-dialog-schedule-date-input"
              type="date"
              value={toLocalDateKey(start)}
              aria-label={`Worklog date for PR ${session.pullRequestId}`}
              onChange={(event) => {
                const startedISO = reviewStartedISOAtDate(session, event.target.value);
                if (startedISO) {
                  onApplyStartedISO(session.id, startedISO);
                }
              }}
            />
            <input
              className="review-dialog-schedule-time-input"
              type="time"
              step={60}
              value={formatReviewTimeInput(start)}
              aria-label={`Start time for PR ${session.pullRequestId}`}
              onChange={(event) => {
                const startedISO = reviewStartedISOAtTime(session, event.target.value);
                if (startedISO) {
                  onApplyStartedISO(session.id, startedISO);
                }
              }}
            />
          </>
        ) : (
          <>
            <span className="review-dialog-schedule-date">{formatReviewWorklogDay(start)}</span>
            <span>{formatHm24(start)}</span>
          </>
        )}
        <span className="review-dialog-schedule-end-group">
          <span className="review-dialog-schedule-arrow" aria-hidden="true">
            →
          </span>
          <span className="review-dialog-schedule-end">{endLabel}</span>
        </span>
      </div>
    </div>
  );
};

const ReviewPreviewList = ({
  items,
  issueUrlsByKey,
  issueTypesByKey,
  emptyText,
  onApplySessionSeconds,
  onApplySessionStartedISO
}: ReviewPreviewListProps) => {
  if (items.length === 0) {
    return <div className="review-dialog-empty">{emptyText}</div>;
  }

  return (
    <div className="review-dialog-list">
      {items.map(({ session, targetIssueKey }) => (
        <div
          className={`review-dialog-item${onApplySessionStartedISO ? " has-schedule" : ""}`}
          key={session.id}
        >
          <div className="review-dialog-item-main">
            <span className="review-dialog-pr">PR #{session.pullRequestId}</span>
            <strong>{session.pullRequestTitle}</strong>
            <span>
              {session.repositoryName} · {getSessionAuthorLabel(session)}
            </span>
          </div>
          <div className="review-dialog-item-meta">
            <strong>{formatClock(session.estimatedSeconds)}</strong>
            {targetIssueKey ? (
              <TicketKeyLink
                issueKey={targetIssueKey}
                url={issueUrlsByKey[targetIssueKey]}
                issueType={issueTypesByKey[targetIssueKey]}
                keyClassName="review-issue-key"
              />
            ) : (
              <span className="review-missing-target">NO JIRA TARGET</span>
            )}
          </div>
          {onApplySessionStartedISO ? (
            <ReviewWorklogScheduleEditor session={session} onApplyStartedISO={onApplySessionStartedISO} />
          ) : null}
          <ReviewSessionDurationEditor
            sessionId={session.id}
            seconds={session.estimatedSeconds}
            onApplySeconds={onApplySessionSeconds}
          />
        </div>
      ))}
    </div>
  );
};

export const ReviewView = ({
  weekKey,
  weekStartISO,
  settings,
  result,
  issueUrlsByKey,
  issueTypesByKey,
  isConfigured,
  isSyncing,
  isLogging,
  targetMode,
  onTargetModeChange,
  onSync,
  onLogSessions,
  onPreviousWeek,
  onCurrentWeek,
  onNextWeek
}: ReviewViewProps) => {
  const sessions = result?.sessions ?? EMPTY_REVIEW_SESSIONS;
  const [ownershipFilter, setOwnershipFilter] = useState<ReviewOwnershipFilter>("reviewed-by-me");
  const [dialog, setDialog] = useState<ReviewDialogState>();
  const [durationOverrides, setDurationOverrides] = useState<Record<string, number>>({});
  const [startedISOOverrides, setStartedISOOverrides] = useState<Record<string, string>>({});
  const effectiveSessions = useMemo(
    () => applyReviewSessionOverrides(sessions, durationOverrides, startedISOOverrides),
    [durationOverrides, sessions, startedISOOverrides]
  );
  const visibleSessions = useMemo(() => filterReviewSessions(effectiveSessions, ownershipFilter), [effectiveSessions, ownershipFilter]);
  const visibleResult = useMemo(() => buildFilteredResult(result, visibleSessions), [result, visibleSessions]);
  const stats = getReviewStats(visibleResult);
  const weekStart = fromLocalDateKey(weekKey);
  const weekNumber = getIsoWeekNumber(weekStart);
  const rangeLabel = formatWeekRangeCompact(weekStart);
  const groupedSessions = useMemo(() => groupSessionsByDate(visibleSessions), [visibleSessions]);
  const selectableIds = useMemo(
    () =>
      visibleSessions
        .filter((session) => session.status !== "logged" && getReviewTargetIssueKey(session, settings, targetMode))
        .map((session) => session.id),
    [visibleSessions, settings, targetMode]
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() => selectableIds);
  // Week whose selection the user has edited (toggle or a finished log). Until
  // then the selection follows every selectable session; afterwards it is only
  // pruned, so a deliberately empty selection never snaps back to "all".
  const selectionEditedWeek = useRef<string | null>(null);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedSessions = visibleSessions.filter((session) => selectedSet.has(session.id));
  const selectedSeconds = selectedSessions.reduce((sum, session) => sum + session.estimatedSeconds, 0);
  const unloggedVisibleSessions = visibleSessions.filter((session) => session.status !== "logged");
  const hasBucket = Boolean(settings.bitbucketReviewBucketIssueKey.trim());
  const logPreview = useMemo(
    () => buildTargetPreview(selectedSessions, settings, targetMode),
    [selectedSessions, settings, targetMode]
  );
  const pendingTargetMode = dialog?.kind === "target" ? dialog.mode : targetMode;
  const targetPreviewSessions = selectedSessions.length > 0 ? selectedSessions : unloggedVisibleSessions;
  const targetPreview = useMemo(
    () => buildTargetPreview(targetPreviewSessions, settings, pendingTargetMode),
    [pendingTargetMode, settings, targetPreviewSessions]
  );
  const canConfirmLog = logPreview.length > 0 && logPreview.every((item) => item.targetIssueKey);

  useEffect(() => {
    const edited = selectionEditedWeek.current === weekKey;
    setSelectedIds((current) => {
      if (!edited) {
        return areSameIds(current, selectableIds) ? current : selectableIds;
      }

      const selectableSet = new Set(selectableIds);
      const stillSelectable = current.filter((sessionId) => selectableSet.has(sessionId));
      return areSameIds(current, stillSelectable) ? current : stillSelectable;
    });
  }, [selectableIds, weekKey]);

  useEffect(() => {
    const knownSessionIds = new Set(sessions.map((session) => session.id));
    setDurationOverrides((current) => {
      const nextEntries = Object.entries(current).filter(([sessionId]) => knownSessionIds.has(sessionId));
      return nextEntries.length === Object.keys(current).length ? current : Object.fromEntries(nextEntries);
    });
    setStartedISOOverrides((current) => {
      const nextEntries = Object.entries(current).filter(([sessionId]) => knownSessionIds.has(sessionId));
      return nextEntries.length === Object.keys(current).length ? current : Object.fromEntries(nextEntries);
    });
  }, [sessions]);

  const toggleSession = (sessionId: string) => {
    selectionEditedWeek.current = weekKey;
    setSelectedIds((current) =>
      current.includes(sessionId) ? current.filter((candidate) => candidate !== sessionId) : [...current, sessionId]
    );
  };

  const applySessionDuration = (sessionId: string, seconds: number) => {
    if (seconds <= 0) {
      return;
    }

    setDurationOverrides((current) => {
      return {
        ...current,
        [sessionId]: seconds
      };
    });
  };

  const applySessionStartedISO = (sessionId: string, startedISO: string) => {
    setStartedISOOverrides((current) => ({
      ...current,
      [sessionId]: startedISO
    }));
  };

  const openLogDialog = () => {
    if (selectedIds.length === 0) {
      return;
    }

    setDialog({ kind: "log" });
  };

  const confirmLog = async () => {
    if (!canConfirmLog) {
      return;
    }

    const loggedIds = selectedIds;
    const ok = await onLogSessions(loggedIds, targetMode, durationOverrides, startedISOOverrides);
    if (ok) {
      selectionEditedWeek.current = weekKey;
      setSelectedIds([]);
      setDurationOverrides((current) => {
        const next = { ...current };
        for (const sessionId of loggedIds) {
          delete next[sessionId];
        }
        return next;
      });
      setStartedISOOverrides((current) => {
        const next = { ...current };
        for (const sessionId of loggedIds) {
          delete next[sessionId];
        }
        return next;
      });
      setDialog(undefined);
    }
  };

  const openTargetDialog = (mode: BitbucketReviewTargetMode) => {
    setDialog({ kind: "target", mode });
  };

  const confirmTargetMode = () => {
    if (dialog?.kind !== "target") {
      return;
    }

    onTargetModeChange(dialog.mode);
    setDialog(undefined);
  };

  return (
    <div className="view view-scroll">
      <PageHeader
        className="review-header"
        eyebrow={`REVIEW · WEEK ${weekNumber} · ${rangeLabel}`}
        figure={formatDuration(stats.unloggedSeconds / 3600)}
        unit="to log"
        accent="var(--purple)"
        caption={`${stats.unloggedCount} of ${stats.sessionCount} ${stats.sessionCount === 1 ? "session" : "sessions"} not logged yet`}
        controls={
          <>
            <Button variant="secondary" className="sync-button" onClick={onSync} disabled={isSyncing || !isConfigured} title={isConfigured ? "Sync Bitbucket reviews" : "Connect Bitbucket in settings to sync reviews"}>
              {isSyncing ? <Loader2 className="spin" size={14} /> : <RotateCw size={14} strokeWidth={2} />}
              Sync
            </Button>
            <Button variant="primary" className="review-log-button" onClick={openLogDialog} disabled={isLogging || selectedIds.length === 0}>
              {isLogging ? <Loader2 className="spin" size={15} /> : <Check size={15} strokeWidth={2.4} />}
              Log {selectedIds.length} {selectedIds.length === 1 ? "session" : "sessions"}
            </Button>
            <div className="week-divider" />
            <WeekNavigator onPreviousWeek={onPreviousWeek} onCurrentWeek={onCurrentWeek} onNextWeek={onNextWeek} />
          </>
        }
      />

      <div className="review-kpis">
        <div className="review-kpi">
          <div className="kpi-label">Review time</div>
          <div className="kpi-value">{formatDuration(stats.estimatedSeconds / 3600)}</div>
          <div className="kpi-note">from Bitbucket activity</div>
        </div>
        <div className="review-kpi">
          <div className="kpi-label">PRs reviewed</div>
          <div className="kpi-value">{stats.reviewedPullRequestCount}</div>
          <div className="kpi-note">across {stats.repositoryCount} repos</div>
        </div>
        <div className="review-kpi">
          <div className="kpi-label">Selected</div>
          <div className="kpi-value">{formatDuration(selectedSeconds / 3600)}</div>
          <div className="kpi-note">{selectedIds.length} sessions queued</div>
        </div>
        <div className="review-kpi">
          <div className="kpi-label">Avg per session</div>
          <div className="kpi-value">{formatClock(stats.averageSecondsPerSession)}</div>
          <div className="kpi-note">estimated spans</div>
        </div>
      </div>

      <div className="review-filter-row">
        <span className="review-filter-label">Show</span>
        <div className="review-filter-toggle" aria-label="Review ownership filter">
          {(["reviewed-by-me", "my-pull-requests"] as const).map((filter) => (
            <button
              type="button"
              key={filter}
              className={ownershipFilter === filter ? "active" : ""}
              aria-pressed={ownershipFilter === filter}
              onClick={() => setOwnershipFilter(filter)}
            >
              {ownershipFilterCopy[filter]}
            </button>
          ))}
        </div>
        <Tooltip text="How review time is estimated"><Button variant="icon" className="review-info-button" onClick={() => setDialog({ kind: "estimate-info" })} aria-label="How review time is estimated">
          <CircleHelp size={15} strokeWidth={2} />
        </Button></Tooltip>
        <span className="review-filter-hint">
          {ownershipFilter === "my-pull-requests" ? "PRs you created" : "PRs where your Bitbucket review activity was found"}
        </span>
      </div>

      <div className="review-target-row">
        <span className="review-target-label">Log review time to</span>
        <div className="review-target-toggle" aria-label="Review worklog target">
          <button
            type="button"
            className={targetMode === "reviewed-ticket" ? "active" : ""}
            onClick={() => openTargetDialog("reviewed-ticket")}
          >
            {targetModeCopy["reviewed-ticket"]}
          </button>
          <button
            type="button"
            className={targetMode === "review-bucket" ? "active" : ""}
            onClick={() => openTargetDialog("review-bucket")}
            disabled={!hasBucket}
            title={hasBucket ? "Log to review bucket issue" : "Set a review bucket issue in Settings"}
          >
            {targetModeCopy["review-bucket"]}
          </button>
        </div>
        <span className="review-target-hint">
          {getTargetModeHint(settings, targetMode)}
        </span>
      </div>

      <div className="review-list">
        {!isConfigured ? (
          <EmptyState title="Review needs Bitbucket" hint="Connect Bitbucket in Settings to unlock Review." />
        ) : !result ? (
          <EmptyState title="Not synced yet" hint="Sync Bitbucket reviews for this week." />
        ) : sessions.length === 0 ? (
          <EmptyState title="No review sessions" hint="No Bitbucket review activity was found for this week." />
        ) : visibleSessions.length === 0 ? (
          <EmptyState
            title="Nothing matches this filter"
            hint={`No review sessions in “${ownershipFilterCopy[ownershipFilter]}”.`}
          />
        ) : (
          groupedSessions.map(([dateKey, daySessions]) => {
            const date = fromLocalDateKey(dateKey);
            return (
              <div className="review-day" key={dateKey}>
                <div className="review-day-head">
                  <span>
                    {new Intl.DateTimeFormat(APP_LOCALE, { weekday: "short" }).format(date).toUpperCase()} ·{" "}
                    {new Intl.DateTimeFormat(APP_LOCALE, { month: "short", day: "numeric" }).format(date).toUpperCase()}
                  </span>
                  <strong>{formatClock(getDayTotalSeconds(daySessions))}</strong>
                </div>

                {daySessions.map((session) => {
                  const targetIssueKey = getReviewTargetIssueKey(session, settings, targetMode);
                  const isLogged = session.status === "logged";
                  const displayIssueKey = isLogged ? session.logged?.issueKey ?? targetIssueKey : targetIssueKey;
                  const isSelectable = Boolean(targetIssueKey && !isLogged);
                  const start = new Date(session.startedISO);
                  const end = getReviewWorklogEnd(session);
                  const authorLabel = getSessionAuthorLabel(session);
                  const loggedSeconds = session.logged?.timeSpentSeconds;
                  const suggestedSeconds = session.logged?.estimatedSecondsAtLog ?? session.estimatedSeconds;
                  const loggedDeltaSeconds =
                    typeof loggedSeconds === "number" ? loggedSeconds - suggestedSeconds : undefined;

                  return (
                    <div className={`review-session ${isLogged ? "is-logged" : ""}`} key={session.id}>
                      <button
                        type="button"
                        className={`review-check ${selectedSet.has(session.id) || isLogged ? "active" : ""}`}
                        onClick={() => toggleSession(session.id)}
                        disabled={!isSelectable}
                        aria-pressed={selectedSet.has(session.id)}
                        aria-label={isLogged ? `Review session for PR ${session.pullRequestId} logged` : `Select PR ${session.pullRequestId}`}
                      >
                        <Check size={13} strokeWidth={2.4} />
                      </button>

                      <div className="review-session-main">
                        <div className="review-session-top">
                          <a href={session.pullRequestUrl} target="_blank" rel="noreferrer" className="review-pr">
                            PR #{session.pullRequestId}
                            <ExternalLink size={12} strokeWidth={1.8} />
                          </a>
                          <span className={`review-state is-${isLogged ? "logged" : session.reviewStateLabel.toLowerCase()}`}>
                            {isLogged ? "LOGGED" : session.reviewStateLabel}
                          </span>
                          <span className={`review-confidence is-${session.confidence}`}>{confidenceCopy[session.confidence]}</span>
                        </div>

                        <div className="review-title">{session.pullRequestTitle}</div>
                        <div className="review-details">
                          <span>{session.repositoryName}</span>
                          <span>{authorLabel}</span>
                          <span>{session.commentCount} comments</span>
                          <span>
                            {displayIssueKey ? (
                              <TicketKeyLink
                                issueKey={displayIssueKey}
                                url={issueUrlsByKey[displayIssueKey]}
                                issueType={issueTypesByKey[displayIssueKey]}
                                keyClassName="review-issue-key"
                              />
                            ) : (
                              <span className="review-missing-target">NO JIRA KEY</span>
                            )}
                          </span>
                        </div>
                      </div>

                      <div className={`review-session-time ${isLogged ? "is-logged" : ""}`}>
                        {isLogged ? (
                          <>
                            <strong>{typeof loggedSeconds === "number" ? formatClock(loggedSeconds) : "LOGGED"}</strong>
                            <span>{typeof loggedSeconds === "number" ? "logged" : "amount unknown"}</span>
                            <span
                              className={`review-logged-delta ${
                                typeof loggedDeltaSeconds === "number"
                                  ? getLoggedDurationDeltaClass(loggedDeltaSeconds)
                                  : ""
                              }`}
                            >
                              suggested {formatClock(suggestedSeconds)}
                              {typeof loggedDeltaSeconds === "number"
                                ? ` · ${getLoggedDurationDeltaLabel(loggedDeltaSeconds)}`
                                : ""}
                            </span>
                          </>
                        ) : (
                          <>
                            <strong>{formatClock(session.estimatedSeconds)}</strong>
                            <span>
                              {formatHm24(start)}-{formatHm24(end)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </div>

      {dialog?.kind === "log" ? (
        <ReviewDialogFrame
          title="Confirm Jira worklogs"
          eyebrow={formatDuration(selectedSeconds / 3600)}
          onClose={() => setDialog(undefined)}
          footerHint="NO JIRA WORKLOGS ARE CREATED UNTIL YOU CONFIRM"
          actions={
            <>
              <button type="button" className="modal-cancel" onClick={() => setDialog(undefined)} disabled={isLogging}>
                Cancel
              </button>
              <Button variant="primary" onClick={confirmLog} disabled={!canConfirmLog || isLogging}>
                {isLogging ? <Loader2 className="spin" size={15} /> : null}
                CREATE {logPreview.length} {logPreview.length === 1 ? "WORKLOG" : "WORKLOGS"}
              </Button>
            </>
          }
        >
          <p className="review-dialog-copy">
            Yesterlog will create Jira worklogs for the selected Bitbucket review sessions using the current target mode:
            <strong> {targetModeCopy[targetMode].toLowerCase()}</strong>. Edit a date, start time, or duration below to change the exact
            local time range that will appear in Jira.
          </p>
          <ReviewPreviewList
            items={logPreview}
            issueUrlsByKey={issueUrlsByKey}
            issueTypesByKey={issueTypesByKey}
            emptyText="No selected review sessions."
            onApplySessionSeconds={applySessionDuration}
            onApplySessionStartedISO={applySessionStartedISO}
          />
        </ReviewDialogFrame>
      ) : null}

      {dialog?.kind === "target" ? (
        <ReviewDialogFrame
          title="Confirm review target"
          eyebrow={targetModeCopy[dialog.mode].toUpperCase()}
          onClose={() => setDialog(undefined)}
          footerHint="THIS ONLY CHANGES THE TARGET MODE; IT DOES NOT WRITE TO JIRA"
          actions={
            <>
              <button type="button" className="modal-cancel" onClick={() => setDialog(undefined)}>
                Cancel
              </button>
              <Button variant="primary" onClick={confirmTargetMode}>
                {dialog.mode === targetMode ? "Keep target" : "Use target"}
              </Button>
            </>
          }
        >
          <p className="review-dialog-copy">
            Future review logging will use <strong>{targetModeCopy[dialog.mode].toLowerCase()}</strong>. The preview below shows where the
            currently selected sessions will go; if nothing is selected, it shows all visible unlogged sessions.
          </p>
          <ReviewPreviewList
            items={targetPreview}
            issueUrlsByKey={issueUrlsByKey}
            issueTypesByKey={issueTypesByKey}
            emptyText="No visible unlogged review sessions."
            onApplySessionSeconds={applySessionDuration}
          />
        </ReviewDialogFrame>
      ) : null}

      {dialog?.kind === "estimate-info" ? (
        <ReviewDialogFrame
          title="Review time estimate"
          eyebrow="BITBUCKET ACTIVITY"
          onClose={() => setDialog(undefined)}
          footerHint="ESTIMATES ARE REVIEWABLE BEFORE ANY JIRA WRITE"
          actions={
            <Button variant="primary" onClick={() => setDialog(undefined)}>
              GOT IT
            </Button>
          }
        >
          <div className="review-estimate-steps">
            <p>
              Time is estimated from your Bitbucket PR activity for each pull request and day: comments, approvals,
              requested changes, and PR updates.
            </p>
            <ol>
              <li>Events are grouped by PR and local day inside the selected week.</li>
              <li>The session starts five minutes before your first activity event.</li>
              <li>The estimate is the first-to-last activity span plus ten minutes.</li>
              <li>Minimums keep tiny review traces visible: 20m with no comments, 25m with comments, 40m for six or more comments.</li>
              <li>Every session is capped at 2h and gets a confidence label from the amount of activity and whether there was a review decision.</li>
            </ol>
          </div>
        </ReviewDialogFrame>
      ) : null}
    </div>
  );
};
