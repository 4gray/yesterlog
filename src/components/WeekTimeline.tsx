import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListChecks, LockKeyhole, Palmtree, Plus, Undo2 } from "lucide-react";
import type {
  DayTrackingSummary,
  JiraWorklog,
  PersonalNote,
  RecurringEntry,
  SyncResult,
  WeekState
} from "../../shared/types";
import {
  buildCommittedItems,
  buildPendingRecurringItems,
  clockTimeToMinutes,
  computeDayWindow,
  hourMarks,
  initialTimelineScrollTop,
  layoutHeight,
  minutesFromMidnight,
  minuteToY,
  type CalendarItem
} from "../domain/dayCalendar";
import { countAcceptable } from "../domain/daySuggestions";
import type { ReconstructSignal } from "../domain/reconstruct";
import { formatHours, fromLocalDateKey } from "../utils/date";
import type { AddTimePrefill } from "./AddTimeModal";
import { DayCalendar } from "./DayCalendar";
import type { CalendarMovePreview, CalendarMoveTarget } from "./useDayCalendarInteraction";
import type { RecurringConfirmPayload } from "./WeekRecurringRows";
import type { RecurringMovePatch } from "../app/useRecurringActions";

export type WeekSuggestions = Record<string, CalendarItem[]>;
/** Opens Add Time prefilled from a suggestion; nothing is logged until the user confirms. */
export type AcceptSuggestion = (date: Date, signal: ReconstructSignal, startedISO: string) => void;

const NO_SUGGESTIONS: CalendarItem[] = [];

interface WeekTimelineProps {
  weekState: WeekState;
  syncResult?: SyncResult;
  /** Detected-but-unlogged activity per day, already placed in free time. */
  suggestions?: WeekSuggestions;
  onAcceptSuggestion?: AcceptSuggestion;
  onAcceptDay?: (dateKey: string) => void;
  currentDate: Date;
  todayKey: string;
  timelineFocusTime?: string;
  timelineCenterOnNow?: boolean;
  onAddTime: (date?: Date, prefill?: AddTimePrefill) => void;
  onMoveWorklog: (worklog: JiraWorklog, patch: { startedISO: string; timeSpentSeconds: number }) => Promise<boolean>;
  /** Option/Alt-drag books a second entry for the worklog at the dropped day and time. */
  onBookWorklog?: (worklog: JiraWorklog, patch: { startedISO: string; timeSpentSeconds: number }) => void;
  onMoveRecurring: (entry: RecurringEntry, patch: RecurringMovePatch) => Promise<boolean>;
  onResizePersonalNote?: (
    note: PersonalNote,
    patch: { startedISO: string; timeSpentSeconds: number }
  ) => Promise<boolean>;
  onEditWorklog: (worklog: JiraWorklog) => void;
  onEditPersonalNote: (note: PersonalNote) => void;
  onToggleSkipped: (dateKey: string) => void;
  onConfirmRecurring?: (payload: RecurringConfirmPayload) => Promise<boolean> | void;
  onSkipRecurring?: (eventId: string, dateKey: string) => Promise<boolean> | void;
}

const noRecurringConfirm = () => undefined;
const noRecurringSkip = () => undefined;

