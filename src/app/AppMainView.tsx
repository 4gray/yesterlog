import type { ComponentProps } from "react";
import type { SavedRecap, WeekState } from "../../shared/types";
import { LoadingView } from "../components/LoadingView";
import type { AppView, ReportTab, ReviewTab } from "../components/Sidebar";
import { TicketDetailsProvider, type OpenTicketDetails } from "../components/TicketDetailsContext";
import { AppMonthRoute } from "./AppMonthRoute";
import { AppNotesRoute } from "./AppNotesRoute";
import { AppReconRoute } from "./AppReconRoute";
import { AppRecapRoute } from "./AppRecapRoute";
import { AppReportsRoute } from "./AppReportsRoute";
import { AppReviewRoute } from "./AppReviewRoute";
import { AppSettingsRoute } from "./AppSettingsRoute";
import { AppTicketsRoute } from "./AppTicketsRoute";
import { AppTodayRoute } from "./AppTodayRoute";
import type { AppSyncState } from "./useSyncControls";
import { AppWeekRoute } from "./AppWeekRoute";

type AppMonthRouteProps = ComponentProps<typeof AppMonthRoute>;
type AppNotesRouteProps = ComponentProps<typeof AppNotesRoute>;
type AppReconRouteProps = ComponentProps<typeof AppReconRoute>;
type AppRecapRouteProps = ComponentProps<typeof AppRecapRoute>;
type AppReportsRouteProps = ComponentProps<typeof AppReportsRoute>;
type AppReviewRouteProps = ComponentProps<typeof AppReviewRoute>;
type AppSettingsRouteProps = ComponentProps<typeof AppSettingsRoute>;
type AppTicketsRouteProps = ComponentProps<typeof AppTicketsRoute>;
type AppTodayRouteProps = ComponentProps<typeof AppTodayRoute>;
type AppWeekRouteProps = ComponentProps<typeof AppWeekRoute>;

