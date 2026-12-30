import { useMemo, type ComponentProps } from "react";
import type { BitbucketReviewSyncResult, JiraActivitySyncResult, JiraTicket } from "../../shared/types";
import { ghostPrefill } from "../components/ghostPrefill";
import { WeekView } from "../components/WeekView";
import {
  buildCommittedItems,
  buildPendingRecurringItems,
  minutesFromMidnight,
  startedISOForMinute
} from "../domain/dayCalendar";
import { buildDaySuggestions } from "../domain/daySuggestions";
import { buildDaySignals } from "../domain/todaySignals";
import { fromLocalDateKey, toLocalDateKey } from "../utils/date";

type WeekViewProps = ComponentProps<typeof WeekView>;

export interface AppWeekRouteProps {
  weekState: WeekViewProps["weekState"];
  syncResult: WeekViewProps["syncResult"];
  reviewResult?: BitbucketReviewSyncResult;
  jiraActivityResult?: JiraActivitySyncResult;
  ticketOptions: JiraTicket[];
  currentDate: Date;
  timelineFocusTime?: WeekViewProps["timelineFocusTime"];
  timelineCenterOnNow?: WeekViewProps["timelineCenterOnNow"];
  suggestionsEnabled?: boolean;
  viewMode: WeekViewProps["viewMode"];
  onViewModeChange: WeekViewProps["onViewModeChange"];
  onOpenCommandPalette: WeekViewProps["onOpenCommandPalette"];
  dockTickets: WeekViewProps["dockTickets"];
  activeTicketCount: WeekViewProps["activeTicketCount"];
  isLogging: WeekViewProps["isLogging"];
  goToPreviousWeek: WeekViewProps["onPreviousWeek"];
  goToCurrentWeek: WeekViewProps["onCurrentWeek"];
  goToNextWeek: WeekViewProps["onNextWeek"];
  openAddTime: WeekViewProps["onAddTime"];
  handleMoveWorklog: WeekViewProps["onMoveWorklog"];
  handleMoveRecurring: WeekViewProps["onMoveRecurring"];
  handleResizePersonalNote?: WeekViewProps["onResizePersonalNote"];
  openEditWorklog: WeekViewProps["onEditWorklog"];
  openEditPersonalNote: WeekViewProps["onEditPersonalNote"];
  handleToggleSkipped: WeekViewProps["onToggleSkipped"];
  handleAddWorklog: NonNullable<WeekViewProps["onDockLog"]>;
  handleAddWorklogs?: WeekViewProps["onDockLogMany"];
  bookRequest?: WeekViewProps["bookRequest"];
  handleConfirmRecurring: WeekViewProps["onConfirmRecurring"];
  handleSkipRecurring: WeekViewProps["onSkipRecurring"];
  handleDeleteRecurringOccurrence: WeekViewProps["onDeleteRecurring"];
  savedRecaps?: WeekViewProps["savedRecaps"];
  onOpenRecap?: WeekViewProps["onOpenRecap"];
  onOpenSavedRecap?: WeekViewProps["onOpenSavedRecap"];
}

export const AppWeekRoute = ({
  weekState,
  syncResult,
  reviewResult,
  jiraActivityResult,
  ticketOptions,
  currentDate,
  timelineFocusTime,
  timelineCenterOnNow,
  suggestionsEnabled = true,
  viewMode,
  onViewModeChange,
  onOpenCommandPalette,
  dockTickets,
  activeTicketCount,
  isLogging,
  goToPreviousWeek,
  goToCurrentWeek,
  goToNextWeek,
  openAddTime,
  handleMoveWorklog,
  handleMoveRecurring,
  handleResizePersonalNote,
  openEditWorklog,
  openEditPersonalNote,
  handleToggleSkipped,
  handleAddWorklog,
  handleAddWorklogs,
  bookRequest,
  handleConfirmRecurring,
  handleSkipRecurring,
  handleDeleteRecurringOccurrence,
  savedRecaps,
  onOpenRecap,
  onOpenSavedRecap
}: AppWeekRouteProps) => {
  const todayKey = toLocalDateKey(currentDate);
  // Suggestions never reach past the present, in steps that spare the memo a run per clock tick.
  const nowMin = Math.floor(minutesFromMidnight(currentDate) / 5) * 5;
  const suggestions = useMemo(
    () =>
      // Without the week's worklogs we can't tell what is already logged, or record what a batch wrote.
      suggestionsEnabled &&
      syncResult ?
      Object.fromEntries(
        weekState.days
          .filter((day) => day.isConfiguredWorkingDay && !day.isSkipped && day.dateKey <= todayKey)
          .map((day) => {
            const worklogs = syncResult.daySummaries[day.dateKey]?.worklogs ?? [];
            return [
              day.dateKey,
              buildDaySuggestions(
                buildDaySignals(day.dateKey, reviewResult, jiraActivityResult),
                worklogs,
                [
                  ...buildCommittedItems(worklogs, day.personalNotes, day.recurringEntries),
                  ...buildPendingRecurringItems(day.pendingRecurring)
                ],
                day.dateKey === todayKey ? nowMin : undefined
              )
            ];
          })
      ) : undefined,
    [jiraActivityResult, nowMin, reviewResult, suggestionsEnabled, syncResult, todayKey, weekState.days]
  );

  return (
    <WeekView
      weekState={weekState}
      syncResult={syncResult}
      suggestions={suggestions}
      onAcceptSuggestion={(date, signal, startedISO) => openAddTime(date, ghostPrefill(signal, startedISO, ticketOptions))}
      onAcceptSuggestions={
        handleAddWorklogs &&
        ((entries) =>
          handleAddWorklogs(
            entries.map(({ dateKey, item }) => {
              const signal = item.signal!;
              const { ticket, comment } = ghostPrefill(signal, "", ticketOptions);
              return {
                issueKey: signal.key,
                ticket: ticket!,
                startedISO: startedISOForMinute(fromLocalDateKey(dateKey), item.startMin),
                timeSpentSeconds: signal.durationMinutes * 60,
                comment
              };
            })
          ))
      }
      currentDate={currentDate}
      timelineFocusTime={timelineFocusTime}
      timelineCenterOnNow={timelineCenterOnNow}
      viewMode={viewMode}
      onViewModeChange={onViewModeChange}
      onOpenCommandPalette={onOpenCommandPalette}
      dockTickets={dockTickets}
      activeTicketCount={activeTicketCount}
      isLogging={isLogging}
      onPreviousWeek={goToPreviousWeek}
      onCurrentWeek={goToCurrentWeek}
      onNextWeek={goToNextWeek}
      onAddTime={openAddTime}
      onMoveWorklog={handleMoveWorklog}
      onMoveRecurring={handleMoveRecurring}
      onResizePersonalNote={handleResizePersonalNote}
      onEditWorklog={openEditWorklog}
      onEditPersonalNote={openEditPersonalNote}
      onToggleSkipped={handleToggleSkipped}
      onDockLog={handleAddWorklog}
      onDockLogMany={handleAddWorklogs}
      bookRequest={bookRequest}
      onConfirmRecurring={handleConfirmRecurring}
      onSkipRecurring={handleSkipRecurring}
      onDeleteRecurring={handleDeleteRecurringOccurrence}
      savedRecaps={savedRecaps}
      onOpenRecap={onOpenRecap}
      onOpenSavedRecap={onOpenSavedRecap}
    />
  );
};
