import type { ComponentProps } from "react";
import { ReportsView } from "../components/ReportsView";

type ReportsViewProps = ComponentProps<typeof ReportsView>;

export interface AppReportsRouteProps {
  settings?: ReportsViewProps["settings"];
  currentDate?: Date;
  isDemo?: boolean;
  reportTab: ReportsViewProps["reportTab"];
  weekState: ReportsViewProps["weekState"];
  weekStates?: ReportsViewProps["weekStates"];
  reviewResult?: ReportsViewProps["reviewResult"];
  isBitbucketReady: ReportsViewProps["isBitbucketReady"];
  hiddenReportTabs?: ReportsViewProps["hiddenReportTabs"];
  issueUrlsByKey: ReportsViewProps["issueUrlsByKey"];
  issueTypesByKey: ReportsViewProps["issueTypesByKey"];
  onReportTabChange: ReportsViewProps["onReportTabChange"];
  goToPreviousWeek: ReportsViewProps["onPreviousWeek"];
  goToCurrentWeek: ReportsViewProps["onCurrentWeek"];
  goToNextWeek: ReportsViewProps["onNextWeek"];
  onOpenRecap?: ReportsViewProps["onOpenRecap"];
}

export const AppReportsRoute = ({
  settings, currentDate, isDemo,
  reportTab,
  weekState,
  weekStates,
  reviewResult,
  isBitbucketReady,
  hiddenReportTabs,
  issueUrlsByKey,
  issueTypesByKey,
  onReportTabChange,
  goToPreviousWeek,
  goToCurrentWeek,
  goToNextWeek,
  onOpenRecap
}: AppReportsRouteProps) => (
  <ReportsView
    settings={settings}
    currentDate={currentDate}
    isDemo={isDemo}
    reportTab={reportTab}
    weekState={weekState}
    weekStates={weekStates}
    reviewResult={reviewResult}
    isBitbucketReady={isBitbucketReady}
    hiddenReportTabs={hiddenReportTabs}
    issueUrlsByKey={issueUrlsByKey}
    issueTypesByKey={issueTypesByKey}
    onReportTabChange={onReportTabChange}
    onPreviousWeek={goToPreviousWeek}
    onCurrentWeek={goToCurrentWeek}
    onNextWeek={goToNextWeek}
    onOpenRecap={onOpenRecap}
  />
);
