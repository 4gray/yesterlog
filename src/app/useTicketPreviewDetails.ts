import { useCallback, useMemo } from "react";
import type { AppSettings } from "../../shared/types";
import { nativeApi } from "../api/native";
import type { TicketPreviewDetails } from "../components/TicketPreview";
import { DEMO_DESCRIPTIONS } from "../demo/descriptions";

const FRESH_MS = 10 * 60 * 1000;

/** Loads a ticket's text for the hover card and keeps it, so passing over a day costs one request per ticket. */
export const useTicketPreviewDetails = (settings: AppSettings, isDemo: boolean) => {
  const { jiraBaseUrl, jiraEmail, jiraApiToken } = settings;
  // A new cache for every Jira account.
  const cache = useMemo(
    () => new Map<string, { at: number; details: Promise<TicketPreviewDetails> }>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jiraBaseUrl, jiraEmail, jiraApiToken]
  );

  return useCallback(
    (issueKey: string): Promise<TicketPreviewDetails | undefined> => {
      if (isDemo) return Promise.resolve({ description: DEMO_DESCRIPTIONS[issueKey] });
      if (!jiraBaseUrl.trim() || !jiraEmail.trim() || !jiraApiToken.trim()) return Promise.resolve(undefined);
      const known = cache.get(issueKey);
      if (known && Date.now() - known.at < FRESH_MS) return known.details;
      const details = nativeApi.fetchJiraIssueDetails({ settings, issueKey, withoutWorklogs: true });
      cache.set(issueKey, { at: Date.now(), details });
      details.catch(() => cache.delete(issueKey));
      return details;
    },
    // Other settings don't change what Jira returns.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cache, isDemo]
  );
};
