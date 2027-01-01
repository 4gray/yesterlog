import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import type { AppSettings, AppUpdateInfo } from "../../shared/types";
import { SettingsView } from "./SettingsView";
import { DEFAULT_THEME_PREFERENCE } from "../domain/themes";

const settings: AppSettings = {
  jiraBaseUrl: "https://example.atlassian.net",
  jiraEmail: "dev@example.com",
  jiraApiToken: "jira-token-123",
  bitbucketEmail: "dev@example.com",
  bitbucketApiToken: "bb-token-123",
  bitbucketWorkspace: "team",
  bitbucketRepositories: "explorer-web, explorer-core",
  bitbucketReviewBucketIssueKey: "TEAM-77",
  weeklyTargetHours: 40,
  workingDays: [1, 2, 3, 4, 5],
  timelineFocusTime: "08:00",
  timelineCenterOnNow: true,
  reminderTime: "17:00",
  remindersEnabled: true,
  aiEnabled: false,
  ollamaEndpoint: "http://localhost:11434",
  ollamaModel: "llama3.1:8b",
};

const updateInfo: AppUpdateInfo = {
  currentVersion: "1.0.0",
  latestVersion: "1.1.0",
  releaseName: "v1.1.0",
  releaseNotes: "## Changed\n\n- Added the download button.",
  releasePageUrl: "https://github.com/4gray/yesterlog/releases/tag/v1.1.0",
  downloadUrl: "https://github.com/4gray/yesterlog/releases/download/v1.1.0/Yesterlog-1.1.0-arm64.dmg",
  downloadName: "Yesterlog-1.1.0-arm64.dmg",
  downloadPlatform: "macos",
  checkedAt: "2026-06-22T12:00:00.000Z",
  updateAvailable: true
};

const renderSettings = (overrides: Partial<ComponentProps<typeof SettingsView>> = {}) =>
  renderToStaticMarkup(
    <SettingsView
      draft={settings}
      onDraftChange={() => undefined}
      isSaving={false}
      onTestConnection={() => undefined}
      onTestBitbucketConnection={() => undefined}
      isTesting={false}
      isTestingBitbucket={false}
      themeControls={{ preference: DEFAULT_THEME_PREFERENCE, activeThemeId: "yesterlog-dark", choose: () => undefined, setFollow: () => undefined }}
      updateInfo={updateInfo}
      isCheckingUpdates={false}
      onCheckForUpdates={() => undefined}
      onShowReleaseNotes={() => undefined}
      onDownloadUpdate={() => undefined}
      onInstallUpdate={() => undefined}
      onOpenReleasePage={() => undefined}
      onExportBackup={() => undefined}
      onRestoreBackup={() => undefined}
      dataTransferDisabled={false}
      onImportPersonalNotes={() => undefined}
      isImportingPersonalNotes={false}
      recurringEvents={[]}
      onSaveRecurringEvent={() => undefined}
      onDeleteRecurringEvent={() => undefined}
      onToggleRecurringEvent={() => undefined}
      {...overrides}
    />
  );