const TimelineDayHeader = ({
  day,
  todayKey,
  suggestionCount,
  onAcceptDay,
  onAddTime,
  onToggleSkipped
}: {
  day: DayTrackingSummary;
  todayKey: string;
  suggestionCount: number;
  onAcceptDay?: (dateKey: string) => void;
  onAddTime: (date?: Date, prefill?: AddTimePrefill) => void;
  onToggleSkipped: (dateKey: string) => void;
}) => {
  const date = fromLocalDateKey(day.dateKey);
  const isFuture = day.dateKey > todayKey;
  const canCreate = day.isConfiguredWorkingDay && !day.isSkipped && !isFuture;
  const progress = day.targetHours > 0 ? Math.min(day.trackedHours / day.targetHours, 1) : 0;
  const progressClass = day.trackedHours >= day.targetHours && day.targetHours > 0 ? "is-complete" : "is-partial";

  return (
    <div
      className={`week-tl-day-head${day.isToday ? " is-today" : ""}${isFuture ? " is-future" : ""}${day.isSkipped ? " is-skipped" : ""}`}
    >
      <div className="week-tl-day-title">
        <span className="week-tl-day-name">{day.weekdayName.slice(0, 3)}</span>
        <span className="week-tl-day-date">{date.getDate()}</span>
        {day.isToday && <span className="week-tl-day-chip">Today</span>}
      </div>
      <div className="week-tl-day-actions">
        {suggestionCount > 1 && onAcceptDay && (
          <button
            type="button"
            className="week-tl-icon-button is-accept-all"
            onClick={() => onAcceptDay(day.dateKey)}
            aria-label={`Accept all ${suggestionCount} suggestions for ${day.weekdayName}`}
            title={`Accept all ${suggestionCount} suggestions`}
          >
            <ListChecks size={13} strokeWidth={2.1} />
            {suggestionCount}
          </button>
        )}
        {day.isConfiguredWorkingDay && (
          <button
            type="button"
            className="week-tl-icon-button is-vacation"
            onClick={() => onToggleSkipped(day.dateKey)}
            aria-pressed={day.isSkipped}
            aria-label={day.isSkipped ? `Restore ${day.weekdayName}` : `Mark ${day.weekdayName} as vacation`}
            title={day.isSkipped ? "Restore day" : "Mark as vacation"}
          >
            {day.isSkipped ? <Undo2 size={13} strokeWidth={2.1} /> : <Palmtree size={13} strokeWidth={2.1} />}
          </button>
        )}
        {canCreate && (
          <button
            type="button"
            className={`week-tl-icon-button is-add${day.isToday ? " is-today" : ""}`}
            onClick={() => onAddTime(date)}
            aria-label={`Log time for ${day.weekdayName}`}
            title="Log time"
          >
            <Plus size={13} strokeWidth={2.4} />
          </button>
        )}
      </div>
      <div className="week-tl-day-total">
        <strong>{day.isSkipped ? "—" : formatHours(day.trackedHours)}</strong>
        <span>/ {formatHours(day.targetHours)}</span>
      </div>
      <div className="week-tl-progress" aria-hidden="true">
        {!day.isSkipped && <span className={progressClass} style={{ width: `${progress * 100}%` }} />}
      </div>
    </div>
  );
};

