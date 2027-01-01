import { useMemo } from "react";
import type {
  AppSettings,
  DayTrackingSummary,
  JiraTicket,
  JiraWorklog,
  PendingRecurringOccurrence,
  PersonalNote,
  RecurringEntry
} from "../../shared/types";
import type { RecurringConfirmPayload, RecurringMovePatch } from "../app/useRecurringActions";
import { formatClock, formatDuration, formatHours } from "../utils/date";
import { activitySegments } from "../domain/activity";
import { getWorklogDisplaySeconds } from "../domain/worklogAllocation";
import {
  buildCommittedItems,
  buildPendingRecurringItems,
  clockTimeToMinutes,
  minutesFromMidnight,
  startedISOForMinute
} from "../domain/dayCalendar";
import { buildDaySuggestions } from "../domain/daySuggestions";
import type { ReconstructSignal } from "../domain/reconstruct";
import { DayRing } from "./DayRing";
import { RecapCard } from "./RecapCard";
import { TimeSplit } from "./TimeSplit";
import { TicketKeyLink } from "./TicketKeyLink";
import { useTicketPreview } from "./TicketPreview";
import { DayCalendar } from "./DayCalendar";
import { EmptyState } from "./EmptyState";
import { CONFIDENCE_LABEL, ghostPrefill } from "./ghostPrefill";
import type { AddTimePrefill } from "./AddTimeModal";
import { ActiveWorkDock } from "./ActiveWorkDock";
import { useActiveWorkDock } from "./useActiveWorkDock";
import { APP_LOCALE } from "../utils/locale";

interface TodayViewProps {
  date: Date;
  /** Loaded tickets — used to hydrate a ghost's ticket on promote. */
  ticketOptions: JiraTicket[];
  todayWorklogs: JiraWorklog[];
  /** Detected-but-unlogged activity for the calendar ghost layer. */
  detectedSignals: ReconstructSignal[];
  personalNotes: PersonalNote[];
  /** Today's confirmed recurring rituals — rendered as committed calendar blocks. */
  recurringEntries: RecurringEntry[];
  /** Today's scheduled-but-unconfirmed rituals — rendered as confirm/skip suggestion blocks. */
  pendingRecurring: PendingRecurringOccurrence[];
  todayTrackedHours: number;
  dailyTargetHours: number;
  touchedNotLogged: JiraTicket[];
  dockTickets?: JiraTicket[];
  activeTicketCount?: number;
  onResizePersonalNote?: (
    note: PersonalNote,
    patch: { startedISO: string; timeSpentSeconds: number }
  ) => Promise<boolean>;
  /** Previous working day's summary, for the rail recap card. */
  recapDaySummary?: DayTrackingSummary;
  /** App settings — the recap card reads the optional AI-polish config. */
  settings: AppSettings;
  reminderTime: string;
  remindersEnabled: boolean;
  /** Open the Add-Time popup, prefilled (empty-slot time, a rail ticket, or a ghost). */
  onCreateAt: (prefill: AddTimePrefill) => void;
  /** Commit a calendar drag move/resize to an existing worklog (optimistic). */
  onMoveWorklog: (worklog: JiraWorklog, patch: { startedISO: string; timeSpentSeconds: number }) => Promise<boolean>;
  /** Commit a local per-day move/resize of a confirmed recurring event. */
  onMoveRecurring: (entry: RecurringEntry, patch: RecurringMovePatch) => Promise<boolean>;
  /** Confirm a pending recurring ritual from the calendar (defaults, like the Week card). */
  onConfirmRecurring: (payload: RecurringConfirmPayload) => Promise<boolean> | void;
  /** Skip a pending recurring ritual for the day. */
  onSkipRecurring: (eventId: string, dateKey: string) => Promise<boolean> | void;
  onEditWorklog: (worklog: JiraWorklog) => void;
  onEditPersonalNote: (note: PersonalNote) => void;
}

const pad = (value: number) => String(value).padStart(2, "0");

