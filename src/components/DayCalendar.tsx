import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JiraWorklog, PendingRecurringOccurrence, PersonalNote, RecurringEntry } from "../../shared/types";
import { formatClock, toLocalDateKey } from "../utils/date";
import {
  buildCommittedItems,
  buildPendingRecurringItems,
  computeDayWindow,
  DEFAULT_TIMELINE_FOCUS_MIN,
  findGaps,
  hourMarks,
  initialTimelineScrollTop,
  layoutColumns,
  layoutHeight,
  minutesFromMidnight,
  minuteToLabel,
  minutesToClockTime,
  minuteToY,
  rectForRange,
  startedISOForMinute,
  type CalendarItem,
  type DayLayout,
  type Range
} from "../domain/dayCalendar";
import { isAllocatedWorklog } from "../domain/worklogAllocation";
import type { ReconstructSignal } from "../domain/reconstruct";
import type { RecurringConfirmPayload } from "../app/useRecurringActions";
import type { RecurringMovePatch } from "../app/useRecurringActions";
import type { AddTimePrefill } from "./AddTimeModal";
import { useTicketPreview } from "./TicketPreview";
import { blockSizeClass, CalendarBlock } from "./CalendarBlock";
import {
  useDayCalendarInteraction,
  type CalendarMovePreview,
  type CalendarMoveTarget
} from "./useDayCalendarInteraction";

interface DayCalendarProps {
  date: Date;
  /** App clock, injectable for deterministic demo/screenshots. */
  now?: Date;
  worklogs: JiraWorklog[];
  notes: PersonalNote[];
  /** Confirmed recurring rituals (standups, planning…) for the day, as committed blocks. */
  recurring: RecurringEntry[];
  /** Scheduled-but-unconfirmed recurring rituals for the day, as suggestion blocks. */
  pending: PendingRecurringOccurrence[];
  /** Detected-but-unlogged activity (ghost layer). */
  ghosts: CalendarItem[];
  pxPerHour?: number;
  /** Saved time around which non-current days initially open. */
  initialFocusMin?: number;
  /** Current-day timelines frame the live time when enabled. */
  centerOnNow?: boolean;
  /** Reuse a parent-computed window so several day columns share one time scale. */
  layoutOverride?: DayLayout;
  /** Drop the nested scroller/gutter when the calendar is hosted by a week timeline. */
  embedded?: boolean;
  /** Disable create/move/resize while keeping existing blocks inspectable. */
  readOnly?: boolean;
  /** Enables exact-time drops from Week's active-work dock. */
  dropDateKey?: string;
  /** Enables whole-worklog moves between coordinated Week timeline columns. */
  moveTargetId?: string;
  resolveMoveTarget?: (clientX: number, clientY: number) => CalendarMoveTarget | undefined;
  onMovePreview?: (preview?: CalendarMovePreview) => void;
  externalMovePreview?: CalendarMovePreview;
  relocatingItemId?: string;
  /** Open the Add-Time popup for a new entry (empty-slot drag/click, or a rail ticket). */
  onCreateAt: (prefill: AddTimePrefill) => void;
  /** Commit a drag move/resize of an existing worklog (optimistic). */
  onMoveWorklog: (worklog: JiraWorklog, patch: { startedISO: string; timeSpentSeconds: number }) => Promise<boolean>;
  /** Option/Alt-drag of a worklog: book a second entry at the dropped time instead of moving. */
  onBookWorklog?: (worklog: JiraWorklog, patch: { startedISO: string; timeSpentSeconds: number }) => void;
  /** Commit a local note edge resize directly to IndexedDB. */
  onResizePersonalNote?: (
    note: PersonalNote,
    patch: { startedISO: string; timeSpentSeconds: number }
  ) => Promise<boolean>;
  /** Commit a local per-day move/resize of a confirmed recurring event. */
  onMoveRecurring: (entry: RecurringEntry, patch: RecurringMovePatch) => Promise<boolean>;
  /** Promote a ghost to a real worklog (opens the prefilled popup). */
  onPromoteGhost: (signal: ReconstructSignal, startedISO: string) => void;
  /** Confirm a pending recurring ritual with its defaults (mirrors the Week card's ✓). */
  onConfirmRecurring: (payload: RecurringConfirmPayload) => Promise<boolean> | void;
  /** Skip a pending recurring ritual for the day (mirrors the Week card's ✗). */
  onSkipRecurring: (eventId: string, dateKey: string) => Promise<boolean> | void;
  onEditWorklog: (worklog: JiraWorklog) => void;
  onEditPersonalNote: (note: PersonalNote) => void;
}

