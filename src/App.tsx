import { useAppDataTransfer } from "./app/useAppDataTransfer";
import { DataTransferDialog } from "./components/DataTransferDialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppMainView } from "./app/AppMainView";
import type { CommandPaletteCommand } from "./components/CommandPalette";
import { formatShortcut } from "./utils/platform";
import { AppOverlays } from "./app/AppOverlays";
import { AppShellFrame } from "./app/AppShellFrame";
import { AppWelcomeScreen } from "./app/AppWelcomeScreen";
import { getVisibleNavViews, REPORT_TABS, type AppView } from "./components/Sidebar";
import type { SettingsSection } from "./components/SettingsView";
import { useAppCalendarState } from "./app/useAppCalendarState";
import { useAppConnectionState } from "./app/useAppConnectionState";
import { useAppReviewTargetState } from "./app/useAppReviewTargetState";
import { useAppRecurringState } from "./app/useAppRecurringState";
import { useAppSettingsState } from "./app/useAppSettingsState";
import { useAppShellState } from "./app/useAppShellState";
import { useAppTimeEntryModalState } from "./app/useAppTimeEntryModalState";
import { useAppWeekDataState } from "./app/useAppWeekDataState";
import { useAddTimeModalActions } from "./app/useAddTimeModalActions";
import { useAppLifecycleEffects } from "./app/useAppLifecycleEffects";
import { useAppNavigation } from "./app/useAppNavigation";
import { useCommandPalette } from "./app/useCommandPalette";
import { useViewShortcuts } from "./app/useViewShortcuts";
import { useOnlineStatus } from "./app/useOnlineStatus";
import { useBitbucketReviewLogging } from "./app/useBitbucketReviewLogging";
import { useBitbucketReviewSync } from "./app/useBitbucketReviewSync";
import { useDemoScenario } from "./app/useDemoScenario";
import { useIssueMetadata } from "./app/useIssueMetadata";
import { buildDaySignals } from "./domain/todaySignals";
import { projectWorklogsForWeek } from "./domain/worklogAllocation";
import { useJiraActivitySync } from "./app/useJiraActivitySync";
import { useJiraSync } from "./app/useJiraSync";
import { useJiraWorklogs } from "./app/useJiraWorklogs";
import { buildBookCommands } from "./domain/worklogCopy";
import type { WeekBookRequest } from "./components/WeekView";
import { useMonthState } from "./app/useMonthState";
import { usePersonalNotes } from "./app/usePersonalNotes";
import { usePrevWorkingDay } from "./app/usePrevWorkingDay";
import { useRecurringActions } from "./app/useRecurringActions";
import { useReleaseUpdates } from "./app/useReleaseUpdates";
import { useReportsHistory } from "./app/useReportsHistory";
import { useReportTabState, useReviewTabState } from "./app/useReportTabState";
import { useSettingsActions } from "./app/useSettingsActions";
import { useSettingsAutosave } from "./app/useSettingsAutosave";
import { useSidebarState } from "./app/useSidebarState";
import { useSnackbars } from "./app/useSnackbars";
import { useSyncControls } from "./app/useSyncControls";
import { useThemeMode } from "./app/useThemeMode";
import { useTicketDetails } from "./app/useTicketDetails";
import { useTickets } from "./app/useTickets";
import { useWeekActions } from "./app/useWeekActions";
import { useWeekStorage } from "./app/useWeekStorage";
import { useWeekState } from "./app/useWeekState";
import { useWeekViewMode } from "./components/useWeekViewMode";
import { useWelcomeFlow } from "./app/useWelcomeFlow";
import { useWhatsNew } from "./app/useWhatsNew";
import { usePhoneHint } from "./app/usePhoneHint";
import type { RecapInterval, RecapPeriod, SavedRecap } from "../shared/types";
import { fromLocalDateKey, toLocalDateKey } from "./utils/date";
import { getSavedRecaps, saveSettings as persistSettings } from "./storage/db";
import { isReportTabEnabled, isViewEnabled, resolveLabs } from "./domain/labs";
import type { LabsFeature } from "../shared/types";
import { recapIntervalForDate, recapIntervalParam } from "./domain/recapWorkspace";

// The version this build is running; baked from package.json at build time.
const APP_VERSION = import.meta.env.VITE_APP_VERSION || "unknown";
/** Sidebar views Labs (or a missing connection) can hide. */
const REDIRECTABLE_VIEWS: AppView[] = ["recon", "review", "reports", "recap"];
const NO_SAVED_RECAPS: SavedRecap[] = [];

