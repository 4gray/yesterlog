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
    description: "Log PR review sessions and see weekly review effort under Review.",
    needsBitbucket: true
  },
  {
    id: "reports",
    label: "Reports",
    description: "Weekly and monthly summaries and trends of your logged time."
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
  },
  {
    id: "phone",
    label: "Phone companion",
    description: "Connect the Yesterlog phone app under Settings › Phone. The app is in early testing."
  }
];

/** Every feature on. */
export const ALL_LABS_ON: LabsSettings = {
  reconstruct: true,
  codeReview: true,
  reports: true,
  recap: true,
  insightReports: true,
  phone: true
};

/** A fresh install starts focused on time logging: Today, Week, Month, Reconstruct, Tickets. */
export const DEFAULT_LABS: LabsSettings = {
  reconstruct: true,
  codeReview: false,
  reports: false,
  recap: false,
  insightReports: false,
  phone: false
};

/**
 * Settings saved before Labs existed keep everything they already had. The
 * phone hands out the Jira login, so it stays off until someone turns it on.
 */
export const resolveLabs = (settings: Pick<AppSettings, "labs">): LabsSettings => ({
  ...ALL_LABS_ON,
  phone: false,
  ...settings.labs
});

type GatedView = "recon" | "review" | "reports" | "recap";
type GatedReportTab = "composition" | "focus";

/** Whether a sidebar view is available with these Labs flags and connections. */
export const isViewEnabled = (view: string, labs: LabsSettings, isBitbucketReady: boolean) => {
  switch (view as GatedView) {
    case "recon":
      return labs.reconstruct;
    case "review":
      return labs.codeReview && isBitbucketReady;
    case "reports":
      return labs.reports;
    case "recap":
      return labs.recap;
    default:
      return true;
  }
};

/** Whether a Reports tab is available with these Labs flags. */
export const isReportTabEnabled = (tab: string, labs: LabsSettings) => {
  switch (tab as GatedReportTab) {
    case "composition":
    case "focus":
      return labs.reports && labs.insightReports;
    default:
      return true;
  }
};
