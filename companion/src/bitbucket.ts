import { signal } from "nsh";
import { syncBitbucketReviewSessions } from "../../electron/bitbucket";
import type { PhoneBitbucket } from "../../shared/phonePairing";
import type { AppSettings, BitbucketReviewSyncResult } from "../../shared/types";
import { toLocalDateKey } from "../../src/utils/date";

/** Jira's suggestions do not wait longer than this; what arrives later is used by the next refresh. */
const WAIT_MS = 12_000;

export const isComplete = (access?: Partial<PhoneBitbucket>): access is PhoneBitbucket =>
  Boolean(access?.email?.trim() && access.token?.trim() && access.workspace?.trim() && access.repositories?.trim());

const explain = (error: unknown) => {
  const status = (error as { status?: number }).status;
  if (status === 401 || status === 403) return "Bitbucket did not accept the token. Check it on your computer, then scan the code again.";
  if (status === 404) return "A repository was not found. Check the list on your computer, then scan the code again.";
  if (status === 429) return "Bitbucket's hourly limit is used up. Try again later.";
  return "Bitbucket did not answer.";
};

/** The desktop's Bitbucket client for a few days. It fails on its own: Jira works without it. */
export const createBitbucket = (access: PhoneBitbucket, jiraSettings: AppSettings) => {
  const settings: AppSettings = {
    ...jiraSettings,
    bitbucketEmail: access.email.trim(),
    bitbucketApiToken: access.token.trim(),
    bitbucketWorkspace: access.workspace.trim(),
    bitbucketRepositories: access.repositories
  };
  const problem = signal("");
  let last: BitbucketReviewSyncResult | undefined;
  let running: Promise<void> | undefined;

  const sync = async (from: Date, until: Date) => {
    try {
      last = await syncBitbucketReviewSessions({
        settings,
        weekKey: toLocalDateKey(from),
        weekStartISO: from.toISOString(),
        weekEndExclusiveISO: until.toISOString()
      });
      problem.set("");
    } catch (error) {
      problem.set(explain(error));
    } finally {
      running = undefined;
    }
  };

  return {
    workspace: settings.bitbucketWorkspace,
    problem,
    /** Commits and reviews between two moments, or the last ones known when Bitbucket is slow or refuses. */
    async read(from: Date, until: Date) {
      running ??= sync(from, until);
      await Promise.race([running, new Promise((resolve) => setTimeout(resolve, WAIT_MS))]);
      return last;
    }
  };
};
