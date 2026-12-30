import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { minuteToLabel, type CalendarItem } from "../domain/dayCalendar";
import { formatClock } from "../utils/date";
import { Button } from "./Button";
import { CONFIDENCE_LABEL } from "./ghostPrefill";
import { Modal } from "./Modal";

export interface SuggestionDay {
  dateKey: string;
  label: string;
  items: CalendarItem[];
}

export interface SuggestionEntry {
  dateKey: string;
  item: CalendarItem;
}

interface AcceptSuggestionsSheetProps {
  days: SuggestionDay[];
  isLogging: boolean;
  onCancel: () => void;
  onConfirm: (entries: SuggestionEntry[]) => void;
}

const entryId = ({ dateKey, item }: SuggestionEntry) => `${dateKey}:${item.id}`;
/** Why a suggestion can't be written unseen: Jira needs a ticket, and the entry needs free time. */
const blockedReason = (item: CalendarItem) =>
  !item.signal?.key ? "No ticket" : item.hasNoFreeSlot ? "No free time" : undefined;
const secondsOf = (item: CalendarItem) => Math.round((item.endMin - item.startMin) * 60);

/** One review screen for a batch of suggestions: exactly the checked rows are written to Jira. */
export const AcceptSuggestionsSheet = ({ days, isLogging, onCancel, onConfirm }: AcceptSuggestionsSheetProps) => {
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const selected = days
    .flatMap(({ dateKey, items }) => items.map((item) => ({ dateKey, item })))
    .filter((entry) => !blockedReason(entry.item) && !excluded.has(entryId(entry)));
  const totalSeconds = selected.reduce((sum, { item }) => sum + secondsOf(item), 0);
  const canConfirm = !isLogging && selected.length > 0;

  const toggle = (id: string) =>
    setExcluded((current) => {
      const next = new Set(current);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });
  const close = () => {
    if (!isLogging) {
      onCancel();
    }
  };

  return (
    <Modal
      label="Accept suggestions"
      panelClassName="quicklog-sheet accept-sheet"
      onClose={close}
      onSubmitShortcut={() => {
        if (canConfirm) {
          onConfirm(selected);
        }
      }}
    >
      <div className="quicklog-head">
        <div className="quicklog-title-row">
          <span className="quicklog-title">Accept suggestions</span>
          <span className="quicklog-day">{days.length === 1 ? days[0].label : `${days.length} days`}</span>
        </div>
        <Button variant="icon" onClick={close} disabled={isLogging} aria-label="Close">
          <X size={14} strokeWidth={2.2} />
        </Button>
      </div>

      <div className="accept-list">
        {days.map(({ dateKey, label, items }) => (
          <section key={dateKey} aria-label={label}>
            {days.length > 1 && <div className="quicklog-label accept-day">{label}</div>}
            {items.map((item) => {
              const signal = item.signal!;
              const id = entryId({ dateKey, item });
              const blocked = blockedReason(item);
              return (
                <label className={`accept-row${blocked ? " is-blocked" : ""}`} key={id}>
                  <input
                    type="checkbox"
                    checked={!blocked && !excluded.has(id)}
                    disabled={Boolean(blocked) || isLogging}
                    onChange={() => toggle(id)}
                  />
                  <span className="accept-main">
                    <span className="quicklog-ticket-key">{[signal.key, blocked && `${blocked}: accept it separately`].filter(Boolean).join(" · ")}</span>
                    <span className="accept-description">{signal.naiveDescription}</span>
                  </span>
                  <span className="accept-meta">
                    <strong>{formatClock(secondsOf(item))}</strong>
                    <span>
                      {minuteToLabel(item.startMin)}–{minuteToLabel(item.endMin)}
                    </span>
                    <span>{CONFIDENCE_LABEL[signal.confidence]}</span>
                  </span>
                </label>
              );
            })}
          </section>
        ))}
      </div>

      <div className="quicklog-foot">
        <span className="quicklog-hint">⌘⏎ to log · Esc to cancel</span>
        <div className="quicklog-actions">
          <Button variant="ghost" onClick={close} disabled={isLogging}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => onConfirm(selected)} disabled={!canConfirm}>
            {isLogging ? <Loader2 className="spin" size={14} /> : null}
            Log {selected.length} {selected.length === 1 ? "entry" : "entries"} · {formatClock(totalSeconds)}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
