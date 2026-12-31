import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { Ban, CalendarPlus, Check, CloudUpload, ListChecks, MessageSquare, Palmtree, Pencil, PenLine, Plus, Undo2 } from "lucide-react";
import type { MouseEvent as ReactMouseEvent } from "react";
import type {
  DayTrackingSummary,
  JiraTicket,
  JiraWorklog,
  PersonalNote,
  RecurringEntry,
  SavedRecap,
  SyncResult,
  WeekState
} from "../../shared/types";
import {
  formatDuration,
  formatHours,
  fromLocalDateKey,
  toLocalDateKey
} from "../utils/date";
import { formatShortcut } from "../utils/platform";
import { dayActivitySeconds } from "../domain/activity";
import {
  buildCommittedItems,
  minuteToLabel,
  overlapsCommitted,
  startedISOForMinute,
  type CalendarItem,
  type Range
} from "../domain/dayCalendar";
import { getWorklogDisplaySeconds, getWorklogDisplayStarted } from "../domain/worklogAllocation";
import {
  buildCopyTargets,
  canCopyWorklogs,
  copyDraftFromWorklogs,
  copyStartMinutes,
  type CopyTarget
} from "../domain/worklogCopy";
import { Button } from "./Button";
import { CopyToDayPopover, type CopyPopoverAnchor } from "./CopyToDayPopover";
import { HoverCard } from "./HoverCard";
import { Menu, type MenuItem } from "./Menu";
import { countAcceptable } from "../domain/daySuggestions";
import { AcceptSuggestionsSheet, type SuggestionEntry } from "./AcceptSuggestionsSheet";
import { ActiveWorkDock } from "./ActiveWorkDock";
import type { AddTimePrefill } from "./AddTimeModal";
import { buildDockColorMap, DOCK_PALETTE } from "./activeWork";
import { TimeSplit } from "./TimeSplit";
import { QuickLogSheet, type QuickLogContext, type QuickLogTarget } from "./QuickLogSheet";
import { TicketKeyLink } from "./TicketKeyLink";
import { useTicketPreview } from "./TicketPreview";
import { useActiveWorkDrag, type DropTarget } from "./useActiveWorkDrag";
import { useActiveWorkDock } from "./useActiveWorkDock";
import { WeekHeader } from "./WeekHeader";
import { WeekSuggestionCard } from "./WeekSuggestionCard";
import { WeekTimeline, type AcceptSuggestion, type WeekSuggestions } from "./WeekTimeline";
import type { WeekViewMode } from "./useWeekViewMode";
import type { RecurringMovePatch } from "../app/useRecurringActions";
import { getWeekBounds } from "../domain/week";
import {
  PendingRecurringCard,
  RecurringEntryRow,
  type RecurringConfirmPayload
} from "./WeekRecurringRows";
import { APP_LOCALE } from "../utils/locale";

const LANE_HOURS = [0.5, 1, 2, 4] as const;

export interface DockLogPayload {
  issueKey: string;
  ticket: JiraTicket;
  timeSpentSeconds: number;
  startedISO: string;
  comment?: string;
}

export interface DockLogBatchResult {
  created: number;
  total: number;
  error?: string;
}

/** Opens the "book on another day" picker for these worklogs from outside the view (command palette). */
export interface WeekBookRequest {
  worklogIds: string[];
  token: number;
}

interface WeekViewProps {
  weekState: WeekState;
  syncResult?: SyncResult;
  suggestions?: WeekSuggestions;
  onAcceptSuggestion?: AcceptSuggestion;
  /** Writes the reviewed suggestions to Jira; absent hides every "Accept all". */
  onAcceptSuggestions?: (entries: SuggestionEntry[]) => Promise<DockLogBatchResult>;
  currentDate?: Date;
  timelineFocusTime?: string;
  timelineCenterOnNow?: boolean;
  viewMode: WeekViewMode;
  onViewModeChange: (mode: WeekViewMode) => void;
  onOpenCommandPalette: () => void;
  dockTickets?: JiraTicket[];
  activeTicketCount?: number;
  isLogging?: boolean;
  onPreviousWeek: () => void;
  onCurrentWeek: () => void;
  onNextWeek: () => void;
  onAddTime: (date?: Date, prefill?: AddTimePrefill) => void;
  onMoveWorklog: (worklog: JiraWorklog, patch: { startedISO: string; timeSpentSeconds: number }) => Promise<boolean>;
  onMoveRecurring: (entry: RecurringEntry, patch: RecurringMovePatch) => Promise<boolean>;
  onResizePersonalNote?: (
    note: PersonalNote,
    patch: { startedISO: string; timeSpentSeconds: number }
  ) => Promise<boolean>;
  onEditWorklog: (worklog: JiraWorklog) => void;
  onEditPersonalNote: (note: PersonalNote) => void;
  onToggleSkipped: (dateKey: string) => void;
  onDockLog?: (payload: DockLogPayload) => Promise<boolean>;
  /** Books the same worklog on several days in one go; absent disables "Several days". */
  onDockLogMany?: (payloads: DockLogPayload[]) => Promise<DockLogBatchResult>;
  bookRequest?: WeekBookRequest;
  onConfirmRecurring?: (payload: RecurringConfirmPayload) => Promise<boolean> | void;
  onSkipRecurring?: (eventId: string, dateKey: string) => Promise<boolean> | void;
  onDeleteRecurring?: (eventId: string, dateKey: string) => Promise<boolean> | void;
  savedRecaps?: SavedRecap[];
  onOpenRecap?: () => void;
  onOpenSavedRecap?: (saved: SavedRecap) => void;
}

interface QuickLogStartOptions {
  dateKey: string;
  currentDate: Date;
  timeSpentSeconds: number;
  startedMinutes?: number;
}

export const quickLogStartedAt = ({
  dateKey,
  currentDate,
  timeSpentSeconds,
  startedMinutes
}: QuickLogStartOptions) => {
  const started = fromLocalDateKey(dateKey);

  if (startedMinutes != null) {
    started.setHours(Math.floor(startedMinutes / 60), startedMinutes % 60, 0, 0);
    return started;
  }

  started.setHours(currentDate.getHours(), currentDate.getMinutes(), 0, 0);
  started.setTime(started.getTime() - timeSpentSeconds * 1000);
  return started;
};

interface QuickLogAvailabilityOptions extends QuickLogStartOptions {
  committedItems: CalendarItem[];
  timelineEndMinutes?: number;
}

