import type { ComponentProps } from "react";
import { SettingsView } from "../components/SettingsView";

type SettingsViewProps = ComponentProps<typeof SettingsView>;

export interface AppSettingsRouteProps {
  initialSection?: SettingsViewProps["initialSection"];
  settingsDraft: SettingsViewProps["draft"];
  setSettingsDraft: SettingsViewProps["onDraftChange"];
  isDirty: SettingsViewProps["isDirty"];
  handleSaveSettings: SettingsViewProps["onSave"];
  handleTestConnection: SettingsViewProps["onTestConnection"];
  handleTestBitbucketConnection: SettingsViewProps["onTestBitbucketConnection"];
  isTesting: SettingsViewProps["isTesting"];
  isTestingBitbucket: SettingsViewProps["isTestingBitbucket"];
  effectiveTheme: SettingsViewProps["effectiveTheme"];
  selectTheme: SettingsViewProps["onSelectTheme"];
  updateInfo: SettingsViewProps["updateInfo"];
  isCheckingUpdates: SettingsViewProps["isCheckingUpdates"];
  checkForUpdatesFromSettings: SettingsViewProps["onCheckForUpdates"];
  openCurrentReleaseNotes: SettingsViewProps["onShowReleaseNotes"];
  downloadCurrentUpdate: SettingsViewProps["onDownloadUpdate"];
  installDownloadedUpdate: SettingsViewProps["onInstallUpdate"];
  openReleasePage: SettingsViewProps["onOpenReleasePage"];
  handleExportBackup: SettingsViewProps["onExportBackup"];
  handleRestoreBackup: SettingsViewProps["onRestoreBackup"];
  dataTransferDisabled: boolean;
  handleImportPersonalNotes: SettingsViewProps["onImportPersonalNotes"];
  isImportingPersonalNotes: SettingsViewProps["isImportingPersonalNotes"];
  recurringEvents: SettingsViewProps["recurringEvents"];
  handleSaveRecurringEvent: SettingsViewProps["onSaveRecurringEvent"];
  handleDeleteRecurringEvent: SettingsViewProps["onDeleteRecurringEvent"];
  handleToggleRecurringEvent: SettingsViewProps["onToggleRecurringEvent"];
  labs: SettingsViewProps["labs"];
  isBitbucketReady: SettingsViewProps["isBitbucketReady"];
  handleLabsChange: SettingsViewProps["onLabsChange"];
}

export const AppSettingsRoute = ({
  initialSection,
  settingsDraft,
  setSettingsDraft,
  isDirty,
  handleSaveSettings,
  handleTestConnection,
  handleTestBitbucketConnection,
  isTesting,
  isTestingBitbucket,
  effectiveTheme,
  selectTheme,
  updateInfo,
  isCheckingUpdates,
  checkForUpdatesFromSettings,
  openCurrentReleaseNotes,
  downloadCurrentUpdate,
  installDownloadedUpdate,
  openReleasePage,
  handleExportBackup,
  handleRestoreBackup,
  dataTransferDisabled,
  handleImportPersonalNotes,
  isImportingPersonalNotes,
  recurringEvents,
  handleSaveRecurringEvent,
  handleDeleteRecurringEvent,
  handleToggleRecurringEvent,
  labs,
  isBitbucketReady,
  handleLabsChange
}: AppSettingsRouteProps) => (
  <SettingsView
    initialSection={initialSection}
    draft={settingsDraft}
    onDraftChange={setSettingsDraft}
    isDirty={isDirty}
    onSave={handleSaveSettings}
    onTestConnection={handleTestConnection}
    onTestBitbucketConnection={handleTestBitbucketConnection}
    isTesting={isTesting}
    isTestingBitbucket={isTestingBitbucket}
    effectiveTheme={effectiveTheme}
    onSelectTheme={selectTheme}
    updateInfo={updateInfo}
    isCheckingUpdates={isCheckingUpdates}
    onCheckForUpdates={checkForUpdatesFromSettings}
    onShowReleaseNotes={openCurrentReleaseNotes}
    onDownloadUpdate={downloadCurrentUpdate}
    onInstallUpdate={installDownloadedUpdate}
    onOpenReleasePage={openReleasePage}
    onExportBackup={handleExportBackup}
    onRestoreBackup={handleRestoreBackup}
    dataTransferDisabled={dataTransferDisabled}
    onImportPersonalNotes={handleImportPersonalNotes}
    isImportingPersonalNotes={isImportingPersonalNotes}
    recurringEvents={recurringEvents}
    onSaveRecurringEvent={handleSaveRecurringEvent}
    onDeleteRecurringEvent={handleDeleteRecurringEvent}
    onToggleRecurringEvent={handleToggleRecurringEvent}
    labs={labs}
    isBitbucketReady={isBitbucketReady}
    onLabsChange={handleLabsChange}
  />
);
