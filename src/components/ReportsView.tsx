import { PrAnalyticsView } from "./PrAnalyticsView";
import type {
  AppSettings,
  BitbucketReviewSyncResult,
  JiraIssueTypeInfo,
  WeekState
} from "../../shared/types";
import { REPORT_TABS, type ReportTab } from "./Sidebar";
import { ReportsComposition } from "./ReportsComposition";
import { ReportsFocus } from "./ReportsFocus";
import { ReportsReviews } from "./ReportsReviews";
import { ReportsSummary } from "./ReportsSummary";
import { ReportsTrends } from "./ReportsTrends";

interface ReportsViewProps {
  settings?: AppSettings;
  currentDate?: Date;
  isDemo?: boolean;
  reportTab: ReportTab;
  weekState: WeekState;
  /** Trailing window of weeks (ascending, ending at weekState) for insights. */
  weekStates?: WeekState[];
  reviewResult?: BitbucketReviewSyncResult;
  isBitbucketReady?: boolean;
  /** Report tabs switched off in Labs (Code review tabs also need Bitbucket). */
  hiddenReportTabs?: ReadonlySet<ReportTab>;
  issueUrlsByKey?: Record<string, string>;
  issueTypesByKey?: Record<string, JiraIssueTypeInfo>;
  onReportTabChange?: (tab: ReportTab) => void;
  onPreviousWeek: () => void;
  onCurrentWeek: () => void;
  onNextWeek: () => void;
  onOpenRecap?: () => void;
}

/**
 * Reports is a parent section: Summary is the landing page, and Composition /
 * Focus / Trends are insight sub-pages selected from the in-view tab strip.
 * Every page shares the same scroll container so switching tabs keeps the layout.
 */
export const ReportsView = ({
  settings, currentDate, isDemo,
  reportTab,
  weekState,
  weekStates,
  reviewResult,
  isBitbucketReady = false,
  hiddenReportTabs,
  issueUrlsByKey = {},
  issueTypesByKey = {},
  onReportTabChange = () => undefined,
  onPreviousWeek,
  onCurrentWeek,
  onNextWeek,
  onOpenRecap
}: ReportsViewProps) => {
  const nav = { onPreviousWeek, onCurrentWeek, onNextWeek };
  const isTabHidden = (tab: ReportTab) =>
    hiddenReportTabs ? hiddenReportTabs.has(tab) : (tab === "reviews" || tab === "pr-analytics") && !isBitbucketReady;
  const showReviewReports = !isTabHidden("reviews");

  return (
    <div className="view view-scroll">
      <div className="report-tabs" role="tablist" aria-label="Reports pages">
        {REPORT_TABS.filter((tab) => !isTabHidden(tab.id)).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={reportTab === tab.id}
            className={`report-tab${reportTab === tab.id ? " active" : ""}`}
            onClick={() => onReportTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {reportTab === "pr-analytics" && !isTabHidden("pr-analytics") && settings ? (
        <PrAnalyticsView settings={settings} currentDate={currentDate ?? new Date()} isDemo={isDemo} />
      ) : reportTab === "composition" ? (
        <ReportsComposition weekState={weekState} onOpenRecap={onOpenRecap} {...nav} />
      ) : reportTab === "focus" ? (
        <ReportsFocus weekState={weekState} weekStates={weekStates} onOpenRecap={onOpenRecap} {...nav} />
      ) : reportTab === "trends" ? (
        <ReportsTrends weekState={weekState} weekStates={weekStates} onOpenRecap={onOpenRecap} {...nav} />
      ) : reportTab === "reviews" && showReviewReports ? (
        <ReportsReviews
          weekState={weekState}
          result={reviewResult}
          issueUrlsByKey={issueUrlsByKey}
          issueTypesByKey={issueTypesByKey}
          onOpenRecap={onOpenRecap}
          {...nav}
        />
      ) : (
        <ReportsSummary
          weekState={weekState}
          weekStates={weekStates}
          reviewResult={reviewResult}
          showReviewAnalytics={showReviewReports}
          onOpenReviewReport={() => onReportTabChange("reviews")}
          onOpenRecap={onOpenRecap}
          {...nav}
        />
      )}
    </div>
  );
};