export interface AppMainViewProps {
  view: AppView;
  reportTab: ReportTab;
  onReportTabChange: AppReportsRouteProps["onReportTabChange"];
  reviewTab: ReviewTab;
  onReviewTabChange: AppReviewRouteProps["onReviewTabChange"];
  /** Opens Review › Effort (the Code review teaser on Reports › Summary). */
  onOpenReviewReport: () => void;
  isDemo: boolean;
  isBooting: boolean;
  currentDate: AppTodayRouteProps["currentDate"];
  ticketOptions: AppTodayRouteProps["ticketOptions"];
  todayWorklogs: AppTodayRouteProps["todayWorklogs"];
  todaySignals: AppTodayRouteProps["todaySignals"];
  todayPersonalNotes: AppTodayRouteProps["todayPersonalNotes"];
  todayRecurringEntries: AppTodayRouteProps["todayRecurringEntries"];
  todayPendingRecurring: AppTodayRouteProps["todayPendingRecurring"];
  issueUrlsByKey: AppReviewRouteProps["issueUrlsByKey"];
  issueTypesByKey: AppReviewRouteProps["issueTypesByKey"];
  todayTrackedHours: AppTodayRouteProps["todayTrackedHours"];
  todayDailyTargetHours: AppTodayRouteProps["dailyTargetHours"];
  handleResizePersonalNote?: AppTodayRouteProps["handleResizePersonalNote"];
  touchedNotLogged: AppTodayRouteProps["touchedNotLogged"];
  recapDaySummary: AppTodayRouteProps["recapDaySummary"];
  settings: AppReviewRouteProps["settings"];
  settingsDraft: AppSettingsRouteProps["settingsDraft"];
  isSettingsDirty: boolean;
  weekState: AppWeekRouteProps["weekState"];
  reportsWeekStates?: WeekState[];
  personalNotes: AppReconRouteProps["personalNotes"];
  syncResult: AppWeekRouteProps["syncResult"];
  jiraActivityResult: AppReconRouteProps["jiraActivityResult"];
  monthState: AppMonthRouteProps["monthState"];
  visibleBitbucketReviewResult: AppReviewRouteProps["visibleBitbucketReviewResult"];
  tickets: AppTicketsRouteProps["tickets"];
  notesTickets: AppNotesRouteProps["tickets"];
  searchTickets: AppNotesRouteProps["searchTickets"];
  ticketFilters: AppTicketsRouteProps["ticketFilters"];
  setTicketFilters: AppTicketsRouteProps["setTicketFilters"];
  favoriteKeys: AppTicketsRouteProps["favoriteKeys"];
  hoursByKey: AppTicketsRouteProps["hoursByKey"];
  dockTickets: AppWeekRouteProps["dockTickets"];
  activeTicketCount: AppWeekRouteProps["activeTicketCount"];
  reviewTargetMode: AppReviewRouteProps["reviewTargetMode"];
  isConfigured: AppWeekRouteProps["isConfigured"];
  isBitbucketReady: AppReviewRouteProps["isBitbucketReady"];
  isSyncing: AppWeekRouteProps["isSyncing"];
  isSyncingReviews: AppReviewRouteProps["isSyncingReviews"];
  isLogging: AppWeekRouteProps["isLogging"];
  isLoggingReview: AppReviewRouteProps["isLoggingReview"];
  ticketsLoading: AppTicketsRouteProps["ticketsLoading"];
  ticketsError: AppTicketsRouteProps["ticketsError"];
  isTesting: AppSettingsRouteProps["isTesting"];
  isTestingBitbucket: AppSettingsRouteProps["isTestingBitbucket"];
  effectiveTheme: AppSettingsRouteProps["effectiveTheme"];
  updateInfo: AppSettingsRouteProps["updateInfo"];
  isCheckingUpdates: AppSettingsRouteProps["isCheckingUpdates"];
  recurringEvents: AppSettingsRouteProps["recurringEvents"];
  recurringOccurrences: AppReconRouteProps["recurringOccurrences"];
  allocationSkippedDates?: AppReconRouteProps["allocationSkippedDates"];
  worklogAllocationPreferences?: AppReconRouteProps["worklogAllocationPreferences"];
  isImportingPersonalNotes: AppSettingsRouteProps["isImportingPersonalNotes"];
  handleAddWorklog: AppWeekRouteProps["handleAddWorklog"];
  handleAddWorklogs?: AppWeekRouteProps["handleAddWorklogs"];
  weekBookRequest?: AppWeekRouteProps["bookRequest"];
  handleMoveWorklog: AppTodayRouteProps["handleMoveWorklog"];
  handleMoveRecurring: AppTodayRouteProps["handleMoveRecurring"];
  handleSync: AppWeekRouteProps["handleSync"];
  goToPreviousWeek: AppWeekRouteProps["goToPreviousWeek"];
  goToCurrentWeek: AppWeekRouteProps["goToCurrentWeek"];
  goToNextWeek: AppWeekRouteProps["goToNextWeek"];
  goToPreviousMonth: AppMonthRouteProps["goToPreviousMonth"];
  goToCurrentMonth: AppMonthRouteProps["goToCurrentMonth"];
  goToNextMonth: AppMonthRouteProps["goToNextMonth"];
  openWeekFromMonth: AppMonthRouteProps["openWeekFromMonth"];
  handleReviewSync: AppReviewRouteProps["handleReviewSync"];
  handleLogReviewSessions: AppReviewRouteProps["handleLogReviewSessions"];
  setReviewTargetMode: AppReviewRouteProps["setReviewTargetMode"];
  toggleFavorite: AppTicketsRouteProps["toggleFavorite"];
  handleLogTicket: AppTicketsRouteProps["handleLogTicket"];
  setSettingsDraft: AppSettingsRouteProps["setSettingsDraft"];
  handleSaveSettings: AppSettingsRouteProps["handleSaveSettings"];
  labs: AppSettingsRouteProps["labs"];
  handleLabsChange: AppSettingsRouteProps["handleLabsChange"];
  hiddenReportTabs?: AppReportsRouteProps["hiddenReportTabs"];
  handleTestConnection: AppSettingsRouteProps["handleTestConnection"];
  handleTestBitbucketConnection: AppSettingsRouteProps["handleTestBitbucketConnection"];
  selectTheme: AppSettingsRouteProps["selectTheme"];
  checkForUpdatesFromSettings: AppSettingsRouteProps["checkForUpdatesFromSettings"];
  openCurrentReleaseNotes: AppSettingsRouteProps["openCurrentReleaseNotes"];
  downloadCurrentUpdate: AppSettingsRouteProps["downloadCurrentUpdate"];
  installDownloadedUpdate: AppSettingsRouteProps["installDownloadedUpdate"];
  openReleasePage: AppSettingsRouteProps["openReleasePage"];
  handleExportBackup: AppSettingsRouteProps["handleExportBackup"];
  handleRestoreBackup: AppSettingsRouteProps["handleRestoreBackup"];
  dataTransferDisabled: boolean;
  handleImportPersonalNotes: AppSettingsRouteProps["handleImportPersonalNotes"];
  handleSaveRecurringEvent: AppSettingsRouteProps["handleSaveRecurringEvent"];
  handleDeleteRecurringEvent: AppSettingsRouteProps["handleDeleteRecurringEvent"];
  handleToggleRecurringEvent: AppSettingsRouteProps["handleToggleRecurringEvent"];
  openAddTime: AppReconRouteProps["onLogTime"];
  openEditWorklog: AppTodayRouteProps["openEditWorklog"] & AppWeekRouteProps["openEditWorklog"];
  openEditPersonalNote: AppTodayRouteProps["openEditPersonalNote"] & AppWeekRouteProps["openEditPersonalNote"];
  handleToggleSkipped: AppWeekRouteProps["handleToggleSkipped"];
  // Sourced from the Today route (non-optional): the app always supplies these handlers,
  // and both the Today and Week routes accept this stricter signature.
  handleConfirmRecurring: AppTodayRouteProps["handleConfirmRecurring"];
  handleSkipRecurring: AppTodayRouteProps["handleSkipRecurring"];
  handleDeleteRecurringOccurrence: AppWeekRouteProps["handleDeleteRecurringOccurrence"];
  openSettings: () => void;
  openTicketDetails: OpenTicketDetails;
  settingsSection: AppSettingsRouteProps["initialSection"];
  syncState: AppSyncState;
  syncLabel: string;
  viewMode: AppWeekRouteProps["viewMode"];
  onViewModeChange: AppWeekRouteProps["onViewModeChange"];
  onOpenCommandPalette: AppWeekRouteProps["onOpenCommandPalette"];
  recapSuccess: AppRecapRouteProps["onSuccess"];
  recapError: AppRecapRouteProps["onError"];
  openRecapCalendar: AppRecapRouteProps["onOpenCalendar"];
  savedRecaps: SavedRecap[];
  onOpenWeekRecap: AppWeekRouteProps["onOpenRecap"];
  onOpenMonthRecap: AppMonthRouteProps["onOpenRecap"];
  onOpenReportsRecap: AppReportsRouteProps["onOpenRecap"];
  onOpenSavedRecap: (saved: SavedRecap) => void;
  onRecapSaved: NonNullable<AppRecapRouteProps["onSavedRecap"]>;
}

