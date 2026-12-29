import { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp, GripVertical, Plus } from "lucide-react";
import type { JiraTicket } from "../../shared/types";
import { formatHours } from "../utils/date";
import { buildDockColorMap, DOCK_PALETTE, formatRelativeTime, getDockStatus, isUnloggedDone } from "./activeWork";
import { getIssueTypeBadgeLabel } from "./IssueTypeBadge";
import { TicketKeyLink } from "./TicketKeyLink";

interface ActiveWorkDockProps {
  /** Ordered tickets — active/in-progress first, then recently closed. */
  tickets: JiraTicket[];
  /** Count shown in the header chip (active tickets). */
  activeCount: number;
  open: boolean;
  shownCount: number;
  draggingKey: string | null;
  now: Date;
  onToggleOpen: () => void;
  onLoadMore: () => void;
  /** Enables Week's drag gesture. */
  onGrabCard?: (ticket: JiraTicket, event: React.MouseEvent) => void;
  /** Enables view-specific click/keyboard activation, such as logging on Today. */
  onActivateCard?: (ticket: JiraTicket) => void;
  interaction?: "drag" | "select";
  /** Week switches this copy when cards can be placed at an exact timeline time. */
  dragTarget?: "day" | "timeline";
}

const STATUS_LABELS: Record<string, string> = {
  progress: "In progress",
  review: "In review",
  done: "Done",
  new: "To do"
};

const DockCard = ({
  ticket,
  color,
  isDragging,
  now,
  onGrabCard,
  onActivateCard,
  interaction,
  dragTarget
}: {
  ticket: JiraTicket;
  color: { seg: string; text: string };
  isDragging: boolean;
  now: Date;
  onGrabCard?: (ticket: JiraTicket, event: React.MouseEvent) => void;
  onActivateCard?: (ticket: JiraTicket) => void;
  interaction: "drag" | "select";
  dragTarget: "day" | "timeline";
}) => {
  const status = getDockStatus(ticket);
  const badge = getIssueTypeBadgeLabel(ticket.issueType);
  const statusLabel = STATUS_LABELS[status.tone] ?? status.label;
  const isDone = status.tone === "done";
  // Finished but never logged by me: the likeliest forgotten entry, so it stays
  // at full strength instead of the dimmed done style.
  const isUnlogged = isUnloggedDone(ticket);
  const createdRelative = formatRelativeTime(ticket.createdAt, now);
  const loggedHours = ticket.loggedSecondsTotal / 3600;
  const isInteractive = Boolean(onGrabCard || onActivateCard);
  const actionLabel =
    interaction === "select" ? `Log time for ${ticket.key} today` : `Drag ${ticket.key} onto the ${dragTarget} to log time`;

  return (
    <div
      className={`dock-card ${onActivateCard ? "is-activatable" : ""} ${isDragging ? "is-dragging" : ""} ${isDone && !isUnlogged ? "is-done" : ""}`}
      onMouseDown={onGrabCard ? (event) => onGrabCard(ticket, event) : undefined}
      onClick={onActivateCard ? () => onActivateCard(ticket) : undefined}
      onKeyDown={
        onActivateCard
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onActivateCard(ticket);
              }
            }
          : undefined
      }
      role={isInteractive ? "button" : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      aria-label={isInteractive ? actionLabel : undefined}
      title={`${ticket.key} — ${ticket.summary}\n${statusLabel} · ${ticket.epic?.summary ?? ticket.projectName}`}
    >
      {/* The stub's tear-off edge: a grip, a perforation and two notches. */}
      <span className="dock-card-grip" aria-hidden="true">
        {interaction === "drag" && <GripVertical size={13} strokeWidth={1.8} />}
      </span>

      <div className="dock-card-body">
        <div className="dock-card-top">
          <span className="dock-card-dot" style={{ background: color.seg }} />
          <TicketKeyLink
            issueKey={ticket.key}
            url={ticket.url}
            className="dock-card-ticket-links"
            keyClassName="dock-card-key"
            style={{ color: color.text }}
          />
          {badge && <span className={`dock-card-badge is-${badge.toLowerCase()}`}>{badge}</span>}
          <span className="dock-card-spacer" />
          {/* One trailing fact only: a warning, the hours, or the status. */}
          {isUnlogged ? (
            <span className="dock-card-unlogged" title="Done, and you have no time logged on it">
              No time logged
            </span>
          ) : loggedHours > 0.01 ? (
            <span className="dock-card-logged" title={`${formatHours(loggedHours)} logged · ${statusLabel}`}>
              {formatHours(loggedHours)}
            </span>
          ) : (
            <span
              className={`dock-card-status is-${status.tone}`}
              title={createdRelative ? `Created ${createdRelative}` : undefined}
            >
              {statusLabel}
            </span>
          )}
        </div>

        <div className="dock-card-title">{ticket.summary}</div>
      </div>
    </div>
  );
};