/** Five Day-calendar interaction surfaces aligned to one shared vertical time scale. */
export const WeekTimeline = ({
  weekState,
  syncResult,
  suggestions,
  onAcceptSuggestion,
  onAcceptDay,
  currentDate,
  todayKey,
  timelineFocusTime,
  timelineCenterOnNow = true,
  onAddTime,
  onMoveWorklog,
  onBookWorklog,
  onMoveRecurring,
  onResizePersonalNote,
  onEditWorklog,
  onEditPersonalNote,
  onToggleSkipped,
  onConfirmRecurring,
  onSkipRecurring
}: WeekTimelineProps) => {
  const dayData = useMemo(
    () =>
      weekState.days.map((day) => {
        const worklogs = syncResult?.daySummaries[day.dateKey]?.worklogs ?? [];
        const pending = onConfirmRecurring && onSkipRecurring ? day.pendingRecurring : [];
        return {
          day,
          worklogs,
          pending,
          items: buildCommittedItems(worklogs, day.personalNotes, day.recurringEntries),
          pendingItems: buildPendingRecurringItems(pending)
        };
      }),
    [onConfirmRecurring, onSkipRecurring, syncResult, weekState.days]
  );
  const layout = useMemo(
    () => computeDayWindow(dayData.flatMap(({ items, pendingItems }) => [...items, ...pendingItems]), { pxPerHour: 54 }),
    [dayData]
  );
  const marks = useMemo(() => hourMarks(layout), [layout]);
  const height = layoutHeight(layout);
  const gridTemplateColumns = `52px repeat(${Math.max(weekState.days.length, 1)}, minmax(172px, 1fr))`;
  const scrollRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const containsToday = weekState.days.some((day) => day.dateKey === todayKey);
  const [movePreview, setMovePreview] = useState<CalendarMovePreview>();
  const moveTargets = useMemo(() => {
    const targets = new Map<string, Omit<CalendarMoveTarget, "track">>();
    for (const { day, items } of dayData) {
      const isEditable =
        day.dateKey <= todayKey &&
        day.isConfiguredWorkingDay &&
        !day.isSkipped;
      if (isEditable) {
        targets.set(day.dateKey, {
          id: day.dateKey,
          date: fromLocalDateKey(day.dateKey),
          layout,
          items
        });
      }
    }
    return targets;
  }, [dayData, layout, todayKey]);
  const resolveMoveTarget = useCallback(
    (clientX: number, clientY: number): CalendarMoveTarget | undefined => {
      if (typeof document.elementFromPoint !== "function") {
        return undefined;
      }
      const element = document.elementFromPoint(clientX, clientY);
      const track = element?.closest<HTMLElement>("[data-worklog-move-day]");
      const dateKey = track?.dataset.worklogMoveDay;
      const target = dateKey ? moveTargets.get(dateKey) : undefined;
      return track && target ? { ...target, track } : undefined;
    },
    [moveTargets]
  );

  useEffect(() => {
    if (!scrollRef.current) {
      return;
    }
    const focusOnNow = containsToday && timelineCenterOnNow;
    const bodyOffset = headRef.current?.offsetHeight ?? 90;
    scrollRef.current.scrollTop =
      bodyOffset +
      initialTimelineScrollTop(
        focusOnNow ? minutesFromMidnight(currentDate) : clockTimeToMinutes(timelineFocusTime),
        layout,
        scrollRef.current.clientHeight,
        focusOnNow ? "now" : "focus"
      );
  }, [
    containsToday,
    currentDate,
    layout.endMin,
    layout.pxPerHour,
    layout.startMin,
    timelineCenterOnNow,
    timelineFocusTime,
    weekState.weekKey
  ]);

  return (
    <div className="week-timeline" aria-label="Week timeline">
      <div className="week-timeline-scroll" ref={scrollRef}>
        <div className="week-timeline-canvas">
          <div className="week-timeline-head" ref={headRef} style={{ gridTemplateColumns }}>
            <div className="week-tl-gutter-head" aria-hidden="true" />
            {weekState.days.map((day) => (
              <TimelineDayHeader
                key={day.dateKey}
                day={day}
                todayKey={todayKey}
                suggestionCount={countAcceptable(suggestions?.[day.dateKey])}
                onAcceptDay={onAcceptDay}
                onAddTime={onAddTime}
                onToggleSkipped={onToggleSkipped}
              />
            ))}
          </div>

          <div className="week-timeline-body" style={{ gridTemplateColumns, height: `${height}px` }}>
            <div className="week-tl-gutter" aria-hidden="true">
              {marks.map((mark) => (
                <span key={mark.min} style={{ top: `${minuteToY(mark.min, layout)}px` }}>
                  {mark.label}
                </span>
              ))}
            </div>

            {dayData.map(({ day, worklogs, pending, items }) => {
              const isFuture = day.dateKey > todayKey;
              const readOnly = isFuture || day.isSkipped || !day.isConfiguredWorkingDay;
              const date = fromLocalDateKey(day.dateKey);
              return (
                <div
                  key={day.dateKey}
                  className={`week-tl-day${day.isToday ? " is-today" : ""}${isFuture ? " is-future" : ""}${day.isSkipped ? " is-skipped" : ""}`}
                >
                  {day.isSkipped ? (
                    <div className="week-tl-vacation" data-drop-day={day.dateKey}>
                      <Palmtree size={42} strokeWidth={1.35} aria-hidden="true" />
                      <span>Vacation</span>
                    </div>
                  ) : (
                    <DayCalendar
                      date={date}
                      now={currentDate}
                      worklogs={worklogs}
                      notes={day.personalNotes}
                      recurring={day.recurringEntries}
                      pending={pending}
                      ghosts={readOnly ? NO_SUGGESTIONS : suggestions?.[day.dateKey] ?? NO_SUGGESTIONS}
                      layoutOverride={layout}
                      embedded
                      readOnly={readOnly}
                      dropDateKey={day.dateKey}
                      moveTargetId={readOnly ? undefined : day.dateKey}
                      resolveMoveTarget={readOnly ? undefined : resolveMoveTarget}
                      onMovePreview={readOnly ? undefined : setMovePreview}
                      externalMovePreview={
                        movePreview?.targetId === day.dateKey && movePreview.sourceId !== day.dateKey
                          ? movePreview
                          : undefined
                      }
                      relocatingItemId={
                        movePreview?.sourceId === day.dateKey &&
                        movePreview.targetId !== day.dateKey &&
                        !movePreview.duplicate
                          ? movePreview.item.id
                          : undefined
                      }
                      onCreateAt={(prefill) => onAddTime(date, prefill)}
                      onMoveWorklog={onMoveWorklog}
                      onBookWorklog={onBookWorklog}
                      onMoveRecurring={onMoveRecurring}
                      onResizePersonalNote={onResizePersonalNote}
                      onPromoteGhost={(signal, startedISO) => onAcceptSuggestion?.(date, signal, startedISO)}
                      onConfirmRecurring={onConfirmRecurring ?? noRecurringConfirm}
                      onSkipRecurring={onSkipRecurring ?? noRecurringSkip}
                      onEditWorklog={onEditWorklog}
                      onEditPersonalNote={onEditPersonalNote}
                    />
                  )}
                  {isFuture && !day.isSkipped && items.length === 0 && (
                    <div className="week-tl-readonly" aria-label="Future day, read-only">
                      <LockKeyhole size={17} strokeWidth={1.6} />
                      <span>Future day</span>
                      <small>Read-only until this day begins</small>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
