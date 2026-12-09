import { useCallback, useEffect, type Dispatch, type SetStateAction } from "react";
import type { JiraTicket } from "../../shared/types";
import type { AppView } from "../components/Sidebar";
import { getMonthAnchor } from "../domain/month";
import { getWeekBounds } from "../domain/week";
import { addDays } from "../utils/date";

interface UseAppNavigationOptions {
  currentDate: Date;
  /** Views switched off in Labs or missing a connection; they redirect to Week. */
  hiddenViews: ReadonlySet<AppView>;
  /** Settings are still loading: hold redirects until the real Labs flags are known. */
  isBooting?: boolean;
  view: AppView;
  setView: Dispatch<SetStateAction<AppView>>;
  setWeekStart: Dispatch<SetStateAction<Date>>;
  setMonthAnchor: Dispatch<SetStateAction<Date>>;
  setSelectedTicket: Dispatch<SetStateAction<JiraTicket | undefined>>;
}

export const useAppNavigation = ({
  currentDate,
  hiddenViews,
  isBooting = false,
  view,
  setView,
  setWeekStart,
  setMonthAnchor,
  setSelectedTicket
}: UseAppNavigationOptions) => {
  useEffect(() => {
    if (!isBooting && hiddenViews.has(view)) {
      setView("week");
    }
  }, [hiddenViews, isBooting, setView, view]);

  const goToWeek = useCallback(
    (date: Date) => {
      setWeekStart(getWeekBounds(date).weekStart);
    },
    [setWeekStart]
  );

  const goToPreviousWeek = useCallback(() => {
    setWeekStart((current) => addDays(current, -7));
  }, [setWeekStart]);

  const goToCurrentWeek = useCallback(() => {
    goToWeek(currentDate);
  }, [currentDate, goToWeek]);

  const goToNextWeek = useCallback(() => {
    setWeekStart((current) => addDays(current, 7));
  }, [setWeekStart]);

  const goToPreviousMonth = useCallback(() => {
    setMonthAnchor((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1));
  }, [setMonthAnchor]);

  const goToNextMonth = useCallback(() => {
    setMonthAnchor((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1));
  }, [setMonthAnchor]);

  const goToCurrentMonth = useCallback(() => {
    setMonthAnchor(getMonthAnchor(currentDate));
  }, [currentDate, setMonthAnchor]);

  const openWeekFromMonth = useCallback(
    (date: Date) => {
      goToWeek(date);
      setView("week");
    },
    [goToWeek, setView]
  );

  const handleViewChange = useCallback(
    (nextView: AppView) => {
      if (nextView === "today" || nextView === "tickets" || nextView === "recon") {
        goToCurrentWeek();
      }
      if (nextView === "month") {
        setMonthAnchor(getMonthAnchor(currentDate));
      }
      setView(nextView);
    },
    [currentDate, goToCurrentWeek, setMonthAnchor, setView]
  );

  const handleLogTicket = useCallback(
    (ticket: JiraTicket) => {
      setSelectedTicket(ticket);
      setView("today");
    },
    [setSelectedTicket, setView]
  );

  return {
    goToWeek,
    goToPreviousWeek,
    goToCurrentWeek,
    goToNextWeek,
    goToPreviousMonth,
    goToCurrentMonth,
    goToNextMonth,
    openWeekFromMonth,
    handleViewChange,
    handleLogTicket
  };
};
