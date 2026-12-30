import { Bookmark, FileText, Plus, Sparkles } from "lucide-react";
import { Button } from "./Button";
import { formatHours, formatWeekRangeShort, getIsoWeekNumber } from "../utils/date";
import { formatShortcut } from "../utils/platform";
import { CommandBar } from "./CommandBar";
import { Segmented } from "./Segmented";
import { TimeSplit } from "./TimeSplit";
import { Tooltip } from "./Tooltip";
import type { WeekViewMode } from "./useWeekViewMode";
import { WeekNavigator } from "./WeekNavigator";

export interface WeekHeaderProps {
  weekStart: Date;
  /** The week containing "now": drives whether Today is offered. */
  currentWeekStart: Date;
  remainingWeekHours: number;
  trackedWeekHours: number;
  /** Jira-synced (billable) hours this week; the rest of `trackedWeekHours` is local. */
  billableWeekHours: number;
  weeklyTargetHours: number;
  viewMode: WeekViewMode;
  onViewModeChange: (mode: WeekViewMode) => void;
  onPreviousWeek: () => void;
  onCurrentWeek: () => void;
  onNextWeek: () => void;
  onAddTime: () => void;
  onOpenCommandPalette: () => void;
  /** Present only while Recap is switched on in Labs. */
  onOpenRecap?: () => void;
  savedRecapCount?: number;
  onOpenSavedRecap?: () => void;
  /** Suggestions across the week; with none, the accept-all button is hidden. */
  suggestionCount?: number;
  /** Suggestions that need a ticket or a time first: reviewable even when nothing can be accepted at once. */
  blockedSuggestionCount?: number;
  onAcceptAll?: () => void;
}

const VIEW_MODES: { mode: WeekViewMode; label: string; title: string }[] = [
  { mode: "summary", label: "Summary", title: "Show compact day summaries" },
  { mode: "timeline", label: "Timeline", title: "Show days on a shared timeline" }
];

const EPS = 0.01;

/**
 * The week toolbar: one row with the period, the week's total against its
 * target, the layout toggle and the two actions. Sync lives in the sidebar and
 * Recap in the navigation, so neither repeats here.
 */
const RING_RADIUS = 15;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export const WeekHeader = ({
  weekStart,
  currentWeekStart,
  remainingWeekHours,
  trackedWeekHours,
  billableWeekHours,
  weeklyTargetHours,
  viewMode,
  onViewModeChange,
  onPreviousWeek,
  onCurrentWeek,
  onNextWeek,
  onAddTime,
  onOpenCommandPalette,
  onOpenRecap,
  savedRecapCount = 0,
  onOpenSavedRecap = () => undefined,
  suggestionCount = 0,
  blockedSuggestionCount = 0,
  onAcceptAll
}: WeekHeaderProps) => {
  const weekNumber = getIsoWeekNumber(weekStart);
  const isCurrentWeek = weekStart.getTime() === currentWeekStart.getTime();
  const pct = weeklyTargetHours > 0 ? Math.min((trackedWeekHours / weeklyTargetHours) * 100, 100) : 0;
  const hasRemaining = remainingWeekHours > EPS;

  return (
    <div className="week-header week-toolbar">
      <div className="week-headline">
        <WeekNavigator
          rangeLabel={formatWeekRangeShort(weekStart)}
          showToday={!isCurrentWeek}
          onPreviousWeek={onPreviousWeek}
          onCurrentWeek={onCurrentWeek}
          onNextWeek={onNextWeek}
        />
        <span className="week-number">Week {weekNumber}</span>
        <div className="week-summary">
          <svg className="week-ring" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
            <circle className="week-ring-track" cx="17" cy="17" r={RING_RADIUS} />
            <circle
              className="week-ring-fill"
              cx="17"
              cy="17"
              r={RING_RADIUS}
              data-pct={Math.round(pct)}
              strokeDasharray={`${(RING_LENGTH * pct) / 100} ${RING_LENGTH}`}
            />
          </svg>
          <div className="week-summary-text">
            <div
              className="week-meter"
              role="img"
              aria-label={`${formatHours(trackedWeekHours)} of ${formatHours(weeklyTargetHours)} logged, ${Math.round(pct)} percent of weekly target`}
            >
              <span className="week-figure">{formatHours(trackedWeekHours)}</span>
              <span className="week-figure-sub">of {formatHours(weeklyTargetHours)}</span>
            </div>
            <div className="week-summary-sub">
              {weeklyTargetHours > 0 && (
                <span className={`week-remaining${hasRemaining ? "" : " is-met"}`}>
                  {hasRemaining ? `${formatHours(remainingWeekHours)} left` : "Target met"}
                </span>
              )}
              {trackedWeekHours > EPS && (
                <TimeSplit
                  billableHours={billableWeekHours}
                  localHours={Math.max(trackedWeekHours - billableWeekHours, 0)}
                  className="week-split"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="week-actions">
        <Segmented
          label="Week view layout"
          className="week-view-switch"
          value={viewMode}
          onChange={onViewModeChange}
          options={VIEW_MODES.map(({ mode, label, title }) => ({ value: mode, label, title }))}
        />
        {onOpenRecap && (
          <Tooltip text="Recap this week">
            <Button variant="icon" className="calendar-recap-link" onClick={onOpenRecap} aria-label="Recap this week">
              <FileText size={14} />
            </Button>
          </Tooltip>
        )}
        {onOpenRecap && savedRecapCount > 0 && (
          <button
            type="button"
            className="calendar-recap-marker"
            onClick={onOpenSavedRecap}
            aria-label={`Open latest of ${savedRecapCount} saved recaps for this week`}
            title={`${savedRecapCount} saved ${savedRecapCount === 1 ? "recap" : "recaps"}`}
          >
            <Bookmark size={12} fill="currentColor" />
            {savedRecapCount}
          </button>
        )}
        {(suggestionCount > 0 || blockedSuggestionCount > 0) && onAcceptAll && (
          <Button size="sm" tone="accent" className="week-accept-all" onClick={onAcceptAll} title="Review every suggestion this week">
            <Sparkles size={13} strokeWidth={1.9} />
            {suggestionCount > 0 ? `Accept all ${suggestionCount}` : `Review ${blockedSuggestionCount}`}
          </Button>
        )}
        <CommandBar onOpen={onOpenCommandPalette} shortcutLabel={formatShortcut("K")} />
        <Button variant="primary" size="sm" className="add-time-button" onClick={() => onAddTime()}>
          <Plus size={13} strokeWidth={2.4} />
          Add time
        </Button>
      </div>
    </div>
  );
};
