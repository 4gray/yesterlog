import { memo, type PointerEvent as ReactPointerEvent } from "react";
import { formatClock } from "../utils/date";
import { minuteToLabel, type CalendarItem } from "../domain/dayCalendar";
import { CONFIDENCE_LABEL } from "./ghostPrefill";
import { useTicketPreview, type TicketPreviewContent } from "./TicketPreview";
import type { DragKind } from "./useDayCalendarInteraction";

interface CalendarBlockProps {
  item: CalendarItem;
  /** Pixel geometry (numbers, not an object, so React.memo can compare by value). */
  top: number;
  height: number;
  left: string;
  width: string;
  /** Effective start/end for the label — the live draft range while dragging. */
  labelStartMin: number;
  labelEndMin: number;
  dragging?: boolean;
  relocating?: boolean;
  preview?: boolean;
  /** Preview of an Option-drag duplicate: the original stays, this block is the new booking. */
  duplicatePreview?: boolean;
  /** The whole block can be moved by dragging its body. */
  draggable?: boolean;
  /** The corresponding edge can be dragged without making the body movable. */
  resizeStart?: boolean;
  resizeEnd?: boolean;
  /** Week's narrow overlap columns show only the strongest identifier. */
  minimal?: boolean;
  onSelect: (item: CalendarItem) => void;
  /** Stable drag starter for movable committed blocks; receives the gesture kind. */
  onBlockDrag?: (event: ReactPointerEvent<HTMLElement>, item: CalendarItem, kind: DragKind) => void;
}

/**
 * Two stacked rows (head + meta) need ~46px with padding; anything shorter renders the
 * single-row layout so the meta line never gets half-clipped, and a quarter hour drops its
 * padding too so that one row still fits.
 */
export const blockSizeClass = (height: number) => `${height < 46 ? " is-compact" : ""}${height < 20 ? " is-tiny" : ""}`;

const titleFor = (item: CalendarItem) => {
  if (item.worklog) {
    return item.worklog.issueKey;
  }
  if (item.note) {
    return item.note.title?.trim() || item.note.text || "Local note";
  }
  if (item.recurring) {
    return item.recurring.title;
  }
  if (item.signal) {
    return item.signal.key || "Detected";
  }
  return "";
};

const detailFor = (item: CalendarItem) => {
  if (item.worklog) {
    return item.worklog.issueSummary;
  }
  if (item.note) {
    return item.note.title?.trim() ? item.note.text : undefined;
  }
  if (item.recurring) {
    return item.recurring.note;
  }
  if (item.signal) {
    return item.signal.title;
  }
  return undefined;
};

const previewFor = (item: CalendarItem, startMin: number, endMin: number): TicketPreviewContent => {
  const duration = formatClock(Math.round((endMin - startMin) * 60));
  const range = `${minuteToLabel(startMin)}–${minuteToLabel(endMin)}`;
  const { worklog, signal } = item;
  if (worklog) {
    const allocation = worklog.allocation;
    return {
      issueKey: worklog.issueKey,
      title: worklog.issueSummary,
      duration,
      meta: allocation
        ? `${range} · ${allocation.isApproximate ? "estimated" : "chosen"} part ${allocation.partIndex} of ${allocation.partCount} of one worklog`
        : `${range} · in Jira`,
      note: worklog.comment
    };
  }
  if (signal) {
    return {
      issueKey: signal.key || undefined,
      title: signal.title,
      duration: `~${duration}`,
      meta: `${range} · suggested, ${CONFIDENCE_LABEL[signal.confidence]}`,
      note: signal.sub,
      hint: "Click to review and log, or drag to another time"
    };
  }
  const isMeeting = item.colorRole === "meeting";
  return {
    title: titleFor(item),
    duration,
    meta: `${range} · ${isMeeting ? "meeting" : "note"}, kept on this device`,
    note: detailFor(item)
  };
};

