import type { ReactNode } from "react";
import { Sidebar, type AppView, type ThemeMode } from "../components/Sidebar";
import type { AppSyncState } from "./useSyncControls";

export interface AppShellFrameProps {
  children: ReactNode;
  overlays: ReactNode;
  isDemo: boolean;
  isBooting: boolean;
  theme: ThemeMode;
  view: AppView;
  sidebarCollapsed: boolean;
  onViewChange: (view: AppView) => void;
  onToggleSidebarCollapsed: () => void;
  syncLabel: string;
  syncState: AppSyncState;
  hiddenViews?: ReadonlySet<AppView>;
}

export const AppShellFrame = ({
  children,
  overlays,
  isDemo,
  isBooting,
  theme,
  view,
  sidebarCollapsed,
  onViewChange,
  onToggleSidebarCollapsed,
  syncLabel,
  syncState,
  hiddenViews
}: AppShellFrameProps) => (
  <div
    className="app-shell"
    data-demo={isDemo ? "true" : undefined}
    data-screenshot-ready={isBooting ? "false" : "true"}
    data-theme={theme}
    data-view={view}
  >
    <div className="shell-body">
      <Sidebar
        view={view}
        collapsed={sidebarCollapsed}
        onViewChange={onViewChange}
        onToggleCollapse={onToggleSidebarCollapsed}
        syncLabel={syncLabel}
        syncState={syncState}
        hiddenViews={hiddenViews}
      />

      {children}
    </div>

    {overlays}
  </div>
);
