import type { ComponentProps } from "react";
import { ReportsView } from "../components/ReportsView";

type ReportsViewProps = ComponentProps<typeof ReportsView>;

export interface AppReportsRouteProps {
  reportTab: ReportsViewProps["reportTab"];
  weekState: ReportsViewProps["weekState"];
  weekStates?: ReportsViewProps["weekStates"];
  reviewResult?: ReportsViewProps["reviewResult"];
  showReviewTeaser: boolean;
  hiddenReportTabs?: ReportsViewProps["hiddenReportTabs"];
  onReportTabChange: ReportsViewProps["onReportTabChange"];
  goToPreviousWeek: ReportsViewProps["onPreviousWeek"];
  goToCurrentWeek: ReportsViewProps["onCurrentWeek"];
  goToNextWeek: ReportsViewProps["onNextWeek"];
  onOpenRecap?: ReportsViewProps["onOpenRecap"];
  onOpenReviewReport?: ReportsViewProps["onOpenReviewReport"];
}

export const AppReportsRoute = ({
  reportTab,
  weekState,
  weekStates,
  reviewResult,
  showReviewTeaser,
  hiddenReportTabs,
  onReportTabChange,
  goToPreviousWeek,
  goToCurrentWeek,
  goToNextWeek,
  onOpenRecap,
  onOpenReviewReport
}: AppReportsRouteProps) => (
  <ReportsView
    reportTab={reportTab}
    weekState={weekState}
    weekStates={weekStates}
    reviewResult={reviewResult}
    showReviewTeaser={showReviewTeaser}
    hiddenReportTabs={hiddenReportTabs}
    onReportTabChange={onReportTabChange}
    onPreviousWeek={goToPreviousWeek}
    onCurrentWeek={goToCurrentWeek}
    onNextWeek={goToNextWeek}
    onOpenRecap={onOpenRecap}
    onOpenReviewReport={onOpenReviewReport}
  />
);
