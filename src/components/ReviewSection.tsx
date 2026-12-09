import type { ComponentProps } from "react";
import type { WeekState } from "../../shared/types";
import { PrAnalyticsView } from "./PrAnalyticsView";
import { ReportsReviews } from "./ReportsReviews";
import { ReviewView } from "./ReviewView";
import { REVIEW_TABS, type ReviewTab } from "./Sidebar";
import { ViewTabs } from "./ViewTabs";

type ReviewViewProps = ComponentProps<typeof ReviewView>;

interface ReviewSectionProps extends ReviewViewProps {
  reviewTab: ReviewTab;
  onReviewTabChange: (tab: ReviewTab) => void;
  weekState: WeekState;
  currentDate: Date;
  isDemo?: boolean;
  /** Absent when Recap is switched off in Labs. */
  onOpenRecap?: () => void;
}

/**
 * Review is the home of everything built on Bitbucket activity: Sessions logs
 * review time to Jira, Effort is the read-only weekly review report, and PR
 * analytics looks at pull-request flow over longer periods.
 */
export const ReviewSection = ({
  reviewTab,
  onReviewTabChange,
  weekState,
  currentDate,
  isDemo,
  onOpenRecap,
  ...sessionsProps
}: ReviewSectionProps) => (
  <div className="view view-scroll">
    <ViewTabs label="Review pages" tabs={REVIEW_TABS} value={reviewTab} onChange={onReviewTabChange} />
    {reviewTab === "effort" ? (
      <ReportsReviews
        weekState={weekState}
        result={sessionsProps.result}
        issueUrlsByKey={sessionsProps.issueUrlsByKey}
        issueTypesByKey={sessionsProps.issueTypesByKey}
        onOpenRecap={onOpenRecap}
        onPreviousWeek={sessionsProps.onPreviousWeek}
        onCurrentWeek={sessionsProps.onCurrentWeek}
        onNextWeek={sessionsProps.onNextWeek}
      />
    ) : reviewTab === "pr-analytics" ? (
      <PrAnalyticsView settings={sessionsProps.settings} currentDate={currentDate} isDemo={isDemo} />
    ) : (
      <ReviewView {...sessionsProps} />
    )}
  </div>
);
