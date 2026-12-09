import type { ComponentProps } from "react";
import { ReviewSection } from "../components/ReviewSection";

type ReviewViewProps = ComponentProps<typeof ReviewSection>;

export interface AppReviewRouteProps {
  reviewTab: ReviewViewProps["reviewTab"];
  onReviewTabChange: ReviewViewProps["onReviewTabChange"];
  weekState: ReviewViewProps["weekState"];
  currentDate: Date;
  isDemo?: boolean;
  onOpenRecap?: ReviewViewProps["onOpenRecap"];
  weekKey: ReviewViewProps["weekKey"];
  weekStartISO: ReviewViewProps["weekStartISO"];
  settings: ReviewViewProps["settings"];
  visibleBitbucketReviewResult: ReviewViewProps["result"];
  issueUrlsByKey: ReviewViewProps["issueUrlsByKey"];
  issueTypesByKey: ReviewViewProps["issueTypesByKey"];
  isBitbucketReady: ReviewViewProps["isConfigured"];
  isSyncingReviews: ReviewViewProps["isSyncing"];
  isLoggingReview: ReviewViewProps["isLogging"];
  reviewTargetMode: ReviewViewProps["targetMode"];
  setReviewTargetMode: ReviewViewProps["onTargetModeChange"];
  handleReviewSync: ReviewViewProps["onSync"];
  handleLogReviewSessions: ReviewViewProps["onLogSessions"];
  goToPreviousWeek: ReviewViewProps["onPreviousWeek"];
  goToCurrentWeek: ReviewViewProps["onCurrentWeek"];
  goToNextWeek: ReviewViewProps["onNextWeek"];
}

export const AppReviewRoute = ({
  reviewTab,
  onReviewTabChange,
  weekState,
  currentDate,
  isDemo,
  onOpenRecap,
  weekKey,
  weekStartISO,
  settings,
  visibleBitbucketReviewResult,
  issueUrlsByKey,
  issueTypesByKey,
  isBitbucketReady,
  isSyncingReviews,
  isLoggingReview,
  reviewTargetMode,
  setReviewTargetMode,
  handleReviewSync,
  handleLogReviewSessions,
  goToPreviousWeek,
  goToCurrentWeek,
  goToNextWeek
}: AppReviewRouteProps) => (
  <ReviewSection
    reviewTab={reviewTab}
    onReviewTabChange={onReviewTabChange}
    weekState={weekState}
    currentDate={currentDate}
    isDemo={isDemo}
    onOpenRecap={onOpenRecap}
    weekKey={weekKey}
    weekStartISO={weekStartISO}
    settings={settings}
    result={visibleBitbucketReviewResult}
    issueUrlsByKey={issueUrlsByKey}
    issueTypesByKey={issueTypesByKey}
    isConfigured={isBitbucketReady}
    isSyncing={isSyncingReviews}
    isLogging={isLoggingReview}
    targetMode={reviewTargetMode}
    onTargetModeChange={setReviewTargetMode}
    onSync={handleReviewSync}
    onLogSessions={handleLogReviewSessions}
    onPreviousWeek={goToPreviousWeek}
    onCurrentWeek={goToCurrentWeek}
    onNextWeek={goToNextWeek}
  />
);