export const ActiveWorkDock = ({
  tickets,
  activeCount,
  open,
  shownCount,
  draggingKey,
  now,
  onToggleOpen,
  onLoadMore,
  onGrabCard,
  onActivateCard,
  interaction = "drag",
  dragTarget = "day"
}: ActiveWorkDockProps) => {
  const railRef = useRef<HTMLDivElement | null>(null);

  // Translate vertical wheel scrolling into horizontal movement of the rail.
  // Registered natively (non-passive) so preventDefault actually stops the
  // page from scrolling; horizontal/trackpad gestures pass through untouched.
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0 || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
        return;
      }
      const maxScroll = rail.scrollWidth - rail.clientWidth;
      if (maxScroll <= 0) {
        return;
      }
      const atStart = rail.scrollLeft <= 0;
      const atEnd = rail.scrollLeft >= maxScroll - 1;
      if ((event.deltaY < 0 && atStart) || (event.deltaY > 0 && atEnd)) {
        return;
      }
      event.preventDefault();
      rail.scrollLeft += event.deltaY;
    };
    rail.addEventListener("wheel", onWheel, { passive: false });
    return () => rail.removeEventListener("wheel", onWheel);
  }, [open, tickets.length]);

  if (tickets.length === 0) {
    return null;
  }

  const colorMap = buildDockColorMap(tickets);
  const shown = Math.min(shownCount, tickets.length);
  const visible = tickets.slice(0, shown);
  const remaining = tickets.length - shown;
  const interactionHint =
    interaction === "select" ? "Select a ticket to log time today" : `Drag a ticket onto the ${dragTarget}`;

  if (!open) {
    return (
      <button type="button" className="dock-collapsed" onClick={onToggleOpen} aria-expanded={false}>
        <span className="dock-collapsed-title">Active work</span>
        <span className="dock-count">{activeCount}</span>
        <span className="dock-collapsed-hint">{interactionHint}</span>
        <span className="dock-card-spacer" />
        <ChevronUp size={15} strokeWidth={2} className="dock-collapsed-icon" />
      </button>
    );
  }

  return (
    <section className="active-dock" aria-label="Active work">
      <div className="dock-head">
        <div className="dock-head-line">
          <h2 className="dock-head-title">Active work</h2>
          <span className="dock-count">{activeCount}</span>
        </div>
        <p className="dock-head-hint">{interactionHint}</p>
      </div>

      <div className="dock-rail" ref={railRef}>
        {visible.map((ticket) => (
          <DockCard
            key={ticket.key}
            ticket={ticket}
            color={colorMap.get(ticket.key) ?? DOCK_PALETTE[0]}
            isDragging={draggingKey === ticket.key}
            now={now}
            onGrabCard={onGrabCard}
            onActivateCard={onActivateCard}
            interaction={interaction}
            dragTarget={dragTarget}
          />
        ))}
        {remaining > 0 && (
          <button type="button" className="dock-load-more" onClick={onLoadMore}>
            <Plus size={18} strokeWidth={1.9} />
            <span className="dock-load-more-label">Load more</span>
            <span className="dock-load-more-count">+{remaining} more</span>
          </button>
        )}
      </div>

      <button type="button" className="dock-hide" onClick={onToggleOpen} title="Hide panel" aria-label="Hide active work panel">
        <ChevronDown size={15} strokeWidth={2} />
      </button>
    </section>
  );
};
