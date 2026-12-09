import type { BitbucketReviewSyncResult, WeekState } from "../../shared/types";
import { REPORT_TABS, type ReportTab } from "./Sidebar";
import { ReportsComposition } from "./ReportsComposition";
import { ReportsFocus } from "./ReportsFocus";
import { ReportsSummary } from "./ReportsSummary";
import { ReportsTrends } from "./ReportsTrends";
import { ViewTabs } from "./ViewTabs";

interface ReportsViewProps {
  reportTab: ReportTab;
  weekState: WeekState;
  /** Trailing window of weeks (ascending, ending at weekState) for insights. */
  weekStates?: WeekState[];
  reviewResult?: BitbucketReviewSyncResult;
  /** Show the Code review teaser on Summary (Labs flag on and Bitbucket connected). */
  showReviewTeaser?: boolean;
  /** Report tabs switched off in Labs. */
  hiddenReportTabs?: ReadonlySet<ReportTab>;
  onReportTabChange?: (tab: ReportTab) => void;
  onPreviousWeek: () => void;
  onCurrentWeek: () => void;
  onNextWeek: () => void;
  onOpenRecap?: () => void;
  /** Opens Review › Effort from the Summary teaser. */
  onOpenReviewReport?: () => void;
}

/**
 * Reports is a parent section for time reports: Summary is the landing page,
 * and Composition / Focus / Trends are insight sub-pages selected from the
 * in-view tab strip. Bitbucket pages (review effort, PR analytics) live under
 * Review. Every page shares the same scroll container so switching tabs keeps
 * the layout.
 */
export const ReportsView = ({
  reportTab,
  weekState,
  weekStates,
  reviewResult,
  showReviewTeaser = false,
  hiddenReportTabs,
  onReportTabChange = () => undefined,
  onPreviousWeek,
  onCurrentWeek,
  onNextWeek,
  onOpenRecap,
  onOpenReviewReport = () => undefined
}: ReportsViewProps) => {
  const nav = { onPreviousWeek, onCurrentWeek, onNextWeek };
  const isTabHidden = (tab: ReportTab) => Boolean(hiddenReportTabs?.has(tab));

  return (
    <div className="view view-scroll">
      <ViewTabs
        label="Reports pages"
        tabs={REPORT_TABS.filter((tab) => !isTabHidden(tab.id))}
        value={reportTab}
        onChange={onReportTabChange}
      />
      {reportTab === "composition" ? (
        <ReportsComposition weekState={weekState} onOpenRecap={onOpenRecap} {...nav} />
      ) : reportTab === "focus" ? (
        <ReportsFocus weekState={weekState} weekStates={weekStates} onOpenRecap={onOpenRecap} {...nav} />
      ) : reportTab === "trends" ? (
        <ReportsTrends weekState={weekState} weekStates={weekStates} onOpenRecap={onOpenRecap} {...nav} />
      ) : (
        <ReportsSummary
          weekState={weekState}
          weekStates={weekStates}
          reviewResult={reviewResult}
          showReviewAnalytics={showReviewTeaser}
          onOpenReviewReport={onOpenReviewReport}
          onOpenRecap={onOpenRecap}
          {...nav}
        />
      )}
    </div>
  );
};
