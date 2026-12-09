import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { formatDuration, formatWeekRangeCompact, fromLocalDateKey, getIsoWeekNumber } from "../utils/date";
import { WeekNavigator } from "./WeekNavigator";
import { EmptyState } from "./EmptyState";
import { Button } from "./Button";

/** Minutes → "1h 50m" / "45m", reusing the app's duration formatter. */
export const formatMinutes = (minutes: number) => formatDuration(minutes / 60);

/** Eyebrow shared by every week-based Reports tab: "REPORTS · WEEK 25 · JUN 15–21". */
export const reportWeekEyebrow = (weekKey: string, section = "REPORTS") => {
  const weekStart = fromLocalDateKey(weekKey);
  return `${section} · WEEK ${getIsoWeekNumber(weekStart)} · ${formatWeekRangeCompact(weekStart)}`;
};

/**
 * Controls shared by every week-based tab: the recap action (absent when Recap
 * is off in Labs), any tab-specific control, then the week navigator.
 */
export const ReportWeekControls = ({
  onOpenRecap,
  onPreviousWeek,
  onCurrentWeek,
  onNextWeek,
  children
}: {
  onOpenRecap?: () => void;
  onPreviousWeek: () => void;
  onCurrentWeek: () => void;
  onNextWeek: () => void;
  children?: ReactNode;
}) => (
  <>
    {onOpenRecap ? (
      <Button type="button" variant="secondary" tone="accent" onClick={onOpenRecap}>
        <Sparkles size={14} />
        Write the recap
      </Button>
    ) : null}
    {children}
    <WeekNavigator onPreviousWeek={onPreviousWeek} onCurrentWeek={onCurrentWeek} onNextWeek={onNextWeek} />
  </>
);

/** A titled chart group on the page background (no card frame). */
export const ReportPanel = ({
  title,
  aux,
  legend,
  className,
  children
}: {
  title?: string;
  aux?: ReactNode;
  legend?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <div className={`report-panel${className ? ` ${className}` : ""}`}>
    {title || aux || legend ? (
      <div className="report-panel-head">
        {title ? <span className="report-panel-title">{title}</span> : null}
        {legend ? <div className="report-legend">{legend}</div> : aux ? <span className="report-panel-aux">{aux}</span> : null}
      </div>
    ) : null}
    {children}
  </div>
);

/** An insight line: tinted icon chip + one sentence, no box. */
export const ReportInsight = ({
  accent,
  icon,
  children
}: {
  /** Accent colour token driving border, tint and chip. */
  accent: string;
  icon: ReactNode;
  children: ReactNode;
}) => (
  <div className="report-insight">
    <div className="report-insight-chip" style={{ background: `color-mix(in srgb, ${accent} 15%, transparent)`, color: accent }}>
      {icon}
    </div>
    <div className="report-insight-text">{children}</div>
  </div>
);

/** A small square-swatch legend entry. */
export const LegendChip = ({
  color,
  outline,
  hatched,
  children
}: {
  color?: string;
  outline?: boolean;
  hatched?: boolean;
  children: ReactNode;
}) => (
  <span className="report-legend-item">
    <span
      className={`report-legend-swatch${outline ? " is-outline" : ""}${hatched ? " is-hatched" : ""}`}
      style={color ? { background: color } : undefined}
    />
    {children}
  </span>
);

/** Shared empty state for a page/panel that has no data for the range yet. */
export const ReportEmpty = ({ children }: { children: ReactNode }) => (
  <EmptyState compact title={children} />
);
