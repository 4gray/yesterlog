import { isNewerReleaseVersion } from "../../shared/releases";

/**
 * What the app tells people about a release, shipped inside the build so it
 * works offline. How to write an entry: `.codex/skills/release/SKILL.md`, step 2c.
 */
export type WhatsNewPictureId = "refreshOnReturn" | "entryPreview" | "loggedStandsOut";

export interface WhatsNewItem {
  /** The benefit, at most 45 characters. */
  title: string;
  /** When it helps or what it saves, at most 110 characters. */
  text: string;
  /** Required for every item of the newest release; older entries may drop theirs. */
  picture?: WhatsNewPictureId;
}

export interface WhatsNewRelease {
  /** The version the items first shipped in, e.g. "4.2.0". */
  version: string;
  /** A few words for the version list. */
  summary: string;
  /** At most three: the card after an update shows exactly these. */
  items: WhatsNewItem[];
  /** Small changes, one plain sentence each. */
  also: string[];
}

/** Newest first. A release with only fixes gets no entry, so no card appears. */
export const WHATS_NEW: WhatsNewRelease[] = [
  {
    version: "4.2.0",
    summary: "Time from elsewhere",
    items: [
      {
        title: "Time you log elsewhere shows up by itself",
        text: "Logged something in Jira? It is there when you come back to Yesterlog. No need to press Sync.",
        picture: "refreshOnReturn"
      },
      {
        title: "See the whole entry at a glance",
        text: "Point at a short entry on the timeline and its full title, time and note open next to it.",
        picture: "entryPreview"
      },
      {
        title: "What you logged stands out",
        text: "On the timeline, suggested time now has a thin dashed outline, so you can tell it from logged time.",
        picture: "loggedStandsOut"
      }
    ],
    also: [
      "The collapsed sidebar has more room, and its icons are bigger.",
      "Today shows ticket titles next to the keys in its lists."
    ]
  },
  {
    version: "4.1.0",
    summary: "A new app icon",
    items: [
      {
        title: "A new app icon, in six versions",
        text: "Five columns for five days, with the hours stacked inside. Pick yours in Settings › Appearance."
      },
      {
        title: "One suggestion per ticket",
        text: "Each ticket gets one readable suggestion, placed near when the work happened."
      }
    ],
    also: ["You can switch time suggestions off in Settings › Tracking."]
  },
  {
    version: "4.0.0",
    summary: "A calm new look",
    items: [
      {
        title: "Your week, already suggested",
        text: "Yesterlog proposes entries from your activity. Log a day or the whole week from one review."
      },
      {
        title: "Drag a ticket onto a day",
        text: "Your active tickets wait at the bottom of the week. Drop one on a day to log time."
      },
      {
        title: "Log time shows your day",
        text: "Move the new entry or pull its edges, and see what the day adds up to."
      }
    ],
    also: ["Sync takes a couple of seconds, because it reads only what changed."]
  }
];

/** "4.2.0" → "4.2"; a patch release keeps its last number. */
export const formatWhatsNewVersion = (version: string) => version.replace(/^(\d+\.\d+)\.0$/, "$1");

/** Entries up to this build, newest first: the next release's entry is written before its version bump. */
export const getReleasedWhatsNew = (appVersion: string, releases: WhatsNewRelease[] = WHATS_NEW) =>
  releases.filter((release) => !isNewerReleaseVersion(release.version, appVersion));

/** True when `release` came after the one the user last saw (or they never saw any). */
export const isUnseenWhatsNew = (release: WhatsNewRelease, seenVersion: string | null) =>
  !seenVersion || isNewerReleaseVersion(release.version, seenVersion);