describe("SettingsView", () => {
  it("lists every theme and marks the light and dark pair while following the system", () => {
    const markup = renderSettings({
      initialSection: "appearance",
      themeControls: {
        preference: { follow: true, theme: "nord", light: "catppuccin-latte", dark: "catppuccin-mocha" },
        activeThemeId: "catppuccin-mocha",
        choose: () => undefined,
        setFollow: () => undefined
      }
    });

    expect(markup.match(/class="theme-tile( is-selected)?"/g)).toHaveLength(18);
    expect(markup.match(/class="theme-tile is-selected"/g)).toHaveLength(2);
    expect(markup).toContain("Light: Catppuccin Latte · Dark: Catppuccin Mocha");
    expect(markup).toContain('aria-checked="true"');
  });

  it("names the single theme when not following the system", () => {
    const markup = renderSettings({
      initialSection: "appearance",
      themeControls: {
        preference: { follow: false, theme: "nord", light: "yesterlog-light", dark: "yesterlog-dark" },
        activeThemeId: "nord",
        choose: () => undefined,
        setFollow: () => undefined
      }
    });

    expect(markup).toContain("Nord is used everywhere.");
    expect(markup.match(/class="theme-tile is-selected"/g)).toHaveLength(1);
  });

  it("offers full-day timeline framing preferences under Tracking", () => {
    const markup = renderSettings({ initialSection: "tracking" });

    expect(markup).toContain("Day timeline");
    expect(markup).toContain("Default focus time");
    expect(markup).toContain('value="08:00"');
    expect(markup).toContain("Center on the current time");
    expect(markup).toContain('aria-pressed="true"');
  });

  it("keeps the Jira token hidden by default and exposes a visibility toggle", () => {
    const markup = renderSettings();

    expect(markup).toContain("Jira API token");
    expect(markup).toContain("Create token without scopes");
    expect(markup).toContain('type="password"');
    expect(markup).toContain('aria-label="Show Jira API token"');
    expect(markup).toContain("jira-token-123");
  });

  it("renders optional Bitbucket review settings and required scope copy", () => {
    const markup = renderSettings({ initialSection: "bitbucket" });

    expect(markup).toContain("Optional review ledger");
    expect(markup).toContain("Choose Create API token with scopes");
    expect(markup).toContain("Select Bitbucket Cloud as the app.");
    expect(markup).toContain("read:user:bitbucket");
    expect(markup).toContain("read:workspace:bitbucket");
    expect(markup).toContain("read:repository:bitbucket");
    expect(markup).toContain("read:pullrequest:bitbucket");
    expect(markup).toContain("No Write, Admin, or Delete scopes are needed for Review.");
    expect(markup).toContain("Show Bitbucket API token");
    expect(markup).toContain("explorer-web, explorer-core");
    expect(markup).toContain("Test Bitbucket");
  });

  it("renders current and latest app versions", () => {
    const markup = renderSettings({ initialSection: "about" });

    expect(markup).toContain("Version");
    expect(markup).toContain("v1.0.0");
    expect(markup).toContain("v1.1.0");
    expect(markup).toContain("v1.1.0 is available.");
    expect(markup).toContain("GitHub Releases");
    expect(markup).toContain("Current notes");
    expect(markup).toContain("Download");
  });

  it("renders automatic update actions when the package supports in-app installation", () => {
    const markup = renderSettings({
      initialSection: "about",
      updateInfo: {
        ...updateInfo,
        autoUpdate: {
          supported: true,
          phase: "idle",
          platform: "macos"
        }
      }
    });

    expect(markup).toContain("Automatic install is available for this macOS build.");
    expect(markup).toContain("Download update");
  });

  it("renders restart action after an automatic update download finishes", () => {
    const markup = renderSettings({
      initialSection: "about",
      updateInfo: {
        ...updateInfo,
        autoUpdate: {
          supported: true,
          phase: "downloaded",
          platform: "macos",
          progress: {
            percent: 100
          }
        }
      }
    });

    expect(markup).toContain("Update downloaded. Restart to install.");
    expect(markup).toContain("Restart to install");
  });

  it("explains that Snap manages updates without offering another installer", () => {
    const markup = renderSettings({
      initialSection: "about",
      updateInfo: {
        ...updateInfo,
        downloadUrl: undefined,
        downloadName: undefined,
        updateAvailable: false,
        autoUpdate: {
          supported: false,
          phase: "unsupported",
          platform: "linux-snap",
          reason: "Snap installs updates automatically. Run `sudo snap refresh yesterlog` to check for an update now."
        }
      }
    });

    expect(markup).toContain("Updates are managed by Snap.");
    expect(markup).toContain("sudo snap refresh yesterlog");
    expect(markup).toContain("Refresh release notes");
    expect(markup).not.toContain(">Download<");
  });

  it("renders import and export controls in the data panel", () => {
    const markup = renderSettings({ initialSection: "data" });

    expect(markup).toContain("Data");
    expect(markup).toContain("All saved data");
    expect(markup).not.toContain("Current week CSV");
    expect(markup).toContain("Export all data");
    expect(markup).toContain("Restore from backup");
    expect(markup).toContain("Personal notes");
    expect(markup).toContain("Import CSV");
  });

  it("disables full data transfer in demo mode while keeping legacy CSV import available", () => {
    const markup = renderSettings({ initialSection: "data", dataTransferDisabled: true });
    expect(markup).toMatch(/disabled=""[^>]*>[\s\S]*?Export all data/);
    expect(markup).toContain("Full data transfer is unavailable in demo mode.");
    expect(markup).toContain("Import CSV");
  });

  it("renders all seven working-day toggles and protects the last selected day", () => {
    const markup = renderSettings({
      initialSection: "tracking",
      draft: {
        ...settings,
        workingDays: [6]
      }
    });

    for (const label of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
      expect(markup).toContain(label);
    }
    expect(markup).toContain("disabled");
    expect(markup).toContain("aria-pressed=\"true\"");
  });

  it("shows weekend days on recurring events", () => {
    const markup = renderSettings({
      initialSection: "recurring",
      recurringEvents: [
        {
          id: "rec-weekend",
          title: "Weekend support",
          daysOfWeek: [6, 7],
          localTime: "10:00",
          durationMinutes: 60,
          defaultNote: "Weekend coverage",
          active: true,
          createdAt: "2026-06-22T10:00:00.000Z",
          updatedAt: "2026-06-22T10:00:00.000Z"
        }
      ]
    });

    expect(markup).toContain("Weekend support");
    expect(markup).toContain("Sat");
    expect(markup).toContain("Sun");
  });

  it("exposes the optional AI subpage and frames it as not required", () => {
    const markup = renderSettings({ initialSection: "reconstruct" });

    expect(markup).toContain("Ollama, on-device");
    expect(markup).toContain("Optional");
    expect(markup).toContain("Reconstruction works without AI");
    expect(markup).toContain("Use AI for day reconstruction");
    expect(markup).toContain("http://localhost:11434");
    // the provider picker lists all three backends
    expect(markup).toContain("Claude CLI — cloud");
    expect(markup).toContain("Codex CLI — cloud");
    // off by default → activation chain reports inactive
    expect(markup).toContain("AI inactive");
  });

  it("reflects the enabled toggle state in the AI subpage", () => {
    const enabled = { ...settings, aiEnabled: true };
    const markup = renderSettings({ initialSection: "reconstruct", draft: enabled });

    expect(markup).toMatch(/role="switch" aria-checked="true" aria-label="Use AI for day reconstruction" class="switch on is-ai"/);
  });

  it("lists every Labs feature with its current state", () => {
    const markup = renderSettings({
      initialSection: "labs",
      labs: { reconstruct: true, codeReview: true, reports: true, recap: true, insightReports: false, phone: false }
    });

    expect(markup).toContain("Day reconstruction");
    expect(markup).toContain("Code review time");
    expect(markup).toContain("Recap");
    expect(markup).toContain("Focus &amp; composition reports");
    expect(markup).toContain('role="switch" aria-checked="false" aria-label="Focus &amp; composition reports"');
    expect(markup).toContain('role="switch" aria-checked="true" aria-label="Recap"');
    // code review is on but Bitbucket is not connected yet
    expect(markup).toContain("Shows up once Bitbucket is connected.");
    expect(markup).not.toContain("Save settings");
    expect(markup).toContain("Changes save automatically");
  });

  it("offers the Phone section only with the phone companion on", () => {
    const labs = { reconstruct: true, codeReview: true, reports: true, recap: true, insightReports: true };

    expect(renderSettings({ initialSection: "jira", labs: { ...labs, phone: false } })).not.toContain("Phone");
    expect(renderSettings({ initialSection: "jira", labs: { ...labs, phone: true } })).toContain("Phone");
  });

  it("renders sections as flat groups without a rail icon or hint", () => {
    const markup = renderSettings({ initialSection: "jira" });

    expect(markup).not.toContain("settings-rail-icon");
    expect(markup).not.toContain("Cloud sign-in");
    expect(markup).toContain("No Jira admin needed.");
  });
});