export const isQuickLogIntervalAvailable = ({
  dateKey,
  currentDate,
  timeSpentSeconds,
  startedMinutes,
  committedItems,
  timelineEndMinutes
}: QuickLogAvailabilityOptions) => {
  const started = quickLogStartedAt({ dateKey, currentDate, timeSpentSeconds, startedMinutes });
  if (toLocalDateKey(started) !== dateKey) {
    return false;
  }

  const startMinutes = started.getHours() * 60 + started.getMinutes();
  const durationMinutes = Math.max(15, Math.round(timeSpentSeconds / 60));
  if (timelineEndMinutes != null && startMinutes + durationMinutes > timelineEndMinutes) {
    return false;
  }

  return !overlapsCommitted(startMinutes, startMinutes + durationMinutes, committedItems);
};

export const quickLogContextForRange = (context: QuickLogContext, range: Range): QuickLogContext => {
  if (range.endMin <= range.startMin) {
    return context;
  }
  return {
    ...context,
    startedMinutes: range.startMin,
    timelineEndMinutes: undefined,
    hours: (range.endMin - range.startMin) / 60
  };
};

// Week grid shares the theme-aware ticket palette with the active-work dock.
const PALETTE = DOCK_PALETTE;

const pad = (value: number) => String(value).padStart(2, "0");
const hm = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

// Stable color per ticket key, assigned in order of first appearance this week.
const buildColorMap = (days: DayTrackingSummary[]) => {
  const map = new Map<string, (typeof PALETTE)[number]>();
  let index = 0;
  for (const day of days) {
    for (const issue of day.issues) {
      if (!map.has(issue.key)) {
        map.set(issue.key, PALETTE[index % PALETTE.length]);
        index += 1;
      }
    }
  }
  return map;
};