export const AppMainView = ({
  view,
  reportTab,
  onReportTabChange,
  reviewTab,
  onReviewTabChange,
  onOpenReviewReport,
  isDemo,
  isBooting,
  currentDate,
  ticketOptions,
  todayWorklogs,
  todaySignals,
  todayPersonalNotes,
  todayRecurringEntries,
  todayPendingRecurring,
  issueUrlsByKey,
  issueTypesByKey,
  todayTrackedHours,
  todayDailyTargetHours,
  handleResizePersonalNote,
  touchedNotLogged,
  recapDaySummary,
  settings,
  settingsDraft,
  isSettingsDirty,
  weekState,
  reportsWeekStates,
  personalNotes,
  syncResult,
  jiraActivityResult,
  monthState,
  visibleBitbucketReviewResult,
  tickets,
  notesTickets,
  searchTickets,
  ticketFilters,
  setTicketFilters,
  favoriteKeys,
  hoursByKey,
  dockTickets,
  activeTicketCount,
  reviewTargetMode,
  isConfigured,
  isBitbucketReady,
  isSyncing,
  isSyncingReviews,
  isLogging,
  isLoggingReview,
  ticketsLoading,
  ticketsError,
  isTesting,
  isTestingBitbucket,
  effectiveTheme,
  updateInfo,
  isCheckingUpdates,
  recurringEvents,
  recurringOccurrences,
  allocationSkippedDates,
  worklogAllocationPreferences,
  isImportingPersonalNotes,
  handleAddWorklog,
  handleAddWorklogs,
  weekBookRequest,
  handleMoveWorklog,
  handleMoveRecurring,
  handleSync,
  goToPreviousWeek,
  goToCurrentWeek,
  goToNextWeek,
  goToPreviousMonth,
  goToCurrentMonth,
  goToNextMonth,
  openWeekFromMonth,
  handleReviewSync,
  handleLogReviewSessions,
  setReviewTargetMode,
  toggleFavorite,
  handleLogTicket,
  setSettingsDraft,
  handleSaveSettings,
  labs,
  handleLabsChange,
  hiddenReportTabs,
  handleTestConnection,
  handleTestBitbucketConnection,
  selectTheme,
  checkForUpdatesFromSettings,
  openCurrentReleaseNotes,
  downloadCurrentUpdate,
  installDownloadedUpdate,
  openReleasePage,
  handleExportBackup,
  handleRestoreBackup,
  dataTransferDisabled,
  handleImportPersonalNotes,
  handleSaveRecurringEvent,
  handleDeleteRecurringEvent,
  handleToggleRecurringEvent,
  openAddTime,
  openEditWorklog,
  openEditPersonalNote,
  handleToggleSkipped,
  handleConfirmRecurring,
  handleSkipRecurring,
  handleDeleteRecurringOccurrence,
  openSettings,
  openTicketDetails,
  settingsSection,
  syncState,
  syncLabel,
  viewMode,
  onViewModeChange,
  onOpenCommandPalette,
  recapSuccess,
  recapError,
  openRecapCalendar,
  savedRecaps,
  onOpenWeekRecap,
  onOpenMonthRecap,
  onOpenReportsRecap,
  onOpenSavedRecap,
  onRecapSaved
}: AppMainViewProps) => {
  let content;

  if (isBooting) {
    content = <LoadingView />;
  } else if (view === "today") {
    content = (
      <AppTodayRoute
        currentDate={currentDate}
        ticketOptions={ticketOptions}
        todayWorklogs={todayWorklogs}
        todaySignals={todaySignals}
        todayPersonalNotes={todayPersonalNotes}
        todayRecurringEntries={todayRecurringEntries}
        todayPendingRecurring={todayPendingRecurring}
        todayTrackedHours={todayTrackedHours}
        dailyTargetHours={todayDailyTargetHours}
        handleResizePersonalNote={handleResizePersonalNote}
        touchedNotLogged={touchedNotLogged}
        dockTickets={dockTickets}
        activeTicketCount={activeTicketCount}
        recapDaySummary={recapDaySummary}
        settings={settings}
        reminderTime={settings.reminderTime}
        remindersEnabled={settings.remindersEnabled}
        handleMoveWorklog={handleMoveWorklog}
        handleMoveRecurring={handleMoveRecurring}
        handleConfirmRecurring={handleConfirmRecurring}
        handleSkipRecurring={handleSkipRecurring}
        openAddTime={openAddTime}
        openEditWorklog={openEditWorklog}
        openEditPersonalNote={openEditPersonalNote}
      />
    );
  } else if (view === "week") {
    content = (
      <AppWeekRoute
        weekState={weekState}
        syncResult={syncResult}
        currentDate={currentDate}
        timelineFocusTime={settings.timelineFocusTime}
        timelineCenterOnNow={settings.timelineCenterOnNow}
        isSyncing={isSyncing}
        isSyncingReviews={isSyncingReviews}
        isConfigured={isConfigured}
        syncState={syncState}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        onOpenCommandPalette={onOpenCommandPalette}
        dockTickets={dockTickets}
        activeTicketCount={activeTicketCount}
        isLogging={isLogging}
        handleSync={handleSync}
        goToPreviousWeek={goToPreviousWeek}
        goToCurrentWeek={goToCurrentWeek}
        goToNextWeek={goToNextWeek}
        openAddTime={openAddTime}
        handleMoveWorklog={handleMoveWorklog}
        handleMoveRecurring={handleMoveRecurring}
        handleResizePersonalNote={handleResizePersonalNote}
        openEditWorklog={openEditWorklog}
        openEditPersonalNote={openEditPersonalNote}
        handleToggleSkipped={handleToggleSkipped}
        handleAddWorklog={handleAddWorklog}
        handleAddWorklogs={handleAddWorklogs}
        bookRequest={weekBookRequest}
        handleConfirmRecurring={handleConfirmRecurring}
        handleSkipRecurring={handleSkipRecurring}
        handleDeleteRecurringOccurrence={handleDeleteRecurringOccurrence}
        savedRecaps={savedRecaps}
        onOpenRecap={onOpenWeekRecap}
        onOpenSavedRecap={onOpenSavedRecap}
      />
    );
  } else if (view === "recon") {
    content = (
      <AppReconRoute
        currentDate={currentDate}
        settings={settings}
        syncResult={syncResult}
        jiraActivityResult={jiraActivityResult}
        reviewResult={visibleBitbucketReviewResult}
        localWeekKey={weekState.weekKey}
        personalNotes={personalNotes}
        recurringEvents={recurringEvents}
        recurringOccurrences={recurringOccurrences}
        allocationSkippedDates={allocationSkippedDates}
        worklogAllocationPreferences={worklogAllocationPreferences}
        dailyTargetHours={weekState.dailyTargetHours}
        syncState={syncState}
        syncLabel={syncLabel}
        onSync={handleSync}
        onOpenSettings={openSettings}
        onLogTime={openAddTime}
      />
    );
  } else if (view === "month") {
    content = (
      <AppMonthRoute
        monthState={monthState}
        openWeekFromMonth={openWeekFromMonth}
        goToPreviousMonth={goToPreviousMonth}
        goToCurrentMonth={goToCurrentMonth}
        goToNextMonth={goToNextMonth}
        savedRecaps={savedRecaps}
        onOpenRecap={onOpenMonthRecap}
        onOpenSavedRecap={onOpenSavedRecap}
      />
    );
  } else if (view === "review") {
    content = (
      <AppReviewRoute
        reviewTab={reviewTab}
        onReviewTabChange={onReviewTabChange}
        weekState={weekState}
        currentDate={currentDate}
        isDemo={isDemo}
        onOpenRecap={onOpenReportsRecap}
        weekKey={weekState.weekKey}
        weekStartISO={weekState.weekStartISO}
        settings={settings}
        visibleBitbucketReviewResult={visibleBitbucketReviewResult}
        issueUrlsByKey={issueUrlsByKey}
        issueTypesByKey={issueTypesByKey}
        isBitbucketReady={isBitbucketReady}
        isSyncingReviews={isSyncingReviews}
        isLoggingReview={isLoggingReview}
        reviewTargetMode={reviewTargetMode}
        setReviewTargetMode={setReviewTargetMode}
        handleReviewSync={handleReviewSync}
        handleLogReviewSessions={handleLogReviewSessions}
        goToPreviousWeek={goToPreviousWeek}
        goToCurrentWeek={goToCurrentWeek}
        goToNextWeek={goToNextWeek}
      />
    );
  } else if (view === "tickets") {
    content = (
      <AppTicketsRoute
        tickets={tickets}
        ticketFilters={ticketFilters}
        setTicketFilters={setTicketFilters}
        favoriteKeys={favoriteKeys}
        hoursByKey={hoursByKey}
        weekHoursLogged={weekState.trackedWeekHours}
        isConfigured={isConfigured}
        ticketsLoading={ticketsLoading}
        ticketsError={ticketsError}
        toggleFavorite={toggleFavorite}
        handleLogTicket={handleLogTicket}
      />
    );
  } else if (view === "notes") {
    content = (
      <AppNotesRoute
        settings={settings}
        currentDate={currentDate}
        isDemo={isDemo}
        ticketOptions={ticketOptions}
        tickets={notesTickets}
        syncResult={syncResult}
        reviewResult={visibleBitbucketReviewResult}
        searchTickets={searchTickets}
        onError={recapError}
      />
    );
  } else if (view === "reports") {
    content = (
      <AppReportsRoute
        reportTab={reportTab}
        weekState={weekState}
        weekStates={reportsWeekStates}
        reviewResult={visibleBitbucketReviewResult}
        showReviewTeaser={(labs?.codeReview ?? true) && isBitbucketReady}
        hiddenReportTabs={hiddenReportTabs}
        onReportTabChange={onReportTabChange}
        goToPreviousWeek={goToPreviousWeek}
        goToCurrentWeek={goToCurrentWeek}
        goToNextWeek={goToNextWeek}
        onOpenRecap={onOpenReportsRecap}
        onOpenReviewReport={onOpenReviewReport}
      />
    );
  } else if (view === "recap") {
    content = (
      <AppRecapRoute
        currentDate={currentDate}
        settings={settings}
        recurringEvents={recurringEvents}
        isDemo={isDemo}
        onSuccess={recapSuccess}
        onError={recapError}
        onOpenCalendar={openRecapCalendar}
        demoEvidence={isDemo ? {
          syncResults: syncResult ? [syncResult] : [],
          reviewResults: visibleBitbucketReviewResult ? [visibleBitbucketReviewResult] : [],
          activityResults: jiraActivityResult ? [jiraActivityResult] : [],
          personalNotes
        } : undefined}
        seedSavedRecaps={savedRecaps}
        onSavedRecap={onRecapSaved}
      />
    );
  } else {
    content = (
      <AppSettingsRoute
        initialSection={settingsSection}
        settingsDraft={settingsDraft}
        setSettingsDraft={setSettingsDraft}
        isDirty={isSettingsDirty}
        handleSaveSettings={handleSaveSettings}
        handleTestConnection={handleTestConnection}
        handleTestBitbucketConnection={handleTestBitbucketConnection}
        isTesting={isTesting}
        isTestingBitbucket={isTestingBitbucket}
        effectiveTheme={effectiveTheme}
        selectTheme={selectTheme}
        updateInfo={updateInfo}
        isCheckingUpdates={isCheckingUpdates}
        checkForUpdatesFromSettings={checkForUpdatesFromSettings}
        openCurrentReleaseNotes={openCurrentReleaseNotes}
        downloadCurrentUpdate={downloadCurrentUpdate}
        installDownloadedUpdate={installDownloadedUpdate}
        openReleasePage={openReleasePage}
        handleExportBackup={handleExportBackup}
        handleRestoreBackup={handleRestoreBackup}
        dataTransferDisabled={dataTransferDisabled}
        handleImportPersonalNotes={handleImportPersonalNotes}
        isImportingPersonalNotes={isImportingPersonalNotes}
        recurringEvents={recurringEvents}
        handleSaveRecurringEvent={handleSaveRecurringEvent}
        handleDeleteRecurringEvent={handleDeleteRecurringEvent}
        handleToggleRecurringEvent={handleToggleRecurringEvent}
        labs={labs}
        isBitbucketReady={isBitbucketReady}
        handleLabsChange={handleLabsChange}
      />
    );
  }

  return (
    <TicketDetailsProvider value={openTicketDetails}>
      <main className="main-area">{content}</main>
    </TicketDetailsProvider>
  );
};
