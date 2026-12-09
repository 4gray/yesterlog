import { useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import type { CopyTarget, CopyTargetBlockedReason } from "../domain/worklogCopy";
import { formatHours } from "../utils/date";
import type { OverlayPoint } from "./overlay";
import { Popover, PopoverAnchor, PopoverContent } from "./Popover";
import { Button } from "./Button";

/** The copy icon button of a log row, or a pointer position (context menu, centered request). */
export type CopyPopoverAnchor = HTMLElement | OverlayPoint;

interface CopyToDayPopoverProps {
  issueKey: string;
  hours: number;
  targets: CopyTarget[];
  anchor: CopyPopoverAnchor;
  accentColor: string;
  onPick: (target: CopyTarget) => void;
  /** Enables "several days": chips become toggles and a footer books them all at once. */
  onPickMany?: (targets: CopyTarget[]) => void;
  onClose: () => void;
}

const CHIP_WIDTH = 62;
const CHIP_GAP = 6;
const PADDING = 28;

/** "12.3h" → "12.3" so a chip can say 12.3/8h without repeating the unit. */
const bareHours = (hours: number) => formatHours(hours).replace(/h$/, "");
const BLOCKED_LABEL: Record<CopyTargetBlockedReason, string> = {
  source: "source",
  future: "future",
  vacation: "vacation",
  "non-working": "off"
};

/**
 * Day-chip picker for "book this worklog on another day". One chip per weekday of the visible
 * week in calendar order, so a chip's position matches the column it stands for. Eligible days
 * show their logged/target hours and how much of the same issue is already there; blocked days
 * stay visible but say why. A `Popover` hanging from the row's copy button (or the pointer),
 * so it escapes the scrollable log list and closes on Escape, outside click or scroll.
 */
export const CopyToDayPopover = ({
  issueKey,
  hours,
  targets,
  anchor,
  accentColor,
  onPick,
  onPickMany,
  onClose
}: CopyToDayPopoverProps) => {
  const [multi, setMulti] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const canMulti = Boolean(onPickMany) && targets.filter((target) => target.enabled).length > 1;

  const toggleSelected = (dateKey: string) =>
    setSelected((current) =>
      current.includes(dateKey) ? current.filter((key) => key !== dateKey) : [...current, dateKey]
    );

  const chooseChip = (target: CopyTarget, event: ReactMouseEvent<HTMLButtonElement>) => {
    const modifier = event.metaKey || event.ctrlKey || event.shiftKey;
    if (canMulti && (multi || modifier)) {
      setMulti(true);
      toggleSelected(target.dateKey);
      return;
    }
    onPick(target);
  };

  const confirmMany = () => {
    const chosen = targets.filter((target) => target.enabled && selected.includes(target.dateKey));
    if (chosen.length === 1) {
      onPick(chosen[0]);
    } else if (chosen.length > 1) {
      onPickMany?.(chosen);
    }
  };
  const width = Math.min(targets.length * CHIP_WIDTH + (targets.length - 1) * CHIP_GAP + PADDING, window.innerWidth - 20);

  const moveFocus = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    const chips = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
    if (chips.length === 0) {
      return;
    }
    const index = chips.findIndex((chip) => chip === document.activeElement);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = chips[(index + step + chips.length) % chips.length];
    event.preventDefault();
    next?.focus();
  };

  const selectedCount = targets.filter((target) => target.enabled && selected.includes(target.dateKey)).length;

  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      dismissOnScroll
    >
      {anchor instanceof HTMLElement ? <PopoverAnchor element={anchor} /> : <PopoverAnchor point={anchor} />}
      <PopoverContent
        className="copy-pop"
        style={{ width }}
        label={`Book ${issueKey} on another day`}
        // A row's copy button sits at the right edge; the panel hangs leftwards from it.
        align={anchor instanceof HTMLElement ? "end" : "start"}
        sideOffset={8}
        onKeyDown={moveFocus}
      >
        <div className="copy-pop-head">
          <span className="copy-pop-title">Book on another day</span>
          <span className="copy-pop-meta">
            <span style={{ color: accentColor }}>{issueKey}</span> · {formatHours(hours)}
          </span>
        </div>
        {canMulti && (
          <button
            type="button"
            className={`copy-pop-multi-toggle${multi ? " is-on" : ""}`}
            aria-pressed={multi}
            onClick={() => {
              setMulti((current) => !current);
              setSelected([]);
            }}
            title="Pick several days, then book them all at once (⌘-click a day also works)"
          >
            {multi ? "Pick one day" : "Several days"}
          </button>
        )}
        <div className="copy-pop-days" style={{ gridTemplateColumns: `repeat(${targets.length}, minmax(0, 1fr))` }}>
          {targets.map((target) => {
            const weekday = target.weekdayName.slice(0, 3);
            const reason = target.blockedReason ? BLOCKED_LABEL[target.blockedReason] : undefined;
            const title = target.enabled
              ? `${target.weekdayName} · ${target.dateLabel} · ${formatHours(target.trackedHours)} of ${formatHours(target.targetHours)} logged${
                  target.sameIssueHours > 0 ? ` · ${issueKey} already has ${formatHours(target.sameIssueHours)} here` : ""
                }`
              : `${target.weekdayName} · ${target.dateLabel} · ${
                  target.blockedReason === "source" ? "this is the day you are booking from" : `${reason} day`
                }`;
            const isSelected = multi && selected.includes(target.dateKey);
            return (
              <button
                key={target.dateKey}
                type="button"
                className={`copy-pop-day${target.isToday ? " is-today" : ""}${target.sameIssueHours > 0 ? " has-same-issue" : ""}${isSelected ? " is-selected" : ""}`}
                disabled={!target.enabled}
                title={title}
                aria-label={multi ? `Select ${target.weekdayName} ${target.dateLabel}` : `Book on ${target.weekdayName} ${target.dateLabel}`}
                aria-pressed={multi ? isSelected : undefined}
                onClick={(event) => chooseChip(target, event)}
              >
                <span className="copy-pop-day-name">{weekday}</span>
                <span className="copy-pop-day-total">
                  {reason ?? `${bareHours(target.trackedHours)}/${bareHours(target.targetHours)}h`}
                </span>
                {target.enabled && target.sameIssueHours > 0 && (
                  <span className="copy-pop-day-same">+{formatHours(target.sameIssueHours)}</span>
                )}
              </button>
            );
          })}
        </div>
        {multi && (
          <div className="copy-pop-foot">
            <span className="copy-pop-foot-hint">
              {selectedCount === 0 ? "Pick the days to book" : `${selectedCount} selected`}
            </span>
            <Button variant="primary" size="sm" disabled={selectedCount === 0} onClick={confirmMany}>
              Book on {selectedCount} {selectedCount === 1 ? "day" : "days"}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};