const DayColumn = ({
  day,
  todayKey,
  colorOf,
  worklogsByKey,
  suggestions = [],
  onAcceptSuggestion,
  onAcceptDay,
  onAddTime,
  onEditWorklog,
  onCopyWorklogs,
  onEditPersonalNote,
  onToggleSkipped,
  onConfirmRecurring,
  onSkipRecurring,
  onDeleteRecurring
}: {
  day: DayTrackingSummary;
  todayKey: string;
  colorOf: (key: string) => (typeof PALETTE)[number];
  worklogsByKey: Map<string, JiraWorklog[]>;
  suggestions?: CalendarItem[];
  onAcceptSuggestion?: AcceptSuggestion;
  onAcceptDay?: (dateKey: string) => void;
  onAddTime: (date?: Date) => void;
  onEditWorklog: (worklog: JiraWorklog) => void;
  /** Opens the copy-to-day picker for a row's worklogs; absent when the week cannot write. */
  onCopyWorklogs?: (logs: JiraWorklog[], anchor: HTMLElement) => void;
  onEditPersonalNote: (note: PersonalNote) => void;
  onToggleSkipped: (dateKey: string) => void;
  onConfirmRecurring?: (payload: RecurringConfirmPayload) => Promise<boolean> | void;
  onSkipRecurring?: (eventId: string, dateKey: string) => Promise<boolean> | void;
  onDeleteRecurring?: (eventId: string, dateKey: string) => Promise<boolean> | void;
}) => {
  const date = fromLocalDateKey(day.dateKey);
  const isFuture = day.dateKey > todayKey;
  const noteHours = day.personalNotes.reduce((sum, note) => sum + note.timeSpentSeconds / 3600, 0);
  const recurringHours = day.recurringEntries.reduce((sum, entry) => sum + entry.timeSpentSeconds / 3600, 0);
  const totalLogged = day.trackedHours;
  // Billable (Jira worklogs) vs local (meetings + firefighting) — the same axis
  // the day rings split on, surfaced as a glanceable "is it in Jira yet?" read.
  const activity = dayActivitySeconds(day);
  const billableHours = activity.ticket / 3600;
  const meetingHours = activity.meeting / 3600;
  const fireHours = activity.fire / 3600;
  const localHours = meetingHours + fireHours;
  const hasSplit = totalLogged > 0.01;
  const remaining = Math.max(day.targetHours - totalLogged, 0);
  const emptyColor = isFuture ? "var(--line-soft)" : "var(--line)";
  const canConfirmRecurring = Boolean(onConfirmRecurring && onSkipRecurring);
  const pendingRecurring = canConfirmRecurring ? day.pendingRecurring : [];
  const hasRows = day.issues.length > 0 || day.personalNotes.length > 0 || day.recurringEntries.length > 0;
  const canAddTime = day.isConfiguredWorkingDay && !day.isSkipped;

  const trackedClass =
    day.targetHours > 0 && day.trackedHours >= day.targetHours
      ? "is-complete"
      : day.trackedHours > 0
        ? "is-partial"
        : isFuture
          ? "is-future"
          : "is-empty";

  // Resolve each issue row's worklog/comment detail once so the hover popover
  // (rendered in a fixed portal to escape the scrollable log list) can look it up.
  const logEntries = day.issues.map((issue) => {
    const color = colorOf(issue.key);
    const logs = worklogsByKey.get(issue.key) ?? [];
    const comments = issue.comments?.length
      ? issue.comments
      : Array.from(new Set(logs.map((log) => log.comment).filter((comment): comment is string => Boolean(comment))));
    const range = logs.length
      ? `${hm(new Date(Math.min(...logs.map((log) => new Date(getWorklogDisplayStarted(log)).getTime()))))} — ${hm(
          new Date(Math.max(...logs.map((log) => new Date(getWorklogDisplayStarted(log)).getTime() + getWorklogDisplaySeconds(log) * 1000)))
        )}`
      : undefined;
    return { issue, color, logs, comments, range, hasPop: comments.length > 0 || logs.length > 1 };
  });

  const [pop, setPop] = useState<{ key: string; anchor: HTMLElement } | null>(null);
  const openPop = (key: string, anchor: HTMLElement) => setPop({ key, anchor });
  const closePop = () => setPop(null);
  const previewProps = useTicketPreview();
  const activeEntry = pop ? logEntries.find((entry) => entry.issue.key === pop.key && entry.hasPop) : undefined;
  const popId = useId();

  // Billable-split detail for the day's progress track.
  const [splitAnchor, setSplitAnchor] = useState<HTMLElement | null>(null);
  const openSplit = (anchor: HTMLElement) => setSplitAnchor(anchor);
  const closeSplit = () => setSplitAnchor(null);
  const splitId = useId();

  return (
    <div
      data-drop-day={day.dateKey}
      className={`day-col ${day.isToday ? "is-today" : ""} ${isFuture ? "is-future" : ""} ${day.isSkipped ? "is-skipped" : ""}`}
    >
      <div className="day-col-head">
        <div className="day-title" aria-current={day.isToday ? "date" : undefined} title={day.isToday ? "Today" : undefined}>
          <span className="day-name">{day.weekdayName.slice(0, 3)}</span>
          <span className="day-date">{date.getDate()}</span>
        </div>
        <div className="day-head-actions">
          {day.isConfiguredWorkingDay && (
            <button
              type="button"
              className="day-skip"
              onClick={() => onToggleSkipped(day.dateKey)}
              aria-pressed={day.isSkipped}
              title={day.isSkipped ? "Restore day" : "Mark as vacation"}
              aria-label={
                day.isSkipped ? `Restore ${day.weekdayName}` : `Mark ${day.weekdayName} as vacation`
              }
            >
              {day.isSkipped ? <Undo2 size={14} strokeWidth={2.1} /> : <Palmtree size={14} strokeWidth={2.1} />}
            </button>
          )}
          {canAddTime && (
            <button
              type="button"
              className={`day-add ${day.isToday ? "is-today" : ""}`}
              onClick={() => onAddTime(date)}
              title="Log time"
              aria-label={`Log time for ${day.weekdayName}`}
            >
              <Plus size={14} strokeWidth={day.isToday ? 2.6 : 2.3} />
            </button>
          )}
        </div>
        <div className="day-hours">
          {day.isSkipped ? (
            <span className="tracked is-future">Off</span>
          ) : (
            <>
              <span className={`tracked ${trackedClass}`}>{formatHours(day.trackedHours)}</span>
              <span className="target">/ {formatHours(day.targetHours)}</span>
            </>
          )}
        </div>
      </div>

      {day.isSkipped ? (
        <div className="day-vacation">
          <span className="day-vacation-label">Vacation</span>
          <span className="day-vacation-hint">Not counted in the week target.</span>
        </div>
      ) : (
        <>
          <div
            className="day-track"
            tabIndex={hasSplit ? 0 : undefined}
            aria-describedby={splitAnchor ? splitId : undefined}
            onMouseEnter={hasSplit ? (event) => openSplit(event.currentTarget) : undefined}
            onMouseLeave={hasSplit ? closeSplit : undefined}
            onFocus={hasSplit ? (event) => openSplit(event.currentTarget) : undefined}
            onBlur={hasSplit ? closeSplit : undefined}
            aria-label={
              hasSplit
                ? `${formatDuration(billableHours)} billable in Jira, ${formatDuration(localHours)} local`
                : undefined
            }
          >
            <div className="seg-bar">
              {day.issues.map((issue) => (
                <span
                  key={issue.key}
                  className="seg is-ticket"
                  style={{ flexGrow: Math.max(issue.loggedSeconds / 3600, 0.001), background: colorOf(issue.key).seg }}
                />
              ))}
              {noteHours > 0.01 && <span className="seg is-local-note" style={{ flexGrow: noteHours }} />}
              {recurringHours > 0.01 && <span className="seg is-recurring" style={{ flexGrow: recurringHours }} />}
              {remaining > 0.01 && <span className="seg is-empty" style={{ flexGrow: remaining, background: emptyColor }} />}
              {totalLogged < 0.01 && <span className="seg is-empty" style={{ flexGrow: day.targetHours || 8, background: emptyColor }} />}
            </div>

            {hasSplit && <TimeSplit billableHours={billableHours} localHours={localHours} className="day-split" />}
          </div>

          {pendingRecurring.length > 0 && onConfirmRecurring && onSkipRecurring && (
            <div className="rec-pending-list">
              {pendingRecurring.map((pending) => (
                <PendingRecurringCard
                  key={`${pending.eventId}-${pending.dateKey}`}
                  pending={pending}
                  onConfirm={onConfirmRecurring}
                  onSkip={onSkipRecurring}
                />
              ))}
            </div>
          )}

          {suggestions.length > 0 && onAcceptSuggestion && (
            <div className="rec-pending-list">
              {countAcceptable(suggestions) > 1 && onAcceptDay && (
                <Button size="sm" onClick={() => onAcceptDay(day.dateKey)}>
                  <ListChecks size={13} strokeWidth={2} />
                  Accept all {countAcceptable(suggestions)}
                </Button>
              )}
              {suggestions.map((item) => (
                <WeekSuggestionCard
                  key={item.id}
                  item={item}
                  onAccept={(signal) => onAcceptSuggestion(date, signal, startedISOForMinute(date, item.startMin))}
                />
              ))}
            </div>
          )}

          {hasRows ? (
            <div className="day-logs">
              {logEntries.map(({ issue, color, logs, comments, hasPop }) => (
                <div
                  className={`wl day-log ${comments.length ? "has-pop" : ""} ${
                    pop?.key === issue.key ? "is-popped" : ""
                  }`}
                  key={issue.key}
                  data-worklog-ids={logs.length ? logs.map((log) => log.id).join(",") : undefined}
                  tabIndex={hasPop ? 0 : undefined}
                  aria-describedby={activeEntry && pop?.key === issue.key ? popId : undefined}
                  onMouseEnter={hasPop ? (event) => openPop(issue.key, event.currentTarget) : undefined}
                  onMouseLeave={hasPop ? closePop : undefined}
                  onFocus={hasPop ? (event) => openPop(issue.key, event.currentTarget) : undefined}
                  onBlur={hasPop ? closePop : undefined}
                >
                  <div className="day-log-head">
                    <span className="seg-dot" style={{ background: color.seg }} />
                    <TicketKeyLink
                      issueKey={issue.key}
                      url={issue.url}
                      issueType={issue.issueType}
                      keyClassName="day-log-key"
                      style={{ color: color.text }}
                    />
                    <span className="day-log-spacer" />
                    {comments.length > 0 && <MessageSquare size={12} stroke="var(--dim)" strokeWidth={1.8} />}
                    {logs.some((log) => log.allocation) && <span className="day-log-bulk">Bulk</span>}
                    <span className="day-log-dur">{formatHours(issue.loggedSeconds / 3600)}</span>
                    <span className={`day-log-action-slot${onCopyWorklogs && canCopyWorklogs(logs) ? " has-copy" : ""}`}>
                      {logs.length === 1 && (
                        <button
                          type="button"
                          className="day-log-edit"
                          onClick={() => onEditWorklog(logs[0])}
                          title="Edit worklog"
                          aria-label={`Edit worklog for ${issue.key}`}
                        >
                          <Pencil size={12} strokeWidth={2} />
                        </button>
                      )}
                      {onCopyWorklogs && canCopyWorklogs(logs) && (
                        <button
                          type="button"
                          className="day-log-edit day-log-copy"
                          onClick={(event) => onCopyWorklogs(logs, event.currentTarget)}
                          title="Book on another day"
                          aria-label={`Book ${issue.key} on another day`}
                        >
                          <CalendarPlus size={12} strokeWidth={2} />
                        </button>
                      )}
                    </span>
                  </div>
                  <div className="day-log-summary">{issue.summary}</div>
                </div>
              ))}
              {day.personalNotes.map((note) => (
                <div
                  className="day-note-row"
                  key={note.id}
                  {...previewProps({
                    title: note.title?.trim() || "Note",
                    duration: formatDuration(note.timeSpentSeconds / 3600),
                    meta: `${hm(new Date(note.startedISO))} · kept on this device`,
                    note: note.text
                  })}
                >
                  <div className="day-log-head">
                    <PenLine size={12} stroke="var(--dim)" strokeWidth={1.9} />
                    <span className="local-note-label">Note</span>
                    <span className="day-log-spacer" />
                    <span className="day-log-dur">{formatDuration(note.timeSpentSeconds / 3600)}</span>
                    <span className="day-log-action-slot">
                      <button
                        type="button"
                        className="day-log-edit"
                        onClick={() => onEditPersonalNote(note)}
                        title="Edit personal note"
                        aria-label="Edit personal note"
                      >
                        <Pencil size={12} strokeWidth={2} />
                      </button>
                    </span>
                  </div>
                  {note.title?.trim() && <div className="day-note-title">{note.title}</div>}
                  <div className="day-note-text">{note.text}</div>
                </div>
              ))}
              {day.recurringEntries.map((entry) => (
                <RecurringEntryRow
                  key={`${entry.eventId}-${entry.dateKey}`}
                  entry={entry}
                  onSave={onConfirmRecurring}
                  onDelete={onDeleteRecurring}
                />
              ))}
              <div className="day-spacer" />
            </div>
          ) : pendingRecurring.length > 0 || suggestions.length > 0 ? (
            <div className="day-spacer" />
          ) : day.isToday && day.isConfiguredWorkingDay ? (
            <>
              <div className="day-spacer" />
              <button type="button" className="day-cta" onClick={() => onAddTime(date)}>
                <span className="day-cta-title">
                  Log time
                  <br />
                  for today
                </span>
                <span className="kbd">{formatShortcut("K", { shift: true })}</span>
              </button>
            </>
          ) : isFuture ? (
            <>
              <div className="day-upcoming">Upcoming</div>
              <div className="day-spacer" />
            </>
          ) : (
            <div className="day-spacer" />
          )}
        </>
      )}

      <HoverCard id={popId} anchor={activeEntry && pop ? pop.anchor : null} onClose={closePop} className="wl-pop">
        {activeEntry && (
          <>
            <div className="wl-pop-head">
              <span className="seg-dot" style={{ background: activeEntry.color.seg }} />
              <TicketKeyLink
                issueKey={activeEntry.issue.key}
                url={activeEntry.issue.url}
                issueType={activeEntry.issue.issueType}
                showJiraLink={false}
                keyClassName="day-log-key"
                style={{ color: activeEntry.color.text }}
              />
              <span className="day-log-spacer" />
              <span className="wl-pop-dur">{formatHours(activeEntry.issue.loggedSeconds / 3600)}</span>
            </div>
            <div className="wl-pop-summary">{activeEntry.issue.summary}</div>
            {activeEntry.range && <div className="wl-pop-range">{activeEntry.range}</div>}
            {activeEntry.logs.length > 0
              ? activeEntry.logs.map((log) => {
                  // Bulk worklogs are split per day; show this day's slice, like the range above.
                  const start = new Date(getWorklogDisplayStarted(log));
                  const seconds = getWorklogDisplaySeconds(log);
                  const end = new Date(start.getTime() + seconds * 1000);

                  return (
                    <div className="wl-pop-worklog" key={log.id}>
                      <div className="wl-pop-worklog-head">
                        <span>
                          {hm(start)}–{hm(end)} · {formatHours(seconds / 3600)}
                        </span>
                      </div>
                      {log.comment && (
                        <div className="wl-pop-comment">
                          <MessageSquare size={12} stroke="var(--dim)" strokeWidth={1.7} />
                          <span>{log.comment}</span>
                        </div>
                      )}
                    </div>
                  );
                })
              : activeEntry.comments.map((comment, index) => (
                  <div className="wl-pop-comment" key={`${activeEntry.issue.key}-comment-${index}`}>
                    <MessageSquare size={12} stroke="var(--dim)" strokeWidth={1.7} />
                    <span>{comment}</span>
                  </div>
                ))}
          </>
        )}
      </HoverCard>

      <HoverCard id={splitId} anchor={splitAnchor} onClose={closeSplit} className="split-pop">
        <div className="split-pop-head">
          <span className="split-pop-title">
            {day.isToday ? "Today" : day.weekdayName} {date.getDate()}
          </span>
          <span className="split-pop-total">
            {formatHours(day.trackedHours)} / {formatHours(day.targetHours)}
          </span>
        </div>
        <div className="split-pop-row">
          <span className="split-pop-dot is-billable" />
          <span className="split-pop-label">
            Billable <em>in Jira</em>
          </span>
          <span className="split-pop-val">{formatDuration(billableHours)}</span>
        </div>
        <div className="split-pop-row">
          <span className="split-pop-dot is-local" />
          <span className="split-pop-label">
            Local <em>not synced</em>
          </span>
          <span className="split-pop-val is-local">{formatDuration(localHours)}</span>
        </div>
        {(meetingHours > 0.01 || fireHours > 0.01) && (
          <div className="split-pop-sub">
            {meetingHours > 0.01 && (
              <span>
                <span className="split-pop-dot is-meeting" />
                Meetings {formatDuration(meetingHours)}
              </span>
            )}
            {fireHours > 0.01 && (
              <span>
                <span className="split-pop-dot is-fire" />
                Firefighting {formatDuration(fireHours)}
              </span>
            )}
          </div>
        )}
        <div className={`split-pop-foot ${localHours > 0.01 ? "is-nudge" : "is-clear"}`}>
          {localHours > 0.01 ? (
            <>
              <CloudUpload size={14} strokeWidth={1.9} />
              <span>{formatDuration(localHours)} isn’t in Jira yet — log it to make the day fully billable.</span>
            </>
          ) : (
            <>
              <Check size={14} strokeWidth={2.2} />
              <span>Every tracked hour is in Jira.</span>
            </>
          )}
        </div>
      </HoverCard>
    </div>
  );
};

