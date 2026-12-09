import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { formatDuration, formatWeekRangeCompact, fromLocalDateKey, getIsoWeekNumber } from "../utils/date";
import { WeekNavigator } from "./WeekNavigator";

/** Minutes → "1h 50m" / "45m", reusing the app's duration formatter. */
export const formatMinutes = (minutes: number) => formatDuration(minutes / 60);

/** Eyebrow shared by every week-based Reports tab: "REPORTS · WEEK 25 · JUN 15–21". */
export const reportWeekEyebrow = (weekKey: string) => {
  const weekStart = fromLocalDateKey(weekKey);
  return `REPORTS · WEEK ${getIsoWeekNumber(weekStart)} · ${formatWeekRangeCompact(weekStart)}`;
};

/**
 * The one header every Reports tab uses, so switching tabs never changes the
 * page's shape: eyebrow (where you are), one figure line of the same size on
 * every tab, an optional details row, and controls on the right. The active
 * tab already names the page, so the eyebrow does not repeat it.
 */
export const ReportPageHeader = ({
  eyebrow,
  figure,
  unit,
  accent,
  caption,
  details,
  controls
}: {
  eyebrow: ReactNode;
  figure: ReactNode;
  unit?: ReactNode;
  /** Colour token for the figure, e.g. "var(--purple)". Defaults to bright. */
  accent?: string;
  caption?: ReactNode;
  /** Optional second row under the figure (Summary's billable split and categories). */
  details?: ReactNode;
  controls?: ReactNode;
}) => (
  <div className="reports-header report-page-header">
    <div className="report-page-heading">
      <div className="eyebrow">{eyebrow}</div>
      <div className="report-page-figure-row">
        <span className="report-page-figure" style={accent ? { color: accent } : undefined}>
          {figure}
          {unit ? <span className="unit"> {unit}</span> : null}
        </span>
        {caption ? <span className="report-page-caption">{caption}</span> : null}
      </div>
      {details ? <div className="report-page-details">{details}</div> : null}
    </div>
    {controls ? <div className="reports-actions">{controls}</div> : null}
  </div>
);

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
      <button type="button" className="report-recap-link" onClick={onOpenRecap}>
        <Sparkles size={14} />
        Write the recap
      </button>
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
  <div className="report-empty">{children}</div>
);
