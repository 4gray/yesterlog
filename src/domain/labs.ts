import type { AppSettings, LabsFeature, LabsSettings } from "../../shared/types";

/**
 * Labs: optional features around the core job (see the week, log the missing
 * time). Turning one off hides its view and entry points; its local data stays.
 */
export interface LabsFeatureMeta {
  id: LabsFeature;
  label: string;
  description: string;
  /** Also needs a Bitbucket connection before anything shows up. */
  needsBitbucket?: boolean;
}

export const LABS_FEATURES: LabsFeatureMeta[] = [
  {
    id: "reconstruct",
    label: "Day reconstruction",
    description: "Rebuild a forgotten day from commits, PR reviews and the worklogs already in Jira."
  },
  {
    id: "codeReview",
    label: "Code review time",
    description: "Log PR review sessions and see Code review and PR analytics reports.",
    needsBitbucket: true
  },
  {
    id: "notes",
    label: "Notes",
    description: "Local notes and to-dos per ticket. Never synced to Jira."
  },
  {
    id: "recap",
    label: "Recap",
    description: "Turn logged weeks into a performance review, manager update, CV bullets or changelog."
  },
  {
    id: "insightReports",
    label: "Focus & composition reports",
    description: "Deep-work share, context switches, and meetings versus ticket work."
  }
];

/** Every feature on: settings saved before Labs existed, old backups, the demo. */
export const ALL_LABS_ON: LabsSettings = {
  reconstruct: true,
  codeReview: true,
  notes: true,
  recap: true,
  insightReports: true
};

/** A fresh install starts focused on time logging. */
export const DEFAULT_LABS: LabsSettings = {
  reconstruct: true,
  codeReview: true,
  notes: false,
  recap: false,
  insightReports: false
};

export const resolveLabs = (settings: Pick<AppSettings, "labs">): LabsSettings =>
  settings.labs ? { ...ALL_LABS_ON, ...settings.labs } : ALL_LABS_ON;

type GatedView = "recon" | "review" | "notes" | "recap";
type GatedReportTab = "composition" | "focus" | "reviews" | "pr-analytics";

/** Whether a sidebar view is available with these Labs flags and connections. */
export const isViewEnabled = (view: string, labs: LabsSettings, isBitbucketReady: boolean) => {
  switch (view as GatedView) {
    case "recon":
      return labs.reconstruct;
    case "review":
      return labs.codeReview && isBitbucketReady;
    case "notes":
      return labs.notes;
    case "recap":
      return labs.recap;
    default:
      return true;
  }
};

/** Whether a Reports tab is available with these Labs flags and connections. */
export const isReportTabEnabled = (tab: string, labs: LabsSettings, isBitbucketReady: boolean) => {
  switch (tab as GatedReportTab) {
    case "composition":
    case "focus":
      return labs.insightReports;
    case "reviews":
    case "pr-analytics":
      return labs.codeReview && isBitbucketReady;
    default:
      return true;
  }
};
