import { useCallback, useState } from "react";
import { REPORT_TABS, REVIEW_TABS, type ReportTab, type ReviewTab } from "../components/Sidebar";

interface UseTabStateOptions<T extends string> {
  /** Explicit starting tab (e.g. from a demo deep-link). Wins over storage. */
  initialTab?: T;
  /** Persist the last-selected tab across sessions (disabled in demo mode). */
  persist?: boolean;
}

/**
 * Remembers the last-selected sub-page of a tabbed view, mirroring how the app
 * persists other lightweight UI prefs. A stored id that is no longer a valid
 * tab (for example a tab that moved to another view) falls back to `fallback`.
 */
const usePersistedTab = <T extends string>(
  storageKey: string,
  validTabs: readonly T[],
  fallback: T,
  { initialTab, persist = true }: UseTabStateOptions<T>
) => {
  const [tab, setTabState] = useState<T>(() => {
    if (initialTab) return initialTab;
    try {
      const stored = window.localStorage.getItem(storageKey);
      return stored && validTabs.includes(stored as T) ? (stored as T) : fallback;
    } catch {
      return fallback;
    }
  });

  const setTab = useCallback(
    (next: T) => {
      setTabState(next);
      if (persist) {
        try {
          window.localStorage.setItem(storageKey, next);
        } catch {
          /* storage unavailable — keep the in-memory value */
        }
      }
    },
    [persist, storageKey]
  );

  return [tab, setTab] as const;
};

const REPORT_TAB_IDS = REPORT_TABS.map((tab) => tab.id);
const REVIEW_TAB_IDS = REVIEW_TABS.map((tab) => tab.id);

/** Reports sub-page; selecting Reports keeps whatever tab was last open. */
export const useReportTabState = (options: UseTabStateOptions<ReportTab> = {}) => {
  const [reportTab, setReportTab] = usePersistedTab("yesterlog.reportTab", REPORT_TAB_IDS, "summary", options);
  return { reportTab, setReportTab };
};

/** Review sub-page; selecting Review keeps whatever tab was last open. */
export const useReviewTabState = (options: UseTabStateOptions<ReviewTab> = {}) => {
  const [reviewTab, setReviewTab] = usePersistedTab("yesterlog.reviewTab", REVIEW_TAB_IDS, "sessions", options);
  return { reviewTab, setReviewTab };
};