/** Ghosts live in a right-side band so they stay visible even over logged blocks. */
const GHOST_BAND_LEFT_PCT = 60;
const GHOST_BAND_WIDTH_PCT = 38;
/** Minimum visible block height (px) when there is room for it. */
const MIN_BLOCK_PX = 16;
/** Suggestions and pending rituals keep their true height down to this, so neighbours never overlap. */
const MIN_SUGGESTION_PX = 12;

const rangeToSeconds = (range: Range) => Math.round((range.endMin - range.startMin) * 60);

/** Only surface gaps at least this long as "log this gap" affordances. */
const GAP_MIN_MINUTES = 30;
const canMoveAcrossDays = (item: CalendarItem) => Boolean(item.worklog);

/**
 * Google-Calendar-style single-day timeline. Worklogs and notes render as proportional,
 * column-packed blocks on an hour grid. Drag an empty slot to create, drag a worklog to
 * move it, drag its edges to resize; click a block to edit.
 */
export const DayCalendar = ({
  date,
  now,
  worklogs,
  notes,
  recurring,
  pending,
  ghosts,
  pxPerHour,
  initialFocusMin = DEFAULT_TIMELINE_FOCUS_MIN,
  centerOnNow = true,
  layoutOverride,
  embedded = false,
  readOnly = false,
  dropDateKey,
  moveTargetId,
  resolveMoveTarget,
  onMovePreview,
  externalMovePreview,
  relocatingItemId,
  onCreateAt,
  onMoveWorklog,
  onBookWorklog,
  onResizePersonalNote,
  onMoveRecurring,
  onPromoteGhost,
  onConfirmRecurring,
  onSkipRecurring,
  onEditWorklog,
  onEditPersonalNote
}: DayCalendarProps) => {
  const cardProps = useTicketPreview();
  const items = useMemo(() => buildCommittedItems(worklogs, notes, recurring), [worklogs, notes, recurring]);
  const pendingItems = useMemo(() => buildPendingRecurringItems(pending), [pending]);
  const positioned = useMemo(() => layoutColumns(items), [items]);
  const positionedGhosts = useMemo(() => layoutColumns(ghosts.filter((item) => !item.hasNoFreeSlot)), [ghosts]);
  // Window must account for ghosts and pending suggestions too, or activity outside the
  // logged span clamps to the grid edge and renders at the wrong time.
  const computedLayout = useMemo(
    () => computeDayWindow([...items, ...ghosts, ...pendingItems], { pxPerHour }),
    [items, ghosts, pendingItems, pxPerHour]
  );
  const layout = layoutOverride ?? computedLayout;
  const marks = useMemo(() => hourMarks(layout), [layout]);
  const height = layoutHeight(layout);

  // How far each committed block may extend before the next block in its column, so the
  // MIN_BLOCK_PX floor never makes a short block overlap (and hide the resize handle of)
  // an adjacent one.
  const capMinById = useMemo(() => {
    const map = new Map<string, number>();
    for (const { item, column } of positioned) {
      let cap = layout.endMin;
      for (const other of positioned) {
        if (other.column === column && other.item.startMin >= item.endMin && other.item.startMin < cap) {
          cap = other.item.startMin;
        }
      }
      map.set(item.id, cap);
    }
    return map;
  }, [positioned, layout.endMin]);

  // Interior holes between the first and last logged block — the "you forgot to log
  // this" moments worth surfacing (leading/trailing empty space is obvious and skipped).
  const gaps = useMemo(() => {
    if (readOnly || items.length === 0) {
      return [];
    }
    const firstStart = Math.min(...items.map((item) => item.startMin));
    const lastEnd = Math.max(...items.map((item) => item.endMin));
    return findGaps(items, firstStart, lastEnd, GAP_MIN_MINUTES);
  }, [items, readOnly]);

  const [liveNow, setLiveNow] = useState(() => new Date());
  const effectiveNow = now ?? liveNow;
  const isToday = toLocalDateKey(date) === toLocalDateKey(effectiveNow);
  const nowMin = minutesFromMidnight(effectiveNow);
  useEffect(() => {
    if (now || !isToday) {
      return;
    }
    const tick = () => setLiveNow(new Date());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, [isToday, now]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dateKey = toLocalDateKey(date);
  useEffect(() => {
    if (embedded || !scrollRef.current) {
      return;
    }
    const focusOnNow = isToday && centerOnNow;
    scrollRef.current.scrollTop = initialTimelineScrollTop(
      focusOnNow ? nowMin : initialFocusMin,
      layout,
      scrollRef.current.clientHeight,
      focusOnNow ? "now" : "focus"
    );
    // Reframe when the selected day or preference changes. Live minute ticks intentionally
    // stay out of the dependency list so they never yank a user's manual scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerOnNow, dateKey, embedded, initialFocusMin, isToday, layout.endMin, layout.pxPerHour, layout.startMin]);

  const selectItem = useCallback(
    (item: CalendarItem) => {
      if (item.worklog) {
        onEditWorklog(item.worklog);
      } else if (item.note) {
        onEditPersonalNote(item.note);
      } else if (item.signal) {
        onPromoteGhost(item.signal, startedISOForMinute(date, item.startMin));
      }
    },
    [date, onEditWorklog, onEditPersonalNote, onPromoteGhost]
  );

  const confirmPending = useCallback(
    (pendingOccurrence: PendingRecurringOccurrence) => {
      void onConfirmRecurring({
        eventId: pendingOccurrence.eventId,
        dateKey: pendingOccurrence.dateKey,
        timeSpentSeconds: pendingOccurrence.defaultDurationMinutes * 60,
        note: pendingOccurrence.defaultNote?.trim() || undefined
      });
    },
    [onConfirmRecurring]
  );

  const { draft, startCreate, startBlockDrag } = useDayCalendarInteraction({
    layout,
    items,
    trackRef,
    onCreate: (range) =>
      onCreateAt({ startedISO: startedISOForMinute(date, range.startMin), timeSpentSeconds: rangeToSeconds(range) }),
    onCommitMove: (item, range, target, options) => {
      if (options?.duplicate) {
        if (item.worklog && onBookWorklog) {
          onBookWorklog(item.worklog, {
            startedISO: startedISOForMinute(target?.date ?? date, range.startMin),
            timeSpentSeconds: Math.max(60, Math.round((range.endMin - range.startMin) * 60))
          });
        }
        return;
      }
      if (item.note) {
        const startUnchanged = range.startMin === item.startMin;
        void onResizePersonalNote?.(item.note, {
          startedISO: startUnchanged ? item.note.startedISO : startedISOForMinute(date, range.startMin),
          timeSpentSeconds: Math.max(60, Math.round((range.endMin - range.startMin) * 60))
        });
        return;
      }
      if (item.signal) {
        onPromoteGhost(item.signal, startedISOForMinute(date, range.startMin));
        return;
      }
      if (item.recurring) {
        void onMoveRecurring(item.recurring, {
          localTime: minutesToClockTime(range.startMin),
          timeSpentSeconds: Math.max(60, Math.round((range.endMin - range.startMin) * 60))
        });
        return;
      }
      const worklog = item.worklog;
      if (!worklog) {
        return;
      }
      // Preserve the untouched edge: when the start didn't move (resize-end), keep the
      // original started (seconds and all) so only the duration changes.
      const startUnchanged = range.startMin === item.startMin;
      const movedToAnotherDay = Boolean(target && target.id !== moveTargetId);
      const startedISO =
        startUnchanged && !movedToAnotherDay
          ? worklog.started
          : startedISOForMinute(target?.date ?? date, range.startMin);
      const baseStartMin = startUnchanged ? item.startMin : range.startMin;
      const timeSpentSeconds = Math.max(60, Math.round((range.endMin - baseStartMin) * 60));
      void onMoveWorklog(worklog, { startedISO, timeSpentSeconds });
    },
    onSelect: selectItem,
    sourceMoveTargetId: moveTargetId,
    resolveMoveTarget,
    canMoveAcrossTargets: canMoveAcrossDays,
    canDuplicate: onBookWorklog
      ? (item) => Boolean(item.worklog) && !isAllocatedWorklog(item.worklog!)
      : undefined,
    onMovePreview
  });
  // While Option-dragging, the original keeps its place and a "+ BOOK" preview follows the pointer.
  // Over another column the destination renders the preview (externalMovePreview), so hide ours.
  const duplicateDraft = draft?.kind === "move" && draft.duplicate ? draft : undefined;
  const showLocalDuplicatePreview = Boolean(
    duplicateDraft && (!duplicateDraft.targetId || !moveTargetId || duplicateDraft.targetId === moveTargetId)
  );

  const nowY = minuteToY(nowMin, layout);
  const showNow = isToday && nowMin >= layout.startMin && nowMin <= layout.endMin;
  const draftRect = draft?.kind === "create" ? rectForRange(draft.range.startMin, draft.range.endMin, layout) : null;

  return (
    <div className={`cal${embedded ? " cal--embedded" : ""}${readOnly ? " is-read-only" : ""}`}>
      <div className="cal-scroll" ref={scrollRef}>
        <div className="cal-body" style={{ height: `${height}px` }}>
          {!embedded && (
            <div className="cal-gutter">
              {marks.map((mark) => (
                <div className="cal-hour" key={mark.min} style={{ top: `${minuteToY(mark.min, layout)}px` }}>
                  {mark.label}
                </div>
              ))}
            </div>
          )}
          <div
            className={`cal-track${externalMovePreview ? " is-worklog-move-target" : ""}`}
            ref={trackRef}
            onPointerDown={readOnly ? undefined : startCreate}
            role="presentation"
            title={readOnly ? "This day is read-only" : "Drag an empty slot to log time"}
            data-drop-day={dropDateKey}
            data-drop-timeline={dropDateKey ? "true" : undefined}
            data-timeline-start={dropDateKey ? layout.startMin : undefined}
            data-timeline-end={dropDateKey ? layout.endMin : undefined}
            data-worklog-move-day={moveTargetId}
          >
            {marks.map((mark) => (
              <div className="cal-line" key={mark.min} style={{ top: `${minuteToY(mark.min, layout)}px` }} />
            ))}
            {showNow && (
              <div className="cal-now" style={{ top: `${nowY}px` }} aria-hidden="true">
                <span className="cal-now-dot" />
              </div>
            )}
            {gaps.map((gap) => {
              const rect = rectForRange(gap.startMin, gap.endMin, layout);
              return (
                <div key={`gap:${gap.startMin}`} className="cal-gap" style={{ top: `${rect.top}px`, height: `${rect.height}px` }}>
                  <button
                    type="button"
                    className="cal-gap-fill"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      onCreateAt({
                        startedISO: startedISOForMinute(date, gap.startMin),
                        timeSpentSeconds: rangeToSeconds(gap)
                      });
                    }}
                  >
                    + Log this {minuteToLabel(gap.startMin)}–{minuteToLabel(gap.endMin)} gap
                  </button>
                </div>
              );
            })}
            {positioned.map(({ item, column, columns }) => {
              const widthPct = 100 / columns;
              const isDragging = draft?.itemId === item.id && !duplicateDraft;
              const isRelocating = relocatingItemId === item.id;
              const range =
                isDragging && !isRelocating
                  ? draft!.range
                  : { startMin: item.startMin, endMin: item.endMin };
              const rect = rectForRange(range.startMin, range.endMin, layout);
              const capBottom = minuteToY(capMinById.get(item.id) ?? layout.endMin, layout);
              const blockHeight = isDragging
                ? Math.max(rect.height, MIN_BLOCK_PX)
                : Math.max(4, Math.min(Math.max(rect.height, MIN_BLOCK_PX), capBottom - rect.top));
              return (
                <CalendarBlock
                  key={item.id}
                  item={item}
                  top={rect.top}
                  height={blockHeight}
                  left={`calc(${column * widthPct}% + 4px)`}
                  width={`calc(${widthPct}% - ${columns > 1 ? 6 : 14}px)`}
                  labelStartMin={range.startMin}
                  labelEndMin={range.endMin}
                  dragging={isDragging}
                  relocating={isRelocating}
                  draggable={
                    !readOnly &&
                    ((item.kind === "worklog" && Boolean(item.worklog) && !isAllocatedWorklog(item.worklog!)) ||
                      (item.kind === "recurring" && Boolean(item.recurring)))
                  }
                  resizeStart={
                    !readOnly &&
                    ((item.kind === "worklog" && Boolean(item.worklog) && !isAllocatedWorklog(item.worklog!)) ||
                      (item.kind === "note" && Boolean(item.note)) ||
                      (item.kind === "recurring" && Boolean(item.recurring)))
                  }
                  resizeEnd={
                    !readOnly &&
                    ((item.kind === "worklog" && Boolean(item.worklog) && !isAllocatedWorklog(item.worklog!)) ||
                      (item.kind === "note" && Boolean(item.note)) ||
                      (item.kind === "recurring" && Boolean(item.recurring)))
                  }
                  minimal={embedded && columns > 1}
                  onSelect={selectItem}
                  onBlockDrag={
                    !readOnly &&
                    ((item.kind === "worklog" && item.worklog && !isAllocatedWorklog(item.worklog)) ||
                      (item.kind === "note" && item.note) ||
                      (item.kind === "recurring" && item.recurring))
                      ? startBlockDrag
                      : undefined
                  }
                />
              );
            })}
            {duplicateDraft && showLocalDuplicatePreview && (() => {
              const source = items.find((item) => item.id === duplicateDraft.itemId);
              if (!source) {
                return null;
              }
              const previewRect = rectForRange(duplicateDraft.range.startMin, duplicateDraft.range.endMin, layout);
              return (
                <CalendarBlock
                  item={source}
                  top={previewRect.top}
                  height={Math.max(previewRect.height, MIN_BLOCK_PX)}
                  left="4px"
                  width="calc(100% - 14px)"
                  labelStartMin={duplicateDraft.range.startMin}
                  labelEndMin={duplicateDraft.range.endMin}
                  dragging
                  preview
                  duplicatePreview
                  minimal={embedded}
                  onSelect={selectItem}
                />
              );
            })()}
            {externalMovePreview && (() => {
              const previewRect = rectForRange(
                externalMovePreview.range.startMin,
                externalMovePreview.range.endMin,
                layout
              );
              return (
                <CalendarBlock
                  item={externalMovePreview.item}
                  top={previewRect.top}
                  height={Math.max(previewRect.height, MIN_BLOCK_PX)}
                  left="4px"
                  width="calc(100% - 14px)"
                  labelStartMin={externalMovePreview.range.startMin}
                  labelEndMin={externalMovePreview.range.endMin}
                  dragging
                  preview
                  duplicatePreview={externalMovePreview.duplicate}
                  minimal={embedded}
                  onSelect={selectItem}
                />
              );
            })()}
            {/* Pending rituals overlay the committed lane (translucent + dashed) so a
                scheduled-but-unconfirmed standup stays visible even when a worklog overlaps
                its slot — matching how the Week view always lists it. Click confirms with
                defaults; the corner ✗ skips it for the day. */}
            {!readOnly && pendingItems.map((item) => {
              const occurrence = item.pending!;
              const rect = rectForRange(item.startMin, item.endMin, layout);
              const durationLabel = formatClock(Math.round((item.endMin - item.startMin) * 60));
              const blockHeight = Math.max(rect.height - 1, MIN_SUGGESTION_PX);
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  className={`cal-block cal-block--meeting cal-block--recurring-pending${blockSizeClass(blockHeight)}`}
                  style={{ top: `${rect.top}px`, height: `${blockHeight}px`, left: "4px", width: "calc(100% - 14px)" }}
                  title=""
                  aria-label={`Confirm ${occurrence.title}, ${durationLabel}`}
                  {...cardProps({
                    title: occurrence.title,
                    duration: durationLabel,
                    meta: `${minuteToLabel(item.startMin)}–${minuteToLabel(item.endMin)} · planned meeting`,
                    note: occurrence.defaultNote,
                    hint: "Click to confirm it, or skip it with ×"
                  })}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => confirmPending(occurrence)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      confirmPending(occurrence);
                    }
                  }}
                >
                  <span className="cal-block-head">
                    <span className="cal-block-title">{occurrence.title}</span>
                  </span>
                  <span className="cal-block-meta">
                    {minuteToLabel(item.startMin)}–{minuteToLabel(item.endMin)} · {durationLabel}
                  </span>
                  <button
                    type="button"
                    className="cal-pending-skip"
                    aria-label={`Skip ${occurrence.title} today`}
                    title="Skip today"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      void onSkipRecurring(occurrence.eventId, occurrence.dateKey);
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}
            {positionedGhosts.map(({ item, column, columns }) => {
              // Week places ghosts in free time, so they can use the whole narrow column.
              const colWidth = (embedded ? 100 : GHOST_BAND_WIDTH_PCT) / columns;
              const bandLeft = embedded ? 0 : GHOST_BAND_LEFT_PCT;
              const isDragging = draft?.itemId === item.id;
              const range = isDragging ? draft!.range : item;
              const rect = rectForRange(range.startMin, range.endMin, layout);
              return (
                <CalendarBlock
                  key={item.id}
                  item={item}
                  top={rect.top}
                  height={Math.max(rect.height - 1, MIN_SUGGESTION_PX)}
                  left={`calc(${bandLeft + column * colWidth}% + ${embedded ? 4 : 2}px)`}
                  width={`calc(${colWidth}% - ${embedded ? 14 : 4}px)`}
                  labelStartMin={range.startMin}
                  labelEndMin={range.endMin}
                  dragging={isDragging}
                  draggable={!readOnly}
                  minimal={embedded && columns > 1}
                  onSelect={selectItem}
                  onBlockDrag={readOnly ? undefined : startBlockDrag}
                />
              );
            })}
            {draftRect && (
              <div
                className="cal-block cal-block--draft"
                style={{ top: `${draftRect.top}px`, height: `${Math.max(draftRect.height, MIN_BLOCK_PX)}px`, left: "4px", width: "calc(100% - 14px)" }}
              >
                <span className="cal-block-meta">
                  {minuteToLabel(draft!.range.startMin)}–{minuteToLabel(draft!.range.endMin)}
                </span>
              </div>
            )}
            {items.length === 0 && ghosts.length === 0 && !draft && (
              <div className="cal-empty">{readOnly ? "No time logged." : "No time logged yet — drag a slot to start."}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
