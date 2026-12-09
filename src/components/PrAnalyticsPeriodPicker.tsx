import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import type { AnalyticsPeriod, AnalyticsRange } from "../domain/prAnalytics";
import { analyticsRangeLabel, customAnalyticsRange } from "../domain/prAnalyticsPeriods";
import { addDays, toLocalDateKey } from "../utils/date";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";
import { Button } from "./Button";

interface Props {
  period: AnalyticsPeriod | "custom";
  range: AnalyticsRange;
  today: Date;
  onPeriod: (period: AnalyticsPeriod | "custom") => void;
  onApply: (from: string, to: string) => void;
}
export function PrAnalyticsPeriodPicker({ period, range, today, onPeriod, onApply }: Props) {
  const [open, setOpen] = useState(period === "custom");
  const [from, setFrom] = useState(toLocalDateKey(range.start));
  const [to, setTo] = useState(toLocalDateKey(addDays(range.end, -1)));
  const validation = customAnalyticsRange(from, to, today);
  useEffect(() => {
    setFrom(toLocalDateKey(range.start));
    setTo(toLocalDateKey(addDays(range.end, -1)));
  }, [+range.start, +range.end]);
  // Picking "Custom dates…" opens the date form straight away.
  useEffect(() => {
    setOpen(period === "custom");
  }, [period]);
  const openChange = (next: boolean) => {
    if (next) {
      setFrom(toLocalDateKey(range.start));
      setTo(toLocalDateKey(addDays(range.end, -1)));
    }
    setOpen(next);
  };
  return (
    <div className="pa-period-picker">
      <label>
        Period
        <select value={period} onChange={(e) => onPeriod(e.target.value as Props["period"])}>
          <option value="4w">Last 4 weeks</option>
          <option value="12w">Last 12 weeks</option>
          <option value="6m">Last 6 months</option>
          <option value="12m">Last 12 months</option>
          <option value="custom">Custom dates…</option>
        </select>
      </label>
      {period === "custom" && (
        <Popover open={open} onOpenChange={openChange}>
          <PopoverTrigger>
            <button type="button" className="pa-date-trigger">
              <CalendarDays size={14} />
              {analyticsRangeLabel(range)}
            </button>
          </PopoverTrigger>
          <PopoverContent className="pa-date-popover" label="Custom dates">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!validation.range) return;
                onApply(from, to);
                setOpen(false);
              }}
            >
              <label>
                From
                <input
                  type="date"
                  required
                  value={from}
                  max={toLocalDateKey(today)}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                To
                <input
                  type="date"
                  required
                  value={to}
                  min={from}
                  max={toLocalDateKey(today)}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
              <p className="pa-date-hint">Both dates included · local time · up to 366 days</p>
              {validation.error && (
                <p className="pa-date-error" role="alert">
                  {validation.error}
                </p>
              )}
              <div className="pa-date-actions">
                <Button variant="secondary" size="sm" type="button" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button variant="secondary" size="sm" type="submit" disabled={!validation.range}>
                  Apply dates
                </Button>
              </div>
            </form>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
