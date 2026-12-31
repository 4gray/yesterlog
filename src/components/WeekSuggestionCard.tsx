import { Check, Sparkles } from "lucide-react";
import { minuteToLabel, type CalendarItem } from "../domain/dayCalendar";
import type { ReconstructSignal } from "../domain/reconstruct";
import { formatClock } from "../utils/date";
import { Button } from "./Button";
import { CONFIDENCE_LABEL } from "./ghostPrefill";
import { useTicketPreview } from "./TicketPreview";

/** Detected-but-unlogged activity in a Summary day column; accepting opens Add Time prefilled. */
export const WeekSuggestionCard = ({
  item,
  onAccept
}: {
  item: CalendarItem;
  onAccept: (signal: ReconstructSignal) => void;
}) => {
  const signal = item.signal!;
  const name = signal.key || signal.title;
  const cardProps = useTicketPreview();
  const duration = `~${formatClock(signal.durationMinutes * 60)}`;
  return (
    <div
      className={`rec-pending week-suggestion is-confidence-${signal.confidence}`}
      {...cardProps({
        issueKey: signal.key || undefined,
        title: signal.title,
        duration,
        meta: `${minuteToLabel(item.startMin)}–${minuteToLabel(item.endMin)} · suggested, ${CONFIDENCE_LABEL[signal.confidence]}`,
        note: signal.sub
      })}
    >
      <div className="rec-pending-head">
        <Sparkles className="rec-pending-icon" size={12} strokeWidth={1.9} />
        <span className="rec-pending-title">{name}</span>
      </div>
      {signal.key && <div className="day-log-summary">{signal.title}</div>}
      <div className="rec-pending-bar">
        <span className="rec-pending-meta">
          {minuteToLabel(item.startMin)} · {duration}
          <span className="rec-pending-confidence">{CONFIDENCE_LABEL[signal.confidence]}</span>
        </span>
        <span className="rec-pending-actions">
          <Button
            variant="icon"
            className="rec-icon-btn"
            onClick={() => onAccept(signal)}
            title="Review and log"
            aria-label={`Review and log suggestion ${name}`}
          >
            <Check size={14} strokeWidth={2.4} />
          </Button>
        </span>
      </div>
    </div>
  );
};
