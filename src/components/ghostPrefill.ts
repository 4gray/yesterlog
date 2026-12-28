import type { JiraTicket } from "../../shared/types";
import type { ReconstructConfidence, ReconstructSignal } from "../domain/reconstruct";
import type { AddTimePrefill } from "./AddTimeModal";

export const CONFIDENCE_LABEL: Record<ReconstructConfidence, string> = {
  high: "high confidence",
  med: "medium confidence",
  low: "low confidence"
};

/** Add Time prefill for accepting one detected-activity suggestion. */
export const ghostPrefill = (
  signal: ReconstructSignal,
  startedISO: string,
  ticketOptions: JiraTicket[]
): AddTimePrefill => ({
  // Prefer the fully-hydrated ticket if it's loaded; otherwise synthesize a minimal one
  // from the signal so the popup preselects the DETECTED ticket, not a stale default.
  ticket:
    signal.key === ""
      ? undefined
      : ticketOptions.find((option) => option.key === signal.key) ?? {
          id: signal.key,
          key: signal.key,
          summary: signal.title,
          projectKey: signal.key.split("-")[0] ?? "",
          projectName: "",
          statusName: "",
          statusCategory: "unknown",
          loggedSecondsTotal: 0,
          url: ""
        },
  startedISO,
  timeSpentSeconds: signal.durationMinutes * 60,
  comment: signal.naiveDescription
});
