import { useEffect, useRef } from "react";

/** Coming back to the window refreshes data that is at least this old. */
export const RETURN_REFRESH_MS = 2 * 60 * 1000;
/** A visible, idle window refreshes on this cadence; also catches sleep/wake. */
export const IDLE_REFRESH_MS = 10 * 60 * 1000;
const REFRESH_CHECK_MS = 60 * 1000;

const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

interface UseReturnRefreshOptions {
  enabled: boolean;
  /** Epoch ms of the last load, whatever started it. Failed attempts count too. */
  lastLoadedAt: () => number;
  refresh: () => Promise<unknown>;
}

/**
 * Yesterlog stays open for days, while Jira changes elsewhere: in the browser or
 * on another device. Refresh when the user returns to the window or reconnects,
 * and slowly while the window stays visible.
 */
export const useReturnRefresh = ({ enabled, lastLoadedAt, refresh }: UseReturnRefreshOptions) => {
  // Callers rebuild these callbacks often; the listeners and timer must survive that.
  const latestRef = useRef({ lastLoadedAt, refresh });
  useEffect(() => {
    latestRef.current = { lastLoadedAt, refresh };
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const refreshIfOlderThan = (maxAgeMs: number) => {
      if (document.visibilityState === "hidden" || isOffline()) {
        return;
      }
      if (Date.now() - latestRef.current.lastLoadedAt() < maxAgeMs) {
        return;
      }
      void latestRef.current.refresh();
    };
    const onReturn = () => refreshIfOlderThan(RETURN_REFRESH_MS);
    const intervalId = window.setInterval(() => refreshIfOlderThan(IDLE_REFRESH_MS), REFRESH_CHECK_MS);

    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("online", onReturn);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("online", onReturn);
    };
  }, [enabled]);
};
