// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppSettings, AppUpdateInfo } from "../../shared/types";
import { AppSettingsRoute, type AppSettingsRouteProps } from "./AppSettingsRoute";
import { DEFAULT_THEME_PREFERENCE } from "../domain/themes";
import { ALL_LABS_ON } from "../domain/labs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { settingsViewProps } = vi.hoisted(() => ({
  settingsViewProps: [] as Record<string, unknown>[]
}));

vi.mock("../components/SettingsView", () => ({
  SettingsView: (props: Record<string, unknown>) => {
    settingsViewProps.push(props);
    return (
      <section
        data-testid="settings-view"
        data-theme={String((props.themeControls as { activeThemeId: string }).activeThemeId)}
        data-testing={String(props.isTesting)}
        data-testing-bitbucket={String(props.isTestingBitbucket)}
        data-importing={String(props.isImportingPersonalNotes)}
      >
        <button type="button" onClick={() => (props.onDraftChange as (draft: unknown) => void)({ edited: true })}>
          edit
        </button>
        <button type="button" onClick={() => (props.themeControls as { choose: (id: string) => void }).choose("nord")}>
          theme
        </button>
        <button type="button" onClick={() => (props.onExportBackup as () => void)()}>
          export
        </button>
        <button type="button" onClick={() => (props.onImportPersonalNotes as () => void)()}>
          import
        </button>
      </section>
    );
  }
}));

const settingsDraft: AppSettings = {
  jiraBaseUrl: "https://example.atlassian.net",
  jiraEmail: "person@example.com",
  jiraApiToken: "token",
  bitbucketEmail: "person@example.com",
  bitbucketApiToken: "bb-token",
  bitbucketWorkspace: "workspace",
  bitbucketRepositories: "repo",
  bitbucketReviewBucketIssueKey: "REV-1",
  weeklyTargetHours: 32,
  workingDays: [1, 2, 3, 4],
  reminderTime: "17:30",
  remindersEnabled: true,
  aiEnabled: false,
  ollamaEndpoint: "http://localhost:11434",
  ollamaModel: "llama3.1:8b",
};

const updateInfo: AppUpdateInfo = {
  currentVersion: "1.3.2",
  latestVersion: "1.4.0",
  releasePageUrl: "https://github.com/4gray/yesterlog/releases/tag/v1.4.0",
  checkedAt: "2026-06-25T08:00:00.000Z",
  updateAvailable: true
};

const noop = () => undefined;

const baseProps = (): AppSettingsRouteProps => ({
  settingsDraft,
  setSettingsDraft: noop,
  isSaving: false,
  handleTestConnection: noop,
  handleTestBitbucketConnection: noop,
  isTesting: false,
  isTestingBitbucket: false,
  themeControls: { preference: DEFAULT_THEME_PREFERENCE, activeThemeId: "yesterlog-dark", choose: noop, setFollow: noop },
  updateInfo,
  isCheckingUpdates: false,
  checkForUpdatesFromSettings: noop,
  openCurrentReleaseNotes: noop,
  downloadCurrentUpdate: noop,
  installDownloadedUpdate: noop,
  openReleasePage: noop,
  handleExportBackup: noop,
  handleRestoreBackup: noop,
  dataTransferDisabled: false,
  handleImportPersonalNotes: noop,
  isImportingPersonalNotes: false,
  recurringEvents: [],
  handleSaveRecurringEvent: noop,
  handleDeleteRecurringEvent: noop,
  handleToggleRecurringEvent: noop,
  labs: ALL_LABS_ON,
  isBitbucketReady: false,
  handleLabsChange: noop
});

let container: HTMLDivElement;
let root: Root;

const renderRoute = (props: Partial<AppSettingsRouteProps> = {}) => {
  act(() => {
    root.render(<AppSettingsRoute {...baseProps()} {...props} />);
  });
};

beforeEach(() => {
  settingsViewProps.length = 0;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("AppSettingsRoute", () => {
  it("maps app-level settings state to SettingsView props", () => {
    renderRoute({ isTesting: true, isTestingBitbucket: true, isImportingPersonalNotes: true });

    const rendered = container.querySelector("[data-testid='settings-view']");
    expect(rendered?.getAttribute("data-theme")).toBe("yesterlog-dark");
    expect(settingsViewProps[0]?.dataTransferDisabled).toBe(false);
    expect(rendered?.getAttribute("data-testing")).toBe("true");
    expect(rendered?.getAttribute("data-testing-bitbucket")).toBe("true");
    expect(rendered?.getAttribute("data-importing")).toBe("true");
    expect(settingsViewProps[0]?.draft).toBe(settingsDraft);
    expect(settingsViewProps[0]?.updateInfo).toBe(updateInfo);
  });

  it("passes SettingsView actions through unchanged", () => {
    const setSettingsDraft = vi.fn();
    const choose = vi.fn();
    const handleExportBackup = vi.fn();
    const handleImportPersonalNotes = vi.fn();
    renderRoute({
      setSettingsDraft,
      themeControls: { preference: DEFAULT_THEME_PREFERENCE, activeThemeId: "yesterlog-dark", choose, setFollow: vi.fn() },
      handleExportBackup,
      handleImportPersonalNotes
    });

    act(() => {
      container.querySelectorAll("button")[0]?.click();
      container.querySelectorAll("button")[1]?.click();
      container.querySelectorAll("button")[2]?.click();
      container.querySelectorAll("button")[3]?.click();
    });

    expect(setSettingsDraft).toHaveBeenCalledWith({ edited: true });
    expect(choose).toHaveBeenCalledWith("nord");
    expect(handleExportBackup).toHaveBeenCalledTimes(1);
    expect(handleImportPersonalNotes).toHaveBeenCalledTimes(1);
  });
});