export const App = () => {
  const { currentDate, demoConfig, demoScenario, isDemo } = useDemoScenario();
  const hashView = typeof window !== "undefined"
    ? window.location.hash.match(/^#\/(today|week|month|recon|review|tickets|reports|recap|settings)/)?.[1] as AppView | undefined
    : undefined;
  const { view, setView, isBooting, setIsBooting } = useAppShellState({ initialView: demoConfig?.view ?? hashView, isDemo });
  const { reportTab, setReportTab } = useReportTabState({ initialTab: demoConfig?.reportTab, persist: !isDemo });
  const { reviewTab, setReviewTab } = useReviewTabState({ initialTab: demoConfig?.reviewTab, persist: !isDemo });
  const { settings, setSettings, settingsDraft, setSettingsDraft } = useAppSettingsState({ demoScenario });
  const { weekStart, setWeekStart, monthAnchor, setMonthAnchor, weekOverride, setWeekOverride } = useAppCalendarState({
    currentDate,
    demoScenario
  });
  const {
    syncResult,
    setSyncResult,
    personalNotes,
    setPersonalNotes,
    weekOverrides,
    setWeekOverrides,
    worklogAllocationPreferences,
    setWorklogAllocationPreferences
  } = useAppWeekDataState({
    demoSyncResult: demoScenario?.syncResult,
    demoPersonalNotes: demoScenario?.personalNotes
  });
  useEffect(() => {
    setWeekOverrides((current) => {
      const existing = current.find((override) => override.weekKey === weekOverride.weekKey);
      if (existing && existing.skippedDates.join(",") === weekOverride.skippedDates.join(",")) {
        return current;
      }
      return [...current.filter((override) => override.weekKey !== weekOverride.weekKey), weekOverride].sort((left, right) =>
        left.weekKey.localeCompare(right.weekKey)
      );
    });
  }, [setWeekOverrides, weekOverride]);
  const allocationSkippedDates = useMemo(
    () => Array.from(new Set(weekOverrides.flatMap((override) => override.skippedDates))).sort(),
    [weekOverrides]
  );
  const { recurringEvents, setRecurringEvents, recurringOccurrences, setRecurringOccurrences } = useAppRecurringState({
    isDemo,
    demoRecurringOccurrences: demoScenario?.recurringOccurrences
  });
  const projectedSyncResult = useMemo(
    () =>
      projectWorklogsForWeek(syncResult, {
        settings,
        skippedDates: allocationSkippedDates,
        preferences: worklogAllocationPreferences,
        now: currentDate
      }),
    [allocationSkippedDates, currentDate, settings, syncResult, worklogAllocationPreferences]
  );
  const { reviewTargetMode, setReviewTargetMode } = useAppReviewTargetState();
  const { snackbars, dismissSnackbar, showSnackbar, showSuccess, showError, showInfo } = useSnackbars();
  const [savedRecaps, setSavedRecaps] = useState<SavedRecap[]>([]);
  useEffect(() => {
    if (isDemo) return;
    void getSavedRecaps().then(setSavedRecaps).catch(() => undefined);
  }, [isDemo, view]);
  const { sidebarCollapsed, toggleSidebarCollapsed } = useSidebarState();
  const { addModalDate, setAddModalDate, addTimePrefill, setAddTimePrefill, editingWorklog, setEditingWorklog } =
    useAppTimeEntryModalState();
  const { effectiveTheme, activeTheme, preference: themePreference, chooseTheme, setFollow, toggleTheme } = useThemeMode({
    initialTheme: demoConfig?.theme,
    persist: !isDemo
  });
  const themeControls = useMemo(
    () => ({ preference: themePreference, activeThemeId: activeTheme.id, choose: chooseTheme, setFollow }),
    [activeTheme.id, chooseTheme, setFollow, themePreference]
  );
  const {
    updateInfo,
    isCheckingUpdates,
    releaseNotesDialogInfo,
    releaseHistory,
    isLoadingReleaseHistory,
    releaseHistoryError,
    openReleasePage,
    checkForUpdatesFromSettings,
    openReleaseNotesForVersion,
    selectReleaseNotesVersion,
    refreshReleaseHistory,
    closeReleaseNotes,
    downloadCurrentUpdate,
    installDownloadedUpdate
  } = useReleaseUpdates({
    appVersion: APP_VERSION,
    isDemo,
    demoUpdateAvailable: demoConfig?.updateAvailable ?? false,
    showSnackbar,
    showSuccess,
    showError
  });
  const {
    tickets,
    ticketViewTickets,
    ticketFilters,
    setTicketFilters,
    ticketsLoading,
    ticketsError,
    favoriteKeys,
    setFavoriteKeys,
    selectedTicket,
    setSelectedTicket,
    ticketOptions,
    dockTickets,
    activeTicketCount,
    loadTickets,
    searchTickets,
    toggleFavorite
  } = useTickets({
    settings,
    isBooting,
    demoScenario
  });

  const weekState = useWeekState({
    weekStart,
    settings,
    weekOverride,
    syncResult: projectedSyncResult,
    personalNotes,
    currentDate,
    recurringEvents,
    recurringOccurrences
  });

  const { isConfigured, isBitbucketReady } = useAppConnectionState(settings);
  // Labs: optional features the user can switch off. Hidden views redirect to
  // Week (useAppNavigation); hidden report tabs fall back to Summary.
  const labs = useMemo(() => resolveLabs(settings), [settings]);
  const hiddenViews = useMemo(
    () => new Set(REDIRECTABLE_VIEWS.filter((id) => !isViewEnabled(id, labs, isBitbucketReady))),
    [isBitbucketReady, labs]
  );
  const hiddenReportTabs = useMemo(
    () => new Set(REPORT_TABS.map((tab) => tab.id).filter((id) => !isReportTabEnabled(id, labs))),
    [labs]
  );
  useEffect(() => {
    if (!isBooting && hiddenReportTabs.has(reportTab)) {
      setReportTab("summary");
    }
  }, [hiddenReportTabs, isBooting, reportTab, setReportTab]);
  const handleLabsChange = useCallback(
    (feature: LabsFeature, enabled: boolean) => {
      const nextLabs = { ...labs, [feature]: enabled };
      const nextSettings = { ...settings, labs: nextLabs };
      setSettings(nextSettings);
      setSettingsDraft((draft) => ({ ...draft, labs: nextLabs }));
      if (!isDemo) {
        void persistSettings(nextSettings).catch(() => showError("Unable to save Labs settings."));
      }
    },
    [isDemo, labs, setSettings, setSettingsDraft, settings, showError]
  );
  const welcomeFlow = useWelcomeFlow({ isDemo, isBooting, isConfigured, setView });
  const whatsNew = useWhatsNew({ appVersion: APP_VERSION, isDemo, demoOpen: demoConfig?.whatsNew, isBooting, isConfigured });
  const showFullReleaseNotes = (version: string) => {
    whatsNew.closeAll();
    openReleaseNotesForVersion(version);
  };
  const {
    goToPreviousWeek,
    goToCurrentWeek,
    goToNextWeek,
    goToPreviousMonth,
    goToCurrentMonth,
    goToNextMonth,
    openWeekFromMonth,
    handleViewChange,
    handleLogTicket
  } = useAppNavigation({
    currentDate,
    hiddenViews,
    isBooting,
    view,
    setView,
    setWeekStart,
    setMonthAnchor,
    setSelectedTicket
  });
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("jira");
  const openAiSettings = useCallback(() => {
    setSettingsSection("reconstruct");
    handleViewChange("settings");
  }, [handleViewChange]);
  const phoneHint = usePhoneHint({
    isDemo,
    demoOpen: demoConfig?.phoneHint,
    hasLoggedTime: Object.values(syncResult?.daySummaries ?? {}).some((day) => day.worklogs.length > 0),
    isHeldBack: whatsNew.isCardOpen || view === "settings"
  });
  const openPhoneSettings = useCallback(() => {
    setSettingsSection("phone");
    handleViewChange("settings");
  }, [handleViewChange]);
  const handleShellViewChange = useCallback(
    (nextView: AppView) => {
      if (nextView === "settings") {
        setSettingsSection("jira");
      }
      if (!isDemo) window.location.hash = `#/${nextView}`;
      handleViewChange(nextView);
    },
    [handleViewChange, isDemo]
  );
  const openReviewEffort = useCallback(() => {
    setReviewTab("effort");
    handleShellViewChange("review");
  }, [handleShellViewChange, setReviewTab]);
  useEffect(() => {
    if (isDemo) return;
    const onHash = () => {
      const next = window.location.hash.match(/^#\/(today|week|month|recon|review|tickets|reports|recap|settings)/)?.[1] as AppView | undefined;
      const params = new URLSearchParams(window.location.hash.split("?")[1] ?? "");
      if (next === "week" && /^\d{4}-\d{2}-\d{2}$/.test(params.get("week") ?? "")) {
        setWeekStart(fromLocalDateKey(params.get("week")!));
      }
      if (next === "month" && /^\d{4}-\d{2}$/.test(params.get("month") ?? "")) {
        setMonthAnchor(fromLocalDateKey(`${params.get("month")}-01`));
      }
      if (next) setView(next);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [isDemo, setMonthAnchor, setView, setWeekStart]);
  const openRecap = useCallback((period: RecapPeriod, date: Date, savedId?: string) => {
    const target = recapIntervalForDate(period, date);
    const params = new URLSearchParams({ period, interval: recapIntervalParam(target) });
    if (savedId) params.set("saved", savedId);
    window.location.hash = `#/recap?${params}`;
    setView("recap");
  }, [setView]);
  const openSavedRecap = useCallback((saved: SavedRecap) => {
    window.location.hash = `#/recap?saved=${encodeURIComponent(saved.id)}`;
    setView("recap");
  }, [setView]);
  const openRecapCalendar = useCallback((interval: RecapInterval) => {
    if (interval.period === "week") {
      setWeekStart(fromLocalDateKey(interval.startDateKey));
      window.location.hash = `#/week?week=${interval.startDateKey}`;
      setView("week");
      return;
    }
    const end = fromLocalDateKey(interval.endDateKeyExclusive);
    const month = new Date(end.getFullYear(), end.getMonth() - 1, 1);
    setMonthAnchor(month);
    window.location.hash = `#/month?month=${toLocalDateKey(month).slice(0, 7)}`;
    setView("month");
  }, [setMonthAnchor, setView, setWeekStart]);
  const monthState = useMonthState({
    isMonthView: view === "month",
    isBooting,
    monthAnchor,
    currentDate,
    settings,
    visibleWeekState: weekState,
    recurringEvents,
    recurringOccurrences,
    allocationSkippedDates,
    worklogAllocationPreferences,
    demoWeekStart: demoScenario?.weekStart,
    demoWeekOverride: demoScenario?.weekOverride,
    demoSyncResult: demoScenario?.syncResult,
    onError: showError
  });

  const reportsWeekStates = useReportsHistory({
    isReportsView: view === "reports",
    isBooting,
    currentDate,
    settings,
    visibleWeekState: weekState,
    recurringEvents,
    recurringOccurrences,
    allocationSkippedDates,
    worklogAllocationPreferences,
    demoWeekStart: demoScenario?.weekStart,
    demoWeekOverride: demoScenario?.weekOverride,
    demoSyncResult: demoScenario?.syncResult,
    onError: showError
  });

  const {
    bitbucketReviewResult,
    setBitbucketReviewResult,
    isSyncingReviews,
    runReviewSync,
    handleReviewSync
  } = useBitbucketReviewSync({
    settings,
    weekKey: weekState.weekKey,
    weekStartISO: weekState.weekStartISO,
    weekEndExclusiveISO: weekState.weekEndExclusiveISO,
    demoReviewResult: demoScenario?.bitbucketReviewResult,
    showSuccess,
    showError
  });
  const {
    jiraActivityResult,
    setJiraActivityResult,
    isSyncingJiraActivity,
    runJiraActivitySync
  } = useJiraActivitySync({
    settings,
    weekKey: weekState.weekKey,
    weekStartISO: weekState.weekStartISO,
    weekEndExclusiveISO: weekState.weekEndExclusiveISO,
    demoJiraActivityResult: demoScenario?.jiraActivityResult,
    showSuccess,
    showError
  });
  useWeekStorage({
    isDemo,
    isBooting,
    weekStart,
    setSettings,
    setSettingsDraft,
    setWeekOverride,
    setWeekOverrides,
    setSyncResult,
    setWorklogAllocationPreferences,
    setJiraActivityResult,
    setFavoriteKeys,
    setPersonalNotes,
    setBitbucketReviewResult,
    setRecurringEvents,
    setRecurringOccurrences,
    setIsBooting,
    showError
  });

  const {
    visibleSyncResult,
    visibleBitbucketReviewResult,
    hoursByKey,
    issueUrlsByKey,
    issueTypesByKey,
    todayKey,
    todaySummary,
    prevDaySummary,
    todayWorklogs,
    todayPersonalNotes,
    todayRecurringEntries,
    todayPendingRecurring,
    todayTrackedHours,
    touchedNotLogged
  } = useIssueMetadata({
    currentDate,
    weekState,
    syncResult: projectedSyncResult,
    bitbucketReviewResult,
    personalNotes,
    tickets,
    selectedTicket
  });

  // Today's detected-but-unlogged activity for the calendar ghost layer — derived from
  // the same signals Reconstruct uses; no extra sync (inputs already resident).
  const todaySignals = useMemo(
    () => buildDaySignals(todayKey, bitbucketReviewResult, jiraActivityResult),
    [todayKey, bitbucketReviewResult, jiraActivityResult]
  );

  // Recap's previous working day: the in-week day when one exists (Tue–Fri),
  // else the prior week's last working day (the Monday → last-Friday case).
  const prevDayCrossWeek = usePrevWorkingDay({
    isTodayView: view === "today",
    isBooting,
    currentDate,
    settings,
    visibleWeekState: weekState,
    recurringEvents,
    recurringOccurrences,
    allocationSkippedDates,
    worklogAllocationPreferences,
    demoWeekStart: demoScenario?.weekStart,
    demoWeekOverride: demoScenario?.weekOverride,
    demoSyncResult: demoScenario?.syncResult,
    onError: showError
  });
  const recapDaySummary = prevDaySummary ?? prevDayCrossWeek;

  const addTimeDateOptions = weekState.activeWorkingDates;
  const { isSyncing, runSync } = useJiraSync({
    settings,
    weekKey: weekState.weekKey,
    weekStartISO: weekState.weekStartISO,
    weekEndExclusiveISO: weekState.weekEndExclusiveISO,
    syncResult,
    demoSyncResult: demoScenario?.syncResult,
    refreshOnReturn: !isBooting,
    onSyncResult: setSyncResult,
    showSuccess,
    showError
  });
  const {
    isTesting,
    isTestingBitbucket,
    commitSettings,
    handleWelcomeConnect,
    handleTestConnection,
    handleTestBitbucketConnection
  } = useSettingsActions({
    settingsDraft,
    isDemo,
    demoSyncResult: demoScenario?.syncResult,
    runSync,
    runJiraActivitySync,
    loadTickets,
    setSettings,
    setSettingsDraft,
    setWelcomeConnected: welcomeFlow.setWelcomeConnected,
    showSuccess,
    showError
  });
  // Settings save themselves after a short pause; "dirty" is only that pause.
  const settingsAutosave = useSettingsAutosave({ isBooting, setSettingsDraft, commitSettings, onError: showError });
  const isSettingsDirty = settingsAutosave.isSaving;
  const flushSettings = settingsAutosave.flush;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  // Leaving Settings commits anything pending and swaps the as-typed draft for
  // the cleaned settings (trimmed URL, normalized repos and bucket key).
  useEffect(() => {
    if (view === "settings") return;
    void flushSettings().then((cleaned) => setSettingsDraft(cleaned ?? settingsRef.current));
  }, [flushSettings, setSettingsDraft, view]);
  // Quit/reload guard: a save still waiting out its pause is lost on close. In
  // Electron this triggers the main-process will-prevent-unload confirm dialog.
  useEffect(() => {
    if (!isSettingsDirty || isDemo) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isSettingsDirty, isDemo]);
  const {
    isLogging,
    isDeletingWorklog,
    logError,
    setIsLogging,
    setLogError,
    handleAddWorklog,
    handleAddWorklogs,
    handleUpdateWorklog,
    handleMoveWorklog,
    handleDeleteWorklog
  } = useJiraWorklogs({
    settings,
    syncResult,
    editingWorklog,
    isDemo,
    runSync,
    loadTickets,
    onSyncResult: setSyncResult,
    onWorklogAllocationPreference: (preference) =>
      setWorklogAllocationPreferences((current) => [
        ...current.filter((candidate) => candidate.preferenceKey !== preference.preferenceKey),
        preference
      ]),
    onWorklogAllocationPreferenceRemoved: (preferenceKey) =>
      setWorklogAllocationPreferences((current) =>
        current.filter((candidate) => candidate.preferenceKey !== preferenceKey)
      ),
    setEditingWorklog,
    showSuccess,
    showError
  });
  const {
    editingPersonalNote,
    setEditingPersonalNote,
    isImportingPersonalNotes,
    handleImportPersonalNotes,
    handleAddPersonalNote,
    handleUpdatePersonalNote,
    handleResizePersonalNote,
    handleDeletePersonalNote
  } = usePersonalNotes({
    personalNotes,
    setPersonalNotes,
    visibleWeekKey: weekState.weekKey,
    isDemo,
    setIsLogging,
    setLogError,
    showInfo,
    showSuccess,
    showError
  });
  const {
    handleSaveRecurringEvent,
    handleDeleteRecurringEvent,
    handleToggleRecurringEvent,
    handleConfirmRecurring,
    handleMoveRecurring,
    handleSkipRecurring,
    handleDeleteRecurringOccurrence,
    recurringCandidatesForDate
  } = useRecurringActions({
    recurringEvents,
    setRecurringEvents,
    recurringOccurrences,
    setRecurringOccurrences,
    visibleWeekKey: weekState.weekKey,
    isDemo,
    showSuccess,
    showError
  });
  const { isLoggingReview, handleLogReviewSessions } = useBitbucketReviewLogging({
    settings,
    sourceResult: visibleBitbucketReviewResult,
    isDemo,
    syncResult,
    onSyncResult: setSyncResult,
    resolveTicket: (issueKey) => ticketOptions.find((ticket) => ticket.key === issueKey),
    runSync,
    loadTickets,
    onReviewResult: setBitbucketReviewResult,
    setLogError,
    showInfo,
    showSuccess,
    showError
  });

  const isOnline = useOnlineStatus();
  const { handleSync, handleFullSync, syncLabel, syncState } = useSyncControls({
    settings,
    syncResult: projectedSyncResult,
    isSyncing,
    isOnline,
    runSync,
    refreshTickets: isDemo ? undefined : loadTickets,
    runJiraActivitySync,
    runReviewSync
  });
  const { mode: weekViewMode, selectMode: selectWeekViewMode } = useWeekViewMode();
  const { handleToggleSkipped } = useWeekActions({
    weekState,
    weekOverride,
    setWeekOverride,
    isDemo
  });
  const ticketDetails = useTicketDetails({
    settings,
    isDemo,
    weekState,
    syncResult: projectedSyncResult,
    tickets,
    selectedTicket
  });

  useAppLifecycleEffects({
    isDemo,
    isBooting,
    isConfigured,
    isBitbucketReady,
    settings,
    weekKey: weekState.weekKey,
    skippedDates: weekState.skippedDates,
    remainingWeekHours: weekState.remainingWeekHours,
    todayDateKey: todayKey,
    runSync,
    runJiraActivitySync,
    runReviewSync
  });

  const addTimeModalActions = useAddTimeModalActions({
    currentDate,
    weekState,
    isConfigured,
    welcomeConnected: welcomeFlow.welcomeConnected,
    isBooting,
    addModalDate,
    editingWorklog,
    editingPersonalNote,
    setWeekStart,
    setAddModalDate,
    setAddTimePrefill,
    setEditingWorklog,
    setEditingPersonalNote,
    setLogError
  });

  const dataTransfer = useAppDataTransfer({
    isDemo,
    isBusy: isSettingsDirty || isSyncing || isSyncingJiraActivity || isSyncingReviews || isLogging || isLoggingReview || isImportingPersonalNotes || isTesting || isTestingBitbucket,
    discardSettings: () => setSettingsDraft(settings), showSuccess, showError
  });
  const transferDialog = <DataTransferDialog transfer={dataTransfer} />;

  // A time-entry modal owns the screen and its own Esc handler; letting the
  // palette stack on top would leave one Esc closing both and losing the entry.
  const hasOpenTimeEntryModal = Boolean(addModalDate || editingWorklog || editingPersonalNote);
  const globalShortcutsEnabled = !welcomeFlow.isWelcomeVisible && !isBooting && !hasOpenTimeEntryModal && !dataTransfer.isOpen;
  const commandPalette = useCommandPalette({ enabled: globalShortcutsEnabled });
  useViewShortcuts({
    enabled: globalShortcutsEnabled,
    hiddenViews,
    onViewChange: handleShellViewChange
  });

  // TODO(nl-parsing): the brief's headline command is free-text ("Log 2h on
  // YLOG-352", "go to week 28"). Until the parser lands these are the static
  // fallbacks the palette offers.
  const [weekBookRequest, setWeekBookRequest] = useState<WeekBookRequest | undefined>();
  // One palette entry per logged ticket-day of the visible week, so "Book YLOG-204 on another day"
  // is reachable without hunting for the card.
  const bookCommands = useMemo<CommandPaletteCommand[]>(
    () =>
      buildBookCommands(visibleSyncResult).map((entry) => ({
        id: entry.id,
        label: entry.label,
        hint: entry.hint,
        disabled: !isConfigured,
        run: () => {
          handleViewChange("week");
          setWeekBookRequest({ worklogIds: entry.worklogIds, token: Date.now() });
        }
      })),
    [handleViewChange, isConfigured, visibleSyncResult]
  );
  const commands = useMemo<CommandPaletteCommand[]>(
    () => [
      {
        id: "log-time",
        label: "Log time…",
        hint: formatShortcut("K", { shift: true }),
        disabled: !isConfigured,
        run: addTimeModalActions.openTrackingShortcut
      },
      { id: "sync-now", label: "Sync now", disabled: !isConfigured || syncState === "syncing", run: handleSync },
      {
        id: "sync-full",
        label: "Full resync (rescan 90 days)",
        disabled: !isConfigured || syncState === "syncing",
        run: handleFullSync
      },
      // Week navigation is invisible from Today/Reports/etc, so these surface the
      // week view alongside the jump rather than silently moving offscreen state.
      {
        id: "go-today",
        label: "Go to current week",
        run: () => {
          handleViewChange("week");
          goToCurrentWeek();
        }
      },
      {
        id: "go-prev-week",
        label: "Go to previous week",
        run: () => {
          handleViewChange("week");
          goToPreviousWeek();
        }
      },
      {
        id: "go-next-week",
        label: "Go to next week",
        run: () => {
          handleViewChange("week");
          goToNextWeek();
        }
      },
      {
        id: "view-summary",
        label: "Switch to Summary",
        hint: weekViewMode === "summary" ? "Current" : undefined,
        run: () => {
          selectWeekViewMode("summary");
          handleViewChange("week");
        }
      },
      {
        id: "view-timeline",
        label: "Switch to Timeline",
        hint: weekViewMode === "timeline" ? "Current" : undefined,
        run: () => {
          selectWeekViewMode("timeline");
          handleViewChange("week");
        }
      },
      ...getVisibleNavViews(hiddenViews).map(({ id, label }, index) => ({
        id: `go-view-${id}`,
        label: `Go to ${label}`,
        hint: formatShortcut(String(index + 1)),
        run: () => handleShellViewChange(id)
      })),
      {
        id: "toggle-theme",
        label: effectiveTheme === "dark" ? "Switch to light theme" : "Switch to dark theme",
        run: toggleTheme
      },
      ...bookCommands
    ],
    [
      addTimeModalActions.openTrackingShortcut,
      bookCommands,
      effectiveTheme,
      goToCurrentWeek,
      goToNextWeek,
      goToPreviousWeek,
      handleShellViewChange,
      handleSync,
      handleViewChange,
      hiddenViews,
      isConfigured,
      selectWeekViewMode,
      syncState,
      toggleTheme,
      weekViewMode
    ]
  );

  if (welcomeFlow.isWelcomeVisible) {
    return (
      <>
      {transferDialog}
      <AppWelcomeScreen
        theme={effectiveTheme}
        initialSettings={settingsDraft}
        isConnected={welcomeFlow.welcomeConnected}
        connectedSettings={settings}
        onConnect={handleWelcomeConnect}
        onEnterApp={welcomeFlow.enterApp}
        onRestoreBackup={dataTransfer.openRestore}
        notifications={snackbars}
        onDismissNotification={dismissSnackbar}
      />
      </>
    );
  }

  return (
    <>
    {transferDialog}
    <AppShellFrame
      isDemo={Boolean(demoScenario)}
      isBooting={isBooting}
      theme={effectiveTheme}
      view={view}
      sidebarCollapsed={sidebarCollapsed}
      onViewChange={handleShellViewChange}
      onToggleSidebarCollapsed={toggleSidebarCollapsed}
      syncLabel={syncLabel}
      syncState={syncState}
      onSync={handleSync}
      canSync={isConfigured}
      hiddenViews={hiddenViews}
      phoneHint={phoneHint.isVisible ? { onOpen: openPhoneSettings, onDismiss: phoneHint.dismiss } : undefined}
      overlays={
        <AppOverlays
          commandPaletteOpen={commandPalette.open}
          commands={commands}
          onCloseCommandPalette={commandPalette.close}
          addModalDate={addModalDate}
          addTimePrefill={addTimePrefill}
          editingWorklog={editingWorklog}
          editingPersonalNote={editingPersonalNote}
          dateOptions={addTimeDateOptions}
          ticketOptions={ticketOptions}
          timelineWorklogs={Object.values(visibleSyncResult?.daySummaries ?? {}).flatMap((bucket) => bucket.worklogs)}
          timelinePersonalNotes={personalNotes}
          timelineRecurringEntries={weekState.days.flatMap((day) => day.recurringEntries)}
          isConfigured={isConfigured}
          isLogging={isLogging}
          isDeletingWorklog={isDeletingWorklog}
          dailyTargetHours={weekState.dailyTargetHours}
          logError={logError}
          onCloseAddTime={addTimeModalActions.closeAddTime}
          onCloseEditingWorklog={addTimeModalActions.closeEditingWorklog}
          onCloseEditingPersonalNote={addTimeModalActions.closeEditingPersonalNote}
          onAddWorklog={handleAddWorklog}
          onUpdateWorklog={handleUpdateWorklog}
          onDeleteWorklog={handleDeleteWorklog}
          onCopyWorklogToAnotherDay={addTimeModalActions.openCopyFromWorklog}
          onSearchTickets={searchTickets}
          onAddPersonalNote={handleAddPersonalNote}
          onUpdatePersonalNote={handleUpdatePersonalNote}
          onDeletePersonalNote={handleDeletePersonalNote}
          getRecurringCandidates={recurringCandidatesForDate}
          onLogRecurring={handleConfirmRecurring}
          ticketDetailsDialog={
            ticketDetails.issueKey
              ? {
                  issueKey: ticketDetails.issueKey,
                  details: ticketDetails.details,
                  localDetails: ticketDetails.localDetails,
                  weekLoggedSeconds: ticketDetails.weekLoggedSeconds,
                  weekWorklogCount: ticketDetails.weekWorklogCount,
                  weekRangeLabel: weekState.weekRangeLabel,
                  isLoading: ticketDetails.isLoading,
                  error: ticketDetails.error,
                  onOpenInCursor: ticketDetails.openInCursor
                }
              : undefined
          }
          onCloseTicketDetails={ticketDetails.closeTicketDetails}
          releaseNotesDialogInfo={releaseNotesDialogInfo}
          onCloseReleaseNotes={closeReleaseNotes}
          onDownloadUpdate={downloadCurrentUpdate}
          onOpenReleasePage={openReleasePage}
          releaseHistory={releaseHistory}
          isLoadingReleaseHistory={isLoadingReleaseHistory}
          releaseHistoryError={releaseHistoryError}
          onSelectReleaseNotesVersion={selectReleaseNotesVersion}
          onRefreshReleaseHistory={refreshReleaseHistory}
          whatsNewCard={
            whatsNew.isCardOpen && whatsNew.release
              ? { release: whatsNew.release, onClose: whatsNew.closeCard, onShowAll: whatsNew.openAll }
              : undefined
          }
          whatsNewDialog={
            whatsNew.isDialogOpen
              ? {
                  releases: whatsNew.releases,
                  onClose: whatsNew.closeAll,
                  onShowReleaseNotes: showFullReleaseNotes
                }
              : undefined
          }
          notifications={snackbars}
          onDismissNotification={dismissSnackbar}
        />
      }
    >
      <AppMainView
        view={view}
        reportTab={reportTab}
        onReportTabChange={setReportTab}
        reviewTab={reviewTab}
        onReviewTabChange={setReviewTab}
        onOpenReviewReport={openReviewEffort}
        isDemo={isDemo}
        isBooting={isBooting}
        viewMode={weekViewMode}
        onViewModeChange={selectWeekViewMode}
        onOpenCommandPalette={commandPalette.toggle}
        currentDate={currentDate}
        ticketOptions={ticketOptions}
        todayWorklogs={todayWorklogs}
        todaySignals={todaySignals}
        todayPersonalNotes={todayPersonalNotes}
        todayRecurringEntries={todayRecurringEntries}
        todayPendingRecurring={todayPendingRecurring}
        issueUrlsByKey={issueUrlsByKey}
        issueTypesByKey={issueTypesByKey}
        todayTrackedHours={todayTrackedHours}
        todayDailyTargetHours={todaySummary?.targetHours ?? 0}
        handleResizePersonalNote={handleResizePersonalNote}
        touchedNotLogged={touchedNotLogged}
        recapDaySummary={recapDaySummary}
        settings={settings}
        settingsDraft={settingsDraft}
        isSettingsDirty={isSettingsDirty}
        weekState={weekState}
        reportsWeekStates={reportsWeekStates}
        personalNotes={personalNotes}
        syncResult={projectedSyncResult}
        jiraActivityResult={jiraActivityResult}
        monthState={monthState}
        visibleBitbucketReviewResult={visibleBitbucketReviewResult}
        tickets={ticketViewTickets}
        ticketFilters={ticketFilters}
        setTicketFilters={setTicketFilters}
        favoriteKeys={favoriteKeys}
        hoursByKey={hoursByKey}
        dockTickets={dockTickets}
        activeTicketCount={activeTicketCount}
        reviewTargetMode={reviewTargetMode}
        isConfigured={isConfigured}
        isBitbucketReady={isBitbucketReady}
        isSyncing={isSyncing}
        isSyncingReviews={isSyncingReviews}
        isLogging={isLogging}
        isLoggingReview={isLoggingReview}
        ticketsLoading={ticketsLoading}
        ticketsError={ticketsError}
        isTesting={isTesting}
        isTestingBitbucket={isTestingBitbucket}
        themeControls={themeControls}
        updateInfo={updateInfo}
        isCheckingUpdates={isCheckingUpdates}
        recurringEvents={recurringEvents}
        recurringOccurrences={recurringOccurrences}
        allocationSkippedDates={allocationSkippedDates}
        worklogAllocationPreferences={worklogAllocationPreferences}
        isImportingPersonalNotes={isImportingPersonalNotes}
        handleAddWorklog={handleAddWorklog}
        handleAddWorklogs={handleAddWorklogs}
        weekBookRequest={weekBookRequest}
        handleMoveWorklog={handleMoveWorklog}
        handleMoveRecurring={handleMoveRecurring}
        handleSync={handleSync}
        goToPreviousWeek={goToPreviousWeek}
        goToCurrentWeek={goToCurrentWeek}
        goToNextWeek={goToNextWeek}
        goToPreviousMonth={goToPreviousMonth}
        goToCurrentMonth={goToCurrentMonth}
        goToNextMonth={goToNextMonth}
        openWeekFromMonth={openWeekFromMonth}
        handleReviewSync={handleReviewSync}
        handleLogReviewSessions={handleLogReviewSessions}
        setReviewTargetMode={setReviewTargetMode}
        toggleFavorite={toggleFavorite}
        handleLogTicket={handleLogTicket}
        setSettingsDraft={settingsAutosave.editDraft}
        handleTestConnection={handleTestConnection}
        handleTestBitbucketConnection={handleTestBitbucketConnection}
        checkForUpdatesFromSettings={checkForUpdatesFromSettings}
        openWhatsNew={whatsNew.openAll}
        downloadCurrentUpdate={downloadCurrentUpdate}
        installDownloadedUpdate={installDownloadedUpdate}
        openReleasePage={openReleasePage}
        handleExportBackup={dataTransfer.exportBackup}
        handleRestoreBackup={dataTransfer.openRestore}
        dataTransferDisabled={isDemo}
        handleImportPersonalNotes={handleImportPersonalNotes}
        handleSaveRecurringEvent={handleSaveRecurringEvent}
        handleDeleteRecurringEvent={handleDeleteRecurringEvent}
        handleToggleRecurringEvent={handleToggleRecurringEvent}
        openAddTime={addTimeModalActions.openAddTime}
        openEditWorklog={addTimeModalActions.openEditWorklog}
        openEditPersonalNote={addTimeModalActions.openEditPersonalNote}
        handleToggleSkipped={handleToggleSkipped}
        handleConfirmRecurring={handleConfirmRecurring}
        handleSkipRecurring={handleSkipRecurring}
        handleDeleteRecurringOccurrence={handleDeleteRecurringOccurrence}
        openSettings={openAiSettings}
        openTicketDetails={ticketDetails.openTicketDetails}
        settingsSection={settingsSection}
        syncState={syncState}
        syncLabel={syncLabel}
        recapSuccess={showSuccess}
        recapError={showError}
        openRecapCalendar={openRecapCalendar}
        savedRecaps={labs.recap ? savedRecaps : NO_SAVED_RECAPS}
        onOpenWeekRecap={labs.recap ? () => openRecap("week", fromLocalDateKey(weekState.weekKey)) : undefined}
        onOpenMonthRecap={labs.recap ? () => openRecap("month", monthAnchor) : undefined}
        onOpenReportsRecap={labs.recap ? () => openRecap("week", fromLocalDateKey(weekState.weekKey)) : undefined}
        labs={labs}
        handleLabsChange={handleLabsChange}
        hiddenReportTabs={hiddenReportTabs}
        onOpenSavedRecap={openSavedRecap}
        onRecapSaved={(saved) => setSavedRecaps((current) => [saved, ...current.filter((item) => item.id !== saved.id)])}
      />
    </AppShellFrame>
    </>
  );
};