/**
 * A single positioned block on the day grid. Worklogs and confirmed recurring events
 * are draggable (move) with top/bottom resize handles; ghosts can be dragged or clicked to
 * accept them; notes are click-to-edit.
 * Memoized: non-dragged blocks skip re-render while another block is being dragged.
 */
const CalendarBlockImpl = ({
  item,
  top,
  height,
  left,
  width,
  labelStartMin,
  labelEndMin,
  dragging,
  relocating,
  preview,
  duplicatePreview,
  draggable,
  resizeStart,
  resizeEnd,
  minimal,
  onSelect,
  onBlockDrag
}: CalendarBlockProps) => {
  const durationSeconds = Math.round((labelEndMin - labelStartMin) * 60);
  const compact = height < 46;
  const title = titleFor(item);
  const detail = detailFor(item);
  const canMove = Boolean(draggable && onBlockDrag);
  const canResizeStart = Boolean(resizeStart && onBlockDrag);
  const canResizeEnd = Boolean(resizeEnd && onBlockDrag);
  const canResize = canResizeStart || canResizeEnd;
  const allocation = item.worklog?.allocation;
  const signal = item.signal;
  const cardProps = useTicketPreview();

  return (
    <div
      role="button"
      tabIndex={preview ? -1 : 0}
      aria-hidden={preview || undefined}
      className={`cal-block cal-block--${item.colorRole} cal-block--${item.kind}${blockSizeClass(height)}${minimal ? " is-minimal" : ""}${canMove ? " is-draggable" : ""}${canResize ? " is-resizable" : ""}${dragging ? " is-dragging" : ""}${relocating ? " is-relocating" : ""}${preview ? " is-cross-day-preview" : ""}${duplicatePreview ? " is-duplicate-preview" : ""}${signal ? ` is-confidence-${signal.confidence}` : ""}`}
      style={{ top: `${top}px`, height: `${Math.max(height, 1)}px`, left, width }}
      data-worklog-id={item.worklog && !allocation && !preview ? item.worklog.id : undefined}
      // Empty on purpose: without it the track's own tooltip would show over the block.
      title=""
      {...(preview || dragging ? undefined : cardProps(previewFor(item, labelStartMin, labelEndMin)))}
      // Draggable blocks start a move on pointerdown; static blocks (notes) still
      // stop propagation so the pointerdown doesn't reach the track and start a create.
      onPointerDown={canMove ? (event) => onBlockDrag!(event, item, "move") : (event) => event.stopPropagation()}
      onClick={canMove ? undefined : () => onSelect(item)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(item);
        }
      }}
    >
      {canResizeStart && (
        <span
          className="cal-resize cal-resize--top"
          aria-hidden="true"
          onPointerDown={(event) => onBlockDrag!(event, item, "resize-start")}
        />
      )}
      <span className="cal-block-head">
        <span className="cal-block-title">{title}</span>
        {duplicatePreview && <span className="cal-block-allocation is-book">+ BOOK</span>}
        {allocation && !compact && (
          <span className={`cal-block-allocation${allocation.isApproximate ? " is-estimate" : ""}`}>
            {allocation.isApproximate ? "EST." : "ALLOC."} {allocation.partIndex}/{allocation.partCount}
          </span>
        )}
        {detail && !compact && <span className="cal-block-detail">{detail}</span>}
      </span>
      <span className="cal-block-meta">
        {!(signal && compact) && `${minuteToLabel(labelStartMin)}–${minuteToLabel(labelEndMin)} · `}
        {signal ? `~${formatClock(durationSeconds)} · ${signal.confidence}` : formatClock(durationSeconds)}
      </span>
      {canResizeEnd && (
        <span
          className="cal-resize cal-resize--bottom"
          aria-hidden="true"
          onPointerDown={(event) => onBlockDrag!(event, item, "resize-end")}
        />
      )}
    </div>
  );
};

export const CalendarBlock = memo(CalendarBlockImpl);