export const WeekView = ({
  weekState,
  syncResult,
  suggestions,
  onAcceptSuggestion,
  onAcceptSuggestions,
  currentDate,
  timelineFocusTime,
  timelineCenterOnNow,
  viewMode,
  onViewModeChange,
  onOpenCommandPalette,
  dockTickets = [],
  activeTicketCount,
  isLogging = false,
  onPreviousWeek,
  onCurrentWeek,
  onNextWeek,
  onAddTime,
  onMoveWorklog,
  onMoveRecurring,
  onResizePersonalNote,
  onEditWorklog,
  onEditPersonalNote,
  onToggleSkipped,
  onDockLog,
  onDockLogMany,
  bookRequest,
  onConfirmRecurring,
  onSkipRecurring,
  onDeleteRecurring,
  savedRecaps = [],
  onOpenRecap,
  onOpenSavedRecap = () => undefined
}: WeekViewProps) => {
  const weekStart = fromLocalDateKey(weekState.weekKey);
  const now = currentDate ?? new Date();
  const todayKey = toLocalDateKey(now);
  const currentWeekStart = getWeekBounds(now).weekStart;
  const colorMap = buildColorMap(weekState.days);
  const colorOf = (key: string) => colorMap.get(key) ?? PALETTE[0];
  const weekSavedRecaps = savedRecaps.filter((saved) => saved.version.interval.key === `week:${weekState.weekKey}`);

  const { open: dockOpen, shownCount: dockShown, toggleOpen: toggleDock, loadMore: loadMoreDock } = useActiveWorkDock(
    dockTickets.length
  );
  const [quickLog, setQuickLog] = useState<QuickLogContext | null>(null);
  const [copyPicker, setCopyPicker] = useState<{ logs: JiraWorklog[]; anchor: CopyPopoverAnchor } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ logs: JiraWorklog[]; x: number; y: number } | null>(null);

  const dockColorMap = useMemo(() => buildDockColorMap(dockTickets), [dockTickets]);
  const dropDayMeta = useMemo(() => {
    const map = new Map<string, { droppable: boolean; label: string; shortLabel: string; blockedReason: string }>();
    for (const day of weekState.days) {
      const date = fromLocalDateKey(day.dateKey);
      const weekdayShort = day.weekdayName.slice(0, 3);
      const monthShort = date.toLocaleString(APP_LOCALE, { month: "short" });
      map.set(day.dateKey, {
        droppable: day.isConfiguredWorkingDay && !day.isSkipped && day.dateKey <= todayKey,
        label: `${weekdayShort} · ${date.getDate()} ${monthShort}`,
        shortLabel: `${weekdayShort} ${date.getDate()}`,
        blockedReason: day.isSkipped ? "vacation" : day.dateKey > todayKey ? "future day" : "non-working day"
      });
    }
    return map;
  }, [todayKey, weekState.days]);

  // Which suggestions the review sheet covers: one day or the whole week.
  const [acceptScope, setAcceptScope] = useState<string | null>(null);
  const acceptDay = onAcceptSuggestions ? setAcceptScope : undefined;
  const suggestionDays = weekState.days
    .map((day) => ({
      dateKey: day.dateKey,
      label: dropDayMeta.get(day.dateKey)?.label ?? day.dateKey,
      items: suggestions?.[day.dateKey] ?? []
    }))
    .filter((day) => day.items.length > 0);
  // Derived live: after a partial failure the entries Jira took are gone, so a retry can't repeat them.
  const acceptDays = suggestionDays.filter((day) => acceptScope === "week" || day.dateKey === acceptScope);
  const confirmSuggestions = async (entries: SuggestionEntry[]) => {
    const result = await onAcceptSuggestions?.(entries);
    if (result && !result.error) {
      setAcceptScope(null);
    }
  };

  const committedByDay = useMemo(() => {
    const map = new Map<string, ReturnType<typeof buildCommittedItems>>();
    for (const day of weekState.days) {
      const worklogs = syncResult?.daySummaries[day.dateKey]?.worklogs ?? [];
      map.set(day.dateKey, buildCommittedItems(worklogs, day.personalNotes, day.recurringEntries));
    }
    return map;
  }, [syncResult, weekState.days]);

  const isDroppable = useCallback(
    (dateKey: string, startedMinutes?: number, hours?: number, timelineEndMinutes?: number) => {
      if (!dropDayMeta.get(dateKey)?.droppable) {
        return false;
      }
      if (startedMinutes == null) {
        return true;
      }
      const durationMinutes = Math.max(15, Math.round((hours ?? 1) * 60));
      if (timelineEndMinutes != null && startedMinutes + durationMinutes > timelineEndMinutes) {
        return false;
      }
      return !overlapsCommitted(
        startedMinutes,
        startedMinutes + durationMinutes,
        committedByDay.get(dateKey) ?? []
      );
    },
    [committedByDay, dropDayMeta]
  );

  const handleDrop = useCallback(
    ({ ticket, dateKey, hours, startedMinutes, timelineEndMinutes }: DropTarget) => {
      const meta = dropDayMeta.get(dateKey);
      setQuickLog({
        ticketKey: ticket.key,
        ticketSummary: ticket.summary,
        dateKey,
        dayLabel: meta?.label ?? dateKey,
        hours: hours || 1,
        startedMinutes,
        timelineEndMinutes,
        comment: ""
      });
    },
    [dropDayMeta]
  );

  const {
    dragging,
    hoverDay,
    hoverHours,
    hoverRect,
    hoverStartedMinutes,
    hoverSlotRect,
    isHoverBlocked,
    ghostRef,
    beginGrab
  } = useActiveWorkDrag({
    isDroppable,
    onDrop: handleDrop
  });

  const quickLogTicket = quickLog
    ? quickLog.ticket ?? dockTickets.find((ticket) => ticket.key === quickLog.ticketKey)
    : undefined;
  const quickLogColor = quickLog
    ? dockColorMap.get(quickLog.ticketKey) ?? colorMap.get(quickLog.ticketKey) ?? DOCK_PALETTE[0]
    : DOCK_PALETTE[0];
  const quickLogDurationSeconds = quickLog ? Math.round(quickLog.hours * 3600) : 0;
  const quickLogStarted = quickLog
    ? quickLogStartedAt({
        dateKey: quickLog.dateKey,
        currentDate: now,
        timeSpentSeconds: quickLogDurationSeconds,
        startedMinutes: quickLog.startedMinutes
      })
    : undefined;
  const quickLogStartMinutes = quickLogStarted
    ? quickLogStarted.getHours() * 60 + quickLogStarted.getMinutes()
    : undefined;
  const quickLogDay = quickLog ? weekState.days.find((day) => day.dateKey === quickLog.dateKey) : undefined;
  const quickLogTimeline =
    quickLog &&
    quickLogTicket &&
    quickLogStarted &&
    quickLogStartMinutes != null &&
    quickLogDurationSeconds > 0 &&
    quickLogDurationSeconds <= 24 * 60 * 60 &&
    toLocalDateKey(quickLogStarted) === quickLog.dateKey &&
    quickLogStartMinutes + quickLogDurationSeconds / 60 <= 24 * 60
      ? {
          dateKey: quickLog.dateKey,
          time: hm(quickLogStarted),
          ticket: quickLogTicket,
          worklogs: syncResult?.daySummaries[quickLog.dateKey]?.worklogs ?? [],
          personalNotes: quickLogDay?.personalNotes ?? [],
          recurringEntries: quickLogDay?.recurringEntries ?? []
        }
      : undefined;
  const quickLogIntervalAvailable = quickLog
    ? Boolean(dropDayMeta.get(quickLog.dateKey)?.droppable) &&
      isQuickLogIntervalAvailable({
        dateKey: quickLog.dateKey,
        currentDate: now,
        timeSpentSeconds: quickLogDurationSeconds,
        startedMinutes: quickLog.startedMinutes,
        committedItems: committedByDay.get(quickLog.dateKey) ?? [],
        timelineEndMinutes: quickLog.timelineEndMinutes
      })
    : true;
  // Several days: each destination gets its own placement from the same rules as a single copy,
  // recomputed whenever the duration changes.
  const quickLogMultiTargets = quickLog?.targets && quickLog.targets.length > 1 ? quickLog.targets : undefined;
  const quickLogMultiPlacements = useMemo(() => {
    if (!quickLog || !quickLogMultiTargets) {
      return [];
    }
    const durationMinutes = Math.max(15, Math.round(quickLog.hours * 60));
    return quickLogMultiTargets.map((target) => ({
      target,
      placement: copyStartMinutes({
        sourceStartMinutes: quickLog.sourceStartMinutes ?? 9 * 60,
        durationMinutes,
        committed: committedByDay.get(target.dateKey) ?? []
      })
    }));
  }, [committedByDay, quickLog, quickLogMultiTargets]);
  const quickLogMultiBlocked = quickLogMultiPlacements.filter(({ placement }) => !placement);
  const quickLogValidationMessage = quickLogMultiTargets
    ? quickLogMultiBlocked.length > 0
      ? `No free slot for ${formatDuration(quickLog?.hours ?? 0)} on ${quickLogMultiBlocked
          .map(({ target }) => target.weekdayName)
          .join(", ")} — shorten the duration or book those days separately.`
      : undefined
    : quickLog && !quickLogIntervalAvailable
      ? "Choose a shorter duration or another time — this interval is unavailable."
      : undefined;
  const quickLogMultiHint =
    quickLogMultiTargets && quickLogMultiBlocked.length === 0
      ? quickLogMultiPlacements
          .map(({ target, placement }) => `${target.weekdayName.slice(0, 3)} ${minuteToLabel(placement!.startMinutes)}`)
          .join(" · ")
      : undefined;

  const confirmQuickLog = useCallback(async () => {
    if (!quickLog || !quickLogTicket || !onDockLog || quickLogValidationMessage) {
      return;
    }
    const timeSpentSeconds = Math.round(quickLog.hours * 3600);
    if (quickLogMultiTargets && onDockLogMany) {
      const payloads: DockLogPayload[] = quickLogMultiPlacements
        .filter(({ placement }) => placement)
        .map(({ target, placement }) => ({
          issueKey: quickLogTicket.key,
          ticket: quickLogTicket,
          timeSpentSeconds,
          startedISO: startedISOForMinute(fromLocalDateKey(target.dateKey), placement!.startMinutes),
          comment: quickLog.comment.trim() || undefined
        }));
      const result = await onDockLogMany(payloads);
      if (result.created > 0) {
        setQuickLog(null);
      }
      return;
    }
    const started = quickLogStartedAt({
      dateKey: quickLog.dateKey,
      currentDate: now,
      timeSpentSeconds,
      startedMinutes: quickLog.startedMinutes
    });
    const success = await onDockLog({
      issueKey: quickLogTicket.key,
      ticket: quickLogTicket,
      timeSpentSeconds,
      startedISO: started.toISOString(),
      comment: quickLog.comment.trim() || undefined
    });
    if (success) {
      setQuickLog(null);
    }
  }, [now, onDockLog, onDockLogMany, quickLog, quickLogMultiPlacements, quickLogMultiTargets, quickLogTicket, quickLogValidationMessage]);

  const allWorklogs = useMemo(
    () => Object.values(syncResult?.daySummaries ?? {}).flatMap((bucket) => bucket.worklogs),
    [syncResult]
  );

  const openCopyPicker = useCallback((logs: JiraWorklog[], anchor: HTMLElement) => {
    setCopyPicker({ logs, anchor });
  }, []);
  const closeCopyPicker = useCallback(() => setCopyPicker(null), []);

  const copyDraft = useMemo(() => (copyPicker ? copyDraftFromWorklogs(copyPicker.logs) : undefined), [copyPicker]);
  const copySourceDateKey = copyPicker ? toLocalDateKey(new Date(copyPicker.logs[0].started)) : undefined;
  const copyTargets = useMemo(
    () =>
      copyDraft && copySourceDateKey
        ? buildCopyTargets({ days: weekState.days, sourceDateKey: copySourceDateKey, todayKey, issueKey: copyDraft.ticketKey })
        : [],
    [copyDraft, copySourceDateKey, todayKey, weekState.days]
  );

  const pickCopyTarget = useCallback(
    (target: CopyTarget) => {
      if (!copyDraft || !copySourceDateKey) {
        return;
      }
      const sourceDay = weekState.days.find((day) => day.dateKey === copySourceDateKey);
      const durationMinutes = Math.max(15, Math.round(copyDraft.hours * 60));
      const placement = copyStartMinutes({
        sourceStartMinutes: copyDraft.sourceStartMinutes,
        durationMinutes,
        committed: committedByDay.get(target.dateKey) ?? []
      });
      const placementHint = placement
        ? `${minuteToLabel(placement.startMinutes)}–${minuteToLabel(placement.startMinutes + durationMinutes)} · ${
            placement.placement === "same-time"
              ? `same time as ${sourceDay?.weekdayName ?? "the source day"}`
              : placement.placement === "after-last"
                ? "after your last entry"
                : "first free slot"
          }`
        : undefined;
      setCopyPicker(null);
      setQuickLog({
        ticketKey: copyDraft.ticketKey,
        ticketSummary: copyDraft.ticketSummary,
        ticket: copyDraft.ticket,
        mode: "copy",
        targetDayName: target.weekdayName,
        dateKey: target.dateKey,
        dayLabel: dropDayMeta.get(target.dateKey)?.label ?? target.dateKey,
        hours: copyDraft.hours,
        startedMinutes: placement?.startMinutes,
        placementHint,
        comment: copyDraft.comment
      });
    },
    [committedByDay, copyDraft, copySourceDateKey, dropDayMeta, weekState.days]
  );

  const pickCopyTargets = useCallback(
    (targets: CopyTarget[]) => {
      if (!copyDraft || targets.length === 0) {
        return;
      }
      if (targets.length === 1) {
        pickCopyTarget(targets[0]);
        return;
      }
      const ordered = [...targets].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      const quickTargets: QuickLogTarget[] = ordered.map((target) => ({
        dateKey: target.dateKey,
        weekdayName: target.weekdayName,
        dayLabel: dropDayMeta.get(target.dateKey)?.label ?? target.dateKey
      }));
      setCopyPicker(null);
      setQuickLog({
        ticketKey: copyDraft.ticketKey,
        ticketSummary: copyDraft.ticketSummary,
        ticket: copyDraft.ticket,
        mode: "copy",
        targets: quickTargets,
        sourceStartMinutes: copyDraft.sourceStartMinutes,
        dateKey: quickTargets[0].dateKey,
        dayLabel: quickTargets[0].dayLabel,
        hours: copyDraft.hours,
        comment: copyDraft.comment
      });
    },
    [copyDraft, dropDayMeta, pickCopyTarget]
  );

  // Command palette: "Book KEY on another day" lands here with the row's worklog ids.
  useEffect(() => {
    if (!bookRequest || !onDockLog) {
      return;
    }
    const logs = bookRequest.worklogIds
      .map((id) => allWorklogs.find((log) => log.id === id))
      .filter((log): log is JiraWorklog => Boolean(log));
    if (!canCopyWorklogs(logs)) {
      return;
    }
    const centerX = Math.round(window.innerWidth / 2 - 170);
    const centerY = Math.round(window.innerHeight / 2 - 80);
    setContextMenu(null);
    setCopyPicker({ logs, anchor: { x: centerX, y: centerY } });
    // Only the request token should retrigger this; worklog refreshes must not reopen the picker.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookRequest?.token]);

  /** Option-drag in Timeline dropped a duplicate at an exact slot: confirm it in the booking sheet. */
  const bookWorklogAt = useCallback(
    (worklog: JiraWorklog, patch: { startedISO: string; timeSpentSeconds: number }) => {
      const draft = copyDraftFromWorklogs([worklog]);
      if (!draft) {
        return;
      }
      const started = new Date(patch.startedISO);
      const dateKey = toLocalDateKey(started);
      const day = weekState.days.find((candidate) => candidate.dateKey === dateKey);
      if (!day || !dropDayMeta.get(dateKey)?.droppable) {
        return;
      }
      setQuickLog({
        ticketKey: draft.ticketKey,
        ticketSummary: draft.ticketSummary,
        ticket: draft.ticket,
        mode: "copy",
        targetDayName: day.weekdayName,
        dateKey,
        dayLabel: dropDayMeta.get(dateKey)?.label ?? dateKey,
        hours: patch.timeSpentSeconds / 3600,
        startedMinutes: started.getHours() * 60 + started.getMinutes(),
        comment: draft.comment
      });
    },
    [dropDayMeta, weekState.days]
  );

  /**
   * One delegated right-click handler for both modes: Summary rows carry `data-worklog-ids`,
   * Timeline blocks carry `data-worklog-id`, so the menu needs no extra props down the tree.
   */
  const openContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      if (!onDockLog) {
        return;
      }
      const host = (event.target as HTMLElement).closest<HTMLElement>("[data-worklog-ids], [data-worklog-id]");
      if (!host) {
        return;
      }
      const ids = (host.dataset.worklogIds ?? host.dataset.worklogId ?? "").split(",").filter(Boolean);
      const logs = ids
        .map((id) => allWorklogs.find((log) => log.id === id && !log.allocation))
        .filter((log): log is JiraWorklog => Boolean(log));
      if (logs.length === 0) {
        return;
      }
      event.preventDefault();
      setCopyPicker(null);
      setContextMenu({ logs, x: event.clientX, y: event.clientY });
    },
    [allWorklogs, onDockLog]
  );
  const closeContextMenu = useCallback(() => setContextMenu(null), []);
  const contextMenuItems = useMemo<MenuItem[]>(() => {
    if (!contextMenu) {
      return [];
    }
    const { logs, x, y } = contextMenu;
    const items: MenuItem[] = [];
    if (logs.length === 1) {
      items.push({
        id: "edit",
        label: "Edit worklog",
        icon: <Pencil size={13} strokeWidth={2} />,
        onSelect: () => onEditWorklog(logs[0])
      });
    }
    if (canCopyWorklogs(logs)) {
      items.push({
        id: "book",
        label: "Book on another day",
        icon: <CalendarPlus size={13} strokeWidth={2} />,
        onSelect: () => setCopyPicker({ logs, anchor: { x, y } })
      });
    }
    return items;
  }, [contextMenu, onEditWorklog]);

  const ghostColor = dragging ? dockColorMap.get(dragging.key) ?? DOCK_PALETTE[0] : DOCK_PALETTE[0];
  const hoverMeta = hoverDay ? dropDayMeta.get(hoverDay) : undefined;
  const hoverBlockedReason = hoverMeta?.droppable ? "occupied time" : hoverMeta?.blockedReason ?? "read-only";
  const showLanes = Boolean(viewMode === "summary" && dragging && hoverDay && hoverRect && !isHoverBlocked);
  const showTimelineSlot = Boolean(
    viewMode === "timeline" && dragging && hoverDay && hoverSlotRect && !isHoverBlocked
  );
  const showBlocked = Boolean(dragging && hoverDay && hoverRect && isHoverBlocked);
  const dropTagRect = viewMode === "timeline" && hoverSlotRect ? hoverSlotRect : hoverRect;

  return (
    <div className="view" onContextMenu={openContextMenu}>
      <WeekHeader
        weekStart={weekStart}
        currentWeekStart={currentWeekStart}
        remainingWeekHours={weekState.remainingWeekHours}
        trackedWeekHours={weekState.trackedWeekHours}
        billableWeekHours={weekState.jiraTrackedWeekHours}
        weeklyTargetHours={weekState.weeklyTargetHours}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        onPreviousWeek={onPreviousWeek}
        onCurrentWeek={onCurrentWeek}
        onNextWeek={onNextWeek}
        onAddTime={onAddTime}
        onOpenCommandPalette={onOpenCommandPalette}
        onOpenRecap={onOpenRecap}
        savedRecapCount={weekSavedRecaps.length}
        onOpenSavedRecap={() => weekSavedRecaps[0] && onOpenSavedRecap(weekSavedRecaps[0])}
        suggestionCount={suggestionDays.reduce((sum, day) => sum + countAcceptable(day.items), 0)}
        blockedSuggestionCount={suggestionDays.reduce((sum, day) => sum + day.items.length - countAcceptable(day.items), 0)}
        onAcceptAll={onAcceptSuggestions ? () => setAcceptScope("week") : undefined}
      />

      {viewMode === "summary" ? (
        <div className={`week-grid ${weekState.days.length >= 6 ? "is-compact" : ""}`}>
          {weekState.days.map((day) => {
            const worklogsByKey = new Map<string, JiraWorklog[]>();
            for (const log of syncResult?.daySummaries[day.dateKey]?.worklogs ?? []) {
              const list = worklogsByKey.get(log.issueKey) ?? [];
              list.push(log);
              worklogsByKey.set(log.issueKey, list);
            }
            return (
              <DayColumn
                key={day.dateKey}
                day={day}
                todayKey={todayKey}
                colorOf={colorOf}
                worklogsByKey={worklogsByKey}
                suggestions={suggestions?.[day.dateKey]}
                onAcceptSuggestion={onAcceptSuggestion}
                onAcceptDay={acceptDay}
                onAddTime={onAddTime}
                onEditWorklog={onEditWorklog}
                onCopyWorklogs={onDockLog ? openCopyPicker : undefined}
                onEditPersonalNote={onEditPersonalNote}
                onToggleSkipped={onToggleSkipped}
                onConfirmRecurring={onConfirmRecurring}
                onSkipRecurring={onSkipRecurring}
                onDeleteRecurring={onDeleteRecurring}
              />
            );
          })}
        </div>
      ) : (
        <WeekTimeline
          weekState={weekState}
          syncResult={syncResult}
          suggestions={suggestions}
          onAcceptSuggestion={onAcceptSuggestion}
          onAcceptDay={acceptDay}
          currentDate={now}
          todayKey={todayKey}
          timelineFocusTime={timelineFocusTime}
          timelineCenterOnNow={timelineCenterOnNow}
          onAddTime={onAddTime}
          onMoveWorklog={onMoveWorklog}
          onBookWorklog={onDockLog ? bookWorklogAt : undefined}
          onMoveRecurring={onMoveRecurring}
          onResizePersonalNote={onResizePersonalNote}
          onEditWorklog={onEditWorklog}
          onEditPersonalNote={onEditPersonalNote}
          onToggleSkipped={onToggleSkipped}
          onConfirmRecurring={onConfirmRecurring}
          onSkipRecurring={onSkipRecurring}
        />
      )}

      {dockTickets.length > 0 && onDockLog && (
        <ActiveWorkDock
          tickets={dockTickets}
          activeCount={activeTicketCount ?? dockTickets.length}
          open={dockOpen}
          shownCount={dockShown}
          draggingKey={dragging?.key ?? null}
          now={now}
          dragTarget={viewMode === "timeline" ? "timeline" : "day"}
          onToggleOpen={toggleDock}
          onLoadMore={loadMoreDock}
          onGrabCard={beginGrab}
        />
      )}

      {dragging && (
        <>
          <div
            ref={ghostRef}
            className="dock-ghost"
            style={{ transform: "translate(-9999px, -9999px)" }}
            aria-hidden="true"
          >
            <div className="dock-ghost-top">
              <span className="dock-card-dot" style={{ background: ghostColor.seg }} />
              <span className="dock-ghost-key" style={{ color: ghostColor.text }}>
                {dragging.key}
              </span>
            </div>
            <div className="dock-ghost-title">{dragging.summary}</div>
          </div>

          {showLanes && hoverRect && (
            <div
              className="drop-lanes"
              style={{ left: hoverRect.left, top: hoverRect.top, width: hoverRect.width, height: hoverRect.height }}
            >
              {LANE_HOURS.map((value) => (
                <div
                  key={value}
                  data-drop-day={hoverDay ?? ""}
                  data-drop-hours={value}
                  className={`drop-lane ${hoverHours === value ? "is-active" : ""}`}
                >
                  {value === 0.5 ? "0.5" : value}
                  <span className="drop-lane-unit">h</span>
                </div>
              ))}
            </div>
          )}

          {showTimelineSlot && hoverSlotRect && (
            <div
              className="timeline-drop-slot"
              style={{
                left: hoverSlotRect.left,
                top: hoverSlotRect.top,
                width: hoverSlotRect.width,
                height: hoverSlotRect.height
              }}
            >
              <span>{hoverStartedMinutes == null ? "1h" : `${minuteToLabel(hoverStartedMinutes)} · 1h`}</span>
            </div>
          )}

          {showBlocked && hoverRect && (
            <div
              className="drop-blocked"
              style={{ left: hoverRect.left, top: hoverRect.top, width: hoverRect.width, height: hoverRect.height }}
            >
              <div>
                <Ban size={20} strokeWidth={1.8} />
                <div className="drop-blocked-label">
                  Can’t log to {hoverMeta?.shortLabel ?? "this day"} — {hoverBlockedReason}
                </div>
              </div>
            </div>
          )}

          {dropTagRect && (viewMode === "summary" || isHoverBlocked) && (
            <div className="drop-tag" style={{ left: dropTagRect.left + 8, top: dropTagRect.top + 8 }}>
              {hoverMeta?.shortLabel}
              {viewMode === "timeline" && hoverStartedMinutes != null ? ` · ${minuteToLabel(hoverStartedMinutes)}` : ""}
            </div>
          )}
        </>
      )}

      {contextMenu && contextMenuItems.length > 0 && (
        <Menu
          label={`Actions for ${contextMenu.logs[0].issueKey}`}
          point={{ x: contextMenu.x, y: contextMenu.y }}
          open
          onOpenChange={(open) => {
            if (!open) {
              closeContextMenu();
            }
          }}
          items={contextMenuItems}
        />
      )}

      {copyPicker && copyDraft && (
        <CopyToDayPopover
          issueKey={copyDraft.ticketKey}
          hours={copyDraft.hours}
          targets={copyTargets}
          anchor={copyPicker.anchor}
          accentColor={colorOf(copyDraft.ticketKey).text}
          onPick={pickCopyTarget}
          onPickMany={onDockLogMany ? pickCopyTargets : undefined}
          onClose={closeCopyPicker}
        />
      )}

      {acceptDays.length > 0 && (
        <AcceptSuggestionsSheet
          key={acceptScope}
          days={acceptDays}
          isLogging={isLogging}
          onCancel={() => setAcceptScope(null)}
          onConfirm={(entries) => void confirmSuggestions(entries)}
          onReviewEntry={
            onAcceptSuggestion &&
            (({ dateKey, item }) => {
              const date = fromLocalDateKey(dateKey);
              setAcceptScope(null);
              onAcceptSuggestion(date, item.signal!, startedISOForMinute(date, item.startMin));
            })
          }
        />
      )}

      {quickLog && (
        <QuickLogSheet
          context={quickLogMultiHint ? { ...quickLog, placementHint: quickLogMultiHint } : quickLog}
          timeline={quickLogMultiTargets ? undefined : quickLogTimeline}
          color={quickLogColor}
          isLogging={isLogging}
          validationMessage={quickLogValidationMessage}
          onChangeHours={(hours) => setQuickLog((current) => (current ? { ...current, hours } : current))}
          onChangeRange={(range) =>
            setQuickLog((current) =>
              current ? quickLogContextForRange(current, range) : current
            )
          }
          onChangeComment={(comment) => setQuickLog((current) => (current ? { ...current, comment } : current))}
          onCancel={() => setQuickLog(null)}
          onConfirm={confirmQuickLog}
        />
      )}
    </div>
  );
};