export const TodayView = ({
  date,
  ticketOptions,
  todayWorklogs,
  detectedSignals,
  personalNotes,
  recurringEntries,
  pendingRecurring,
  todayTrackedHours,
  dailyTargetHours,
  touchedNotLogged,
  dockTickets = [],
  activeTicketCount,
  onResizePersonalNote,
  recapDaySummary,
  settings,
  reminderTime,
  remindersEnabled,
  onCreateAt,
  onMoveWorklog,
  onMoveRecurring,
  onConfirmRecurring,
  onSkipRecurring,
  onEditWorklog,
  onEditPersonalNote
}: TodayViewProps) => {
  // Memoized so the ghosts array keeps its identity across unrelated re-renders — a fresh
  // array would defeat DayCalendar's `layoutColumns` memo keyed on it.
  const cardProps = useTicketPreview();
  const nowMin = Math.floor(minutesFromMidnight(date) / 5) * 5;
  const suggestionsEnabled = settings.suggestionsEnabled ?? true;
  const ghosts = useMemo(
    () =>
      suggestionsEnabled
        ? buildDaySuggestions(
            detectedSignals,
            todayWorklogs,
            [
              ...buildCommittedItems(todayWorklogs, personalNotes, recurringEntries),
              ...buildPendingRecurringItems(pendingRecurring)
            ],
            nowMin
          )
        : [],
    [detectedSignals, nowMin, pendingRecurring, personalNotes, recurringEntries, suggestionsEnabled, todayWorklogs]
  );

  const unplaced = ghosts.filter((item) => item.hasNoFreeSlot);

  const promoteGhost = (signal: ReconstructSignal, startedISO: string) =>
    onCreateAt(ghostPrefill(signal, startedISO, ticketOptions));
  // Stable across renders (keyed on the incoming date) so DayCalendar's date-derived
  // callbacks don't churn.
  const todayDate = useMemo(() => new Date(date), [date]);
  const remainingHours = Math.max(dailyTargetHours - todayTrackedHours, 0);
  const meterPct = dailyTargetHours > 0 ? Math.min((todayTrackedHours / dailyTargetHours) * 100, 100) : 0;
  // Round total minutes first so 7.995h reads 8h00m, never 7h60m.
  const trackedTotalMinutes = Math.round(todayTrackedHours * 60);
  const trackedH = Math.floor(trackedTotalMinutes / 60);
  const trackedM = trackedTotalMinutes % 60;
  const { open: dockOpen, shownCount: dockShown, toggleOpen: toggleDock, loadMore: loadMoreDock } = useActiveWorkDock(
    dockTickets.length
  );

  // The day's three rings. Tickets come from worklogs; notes split by category
  // (meeting-tagged ones join the recurring rituals in Meetings, the rest are
  // firefighting); recurring meetings are the tracked remainder on top.
  const ticketSeconds = todayWorklogs.reduce((sum, worklog) => sum + getWorklogDisplaySeconds(worklog), 0);
  const meetingNoteSeconds = personalNotes.reduce(
    (sum, note) => sum + (note.category === "meeting" ? note.timeSpentSeconds : 0),
    0
  );
  const fireSeconds = personalNotes.reduce(
    (sum, note) => sum + (note.category === "meeting" ? 0 : note.timeSpentSeconds),
    0
  );
  const recurringSeconds = Math.max(0, todayTrackedHours * 3600 - ticketSeconds - meetingNoteSeconds - fireSeconds);
  const meetingSeconds = recurringSeconds + meetingNoteSeconds;
  const ringSegments = activitySegments({ ticket: ticketSeconds, meeting: meetingSeconds, fire: fireSeconds });

  // Billable (Jira worklogs) vs local (meetings + firefighting) — what's
  // official versus what still needs to land in Jira.
  const billableHours = ticketSeconds / 3600;
  const localHours = Math.max(todayTrackedHours - billableHours, 0);

  return (
    <div className="view today-view">
      <div className="today-header">
        <div className="week-headline">
          <DayRing
            className="day-ring--hero"
            segments={ringSegments}
            targetHours={dailyTargetHours}
            size={44}
            stroke={6}
            ariaLabel={`${Math.round(meterPct)} percent of daily target`}
          >
            <span className="day-ring-num">{todayDate.getDate()}</span>
          </DayRing>
          <div>
            <h1 className="today-title">
              {new Intl.DateTimeFormat(APP_LOCALE, { weekday: "long" }).format(todayDate)}
              <span className="today-title-date">
                {new Intl.DateTimeFormat(APP_LOCALE, { day: "numeric", month: "long" }).format(todayDate)}
              </span>
            </h1>
            <div className="today-figure-row">
              <div className="big-figure">
                {trackedH}
                <span className="unit">h</span>
                {pad(trackedM)}
                <span className="unit">m</span>
              </div>
              <div className="today-meta">
                <div className="today-meta-label">of {formatHours(dailyTargetHours)}</div>
                <div className="meter-text">{formatClock(remainingHours * 3600)} left</div>
              </div>
            </div>
            {todayTrackedHours > 0.01 && (
              <TimeSplit
                billableHours={billableHours}
                localHours={localHours}
                size="lg"
                className="today-split"
              />
            )}
          </div>
        </div>
        <div className="ring-legend today-ring-legend">
          {ringSegments.map((segment) => (
            <span key={segment.key} className={`ring-legend-item${segment.hours <= 0 ? " is-zero" : ""}`}>
              <span className="ring-legend-dot" style={{ background: segment.color }} />
              {segment.label}
              <span className="ring-legend-hours">{formatDuration(segment.hours)}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="today-body">
        <DayCalendar
          date={todayDate}
          now={todayDate}
          worklogs={todayWorklogs}
          notes={personalNotes}
          recurring={recurringEntries}
          pending={pendingRecurring}
          ghosts={ghosts}
          initialFocusMin={clockTimeToMinutes(settings.timelineFocusTime)}
          centerOnNow={settings.timelineCenterOnNow ?? true}
          onCreateAt={onCreateAt}
          onMoveWorklog={onMoveWorklog}
          onMoveRecurring={onMoveRecurring}
          onResizePersonalNote={onResizePersonalNote}
          onPromoteGhost={promoteGhost}
          onConfirmRecurring={onConfirmRecurring}
          onSkipRecurring={onSkipRecurring}
          onEditWorklog={onEditWorklog}
          onEditPersonalNote={onEditPersonalNote}
        />

        <aside className="today-rail">
          <RecapCard daySummary={recapDaySummary} settings={settings} />
          {unplaced.length > 0 && (
            <>
              <div className="rail-label">Suggested, no free time</div>
              <div>
                {unplaced.map(({ id, startMin, signal }) => (
                  <div
                    className="touched"
                    key={id}
                    {...cardProps({
                      issueKey: signal!.key || undefined,
                      title: signal!.title,
                      duration: `~${formatClock(signal!.durationMinutes * 60)}`,
                      meta: `Suggested, ${CONFIDENCE_LABEL[signal!.confidence]}`,
                      note: signal!.sub,
                      side: "left"
                    })}
                  >
                    <div className="touched-main">
                      <div className="touched-line">
                        {signal!.key && <span className="touched-key">{signal!.key}</span>}
                        <span className="touched-meta">~{formatClock(signal!.durationMinutes * 60)}</span>
                      </div>
                      <div className="touched-title">{signal!.title}</div>
                    </div>
                    <button
                      type="button"
                      className="touched-add"
                      aria-label={`Log suggestion ${signal!.key || signal!.title}`}
                      onClick={() => promoteGhost(signal!, startedISOForMinute(date, startMin))}
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="rail-label">Touched today, not logged</div>
          <div>
            {touchedNotLogged.length === 0 ? (
              <EmptyState compact title="Everything assigned is logged." />
            ) : (
              touchedNotLogged.slice(0, 4).map((ticket) => (
                <div
                  className="touched"
                  key={ticket.key}
                  {...cardProps({ issueKey: ticket.key, title: ticket.summary, statusName: ticket.statusName, side: "left" })}
                >
                  <div className="touched-main">
                    <div className="touched-line">
                      <TicketKeyLink
                        issueKey={ticket.key}
                        url={ticket.url}
                        issueType={ticket.issueType}
                        epic={ticket.epic}
                        keyClassName={`touched-key ${ticket.projectKey === "YLOG" ? "" : "is-amber"}`}
                      />
                      <span className="touched-meta">{ticket.statusName}</span>
                    </div>
                    <div className="touched-title">{ticket.summary}</div>
                  </div>
                  <button
                    type="button"
                    className="touched-add"
                    aria-label={`Log ${ticket.key}`}
                    onClick={() => onCreateAt({ ticket })}
                  >
                    +
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="reminder-card">
            <div className="reminder-card-label">{remindersEnabled ? `Reminder at ${reminderTime}` : "Reminder off"}</div>
            <div className="reminder-card-copy">
              {remindersEnabled
                ? "Fires only if today is still under target on a working day."
                : "Enable a daily nudge from settings."}
            </div>
          </div>
        </aside>
      </div>

      <ActiveWorkDock
        tickets={dockTickets}
        activeCount={activeTicketCount ?? dockTickets.length}
        open={dockOpen}
        shownCount={dockShown}
        draggingKey={null}
        now={todayDate}
        interaction="select"
        onToggleOpen={toggleDock}
        onLoadMore={loadMoreDock}
        onActivateCard={(ticket) => onCreateAt({ ticket })}
      />
    </div>
  );
};
