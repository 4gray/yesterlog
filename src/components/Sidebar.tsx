import { Fragment, type ReactElement } from "react";
import type { AppSyncState } from "../app/useSyncControls";
import { PhoneHint } from "./PhoneHint";
import { Tooltip } from "./Tooltip";
import {
  Calendar,
  CalendarDays,
  ChevronsLeft,
  GitPullRequest,
  History,
  LineChart,
  Loader2,
  RotateCw,
  Settings,
  Sparkles,
  Sun,
  Tag
} from "lucide-react";

const SYNC_DOT_STATE: Record<AppSyncState, string> = {
  synced: "",
  syncing: "is-syncing",
  stale: "is-stale",
  offline: "is-offline"
};

export type AppView =
  | "today"
  | "week"
  | "month"
  | "recon"
  | "review"
  | "tickets"
  | "reports"
  | "recap"
  | "settings";
export type ReportTab = "summary" | "composition" | "focus" | "trends";
export type ReviewTab = "sessions" | "effort";
export type ThemeMode = "light" | "dark";

export const NO_HIDDEN_VIEWS: ReadonlySet<AppView> = new Set();

const NAV: Array<{ id: Exclude<AppView, "settings">; label: string; Icon: typeof Sun }> = [
  { id: "today", label: "Today", Icon: Sun },
  { id: "week", label: "Week", Icon: Calendar },
  { id: "month", label: "Month", Icon: CalendarDays },
  { id: "recon", label: "Reconstruct", Icon: History },
  { id: "review", label: "Review", Icon: GitPullRequest },
  { id: "tickets", label: "Tickets", Icon: Tag },
  { id: "reports", label: "Reports", Icon: LineChart },
  { id: "recap", label: "Recap", Icon: Sparkles }
];

/**
 * Visible primary-nav views in sidebar order — drives the ⌘1…⌘9 shortcuts.
 * `hiddenViews` holds views switched off in Labs or missing a connection.
 */
export const getVisibleNavViews = (hiddenViews: ReadonlySet<AppView> = NO_HIDDEN_VIEWS) =>
  NAV.filter((item) => !hiddenViews.has(item.id)).map(({ id, label }) => ({ id, label }));

/** Reports sub-pages: time reports only. Estimates is intentionally deferred. */
export const REPORT_TABS: Array<{ id: ReportTab; label: string }> = [
  { id: "summary", label: "Summary" },
  { id: "composition", label: "Composition" },
  { id: "focus", label: "Focus" },
  { id: "trends", label: "Trends" }
];

/** Review sub-pages: everything built on Bitbucket activity. */
export const REVIEW_TABS: Array<{ id: ReviewTab; label: string }> = [
  { id: "sessions", label: "Sessions" },
  { id: "effort", label: "Effort" }
];

interface SidebarProps {
  view: AppView;
  collapsed: boolean;
  onViewChange: (view: AppView) => void;
  onToggleCollapse: () => void;
  syncLabel: string;
  syncState: AppSyncState;
  /** Starts a sync from the status row. Omitted where syncing is impossible (welcome, tests). */
  onSync?: () => void;
  /** Jira is connected, so a sync can run. */
  canSync?: boolean;
  hiddenViews?: ReadonlySet<AppView>;
  /** Set while the hint about the phone app should show. */
  phoneHint?: { onOpen: () => void; onDismiss: () => void };
}

export const Sidebar = ({
  view,
  collapsed,
  onViewChange,
  onToggleCollapse,
  syncLabel,
  syncState,
  onSync,
  canSync = false,
  hiddenViews = NO_HIDDEN_VIEWS,
  phoneHint
}: SidebarProps) => {
  const isSyncing = syncState === "syncing";
  const syncTitle = canSync ? "Sync now" : "Connect Jira in settings to sync";
  const visibleNav = NAV.filter((item) => !hiddenViews.has(item.id));

  // Icon-only rail: labels are invisible, so each control gets a side tooltip.
  const withRailTip = (node: ReactElement, text: string) =>
    collapsed ? (
      <Tooltip text={text} placement="right">
        {node}
      </Tooltip>
    ) : (
      node
    );

  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`} aria-label="Primary">
      <nav className="sb-nav">
        {visibleNav.map(({ id, label, Icon }, index) => (
          <Fragment key={id}>
            {withRailTip(
              <button
                type="button"
                className={`nav-item ${view === id ? "active" : ""}`}
                aria-current={view === id ? "page" : undefined}
                // Explicit name: the visual label is display:none in the mobile
                // layout, which would otherwise leave the button nameless.
                aria-label={label}
                onClick={() => onViewChange(id)}
              >
                <Icon size={16} />
                <span className="nav-label">{label}</span>
                {index < 9 && (
                  <span className="nav-key" aria-hidden="true">
                    {index + 1}
                  </span>
                )}
              </button>,
              label
            )}
          </Fragment>
        ))}
      </nav>

      <div className="sb-spacer" />

      {phoneHint && <PhoneHint collapsed={collapsed} {...phoneHint} />}

      {withRailTip(
        <button
          type="button"
          className={`nav-item ${view === "settings" ? "active" : ""}`}
          aria-label="Settings"
          onClick={() => onViewChange("settings")}
        >
          <Settings size={16} />
          <span className="nav-label">Settings</span>
        </button>,
        "Settings"
      )}

      {withRailTip(
        <button type="button" className="nav-item sb-collapse" onClick={onToggleCollapse}>
          <ChevronsLeft className="collapse-ic" size={16} />
          <span className="nav-label">Collapse</span>
        </button>,
        "Expand sidebar"
      )}

      {withRailTip(
        <button
          type="button"
          className="sb-synced"
          onClick={onSync}
          disabled={!onSync || !canSync || isSyncing}
          title={collapsed ? undefined : syncTitle}
          aria-label={`${syncTitle} · ${syncLabel.toLowerCase()}`}
        >
          <span className="sb-sync-icon">
            {isSyncing ? <Loader2 className="spin" size={14} /> : <RotateCw size={14} strokeWidth={2} />}
            <span className={`sb-dot ${SYNC_DOT_STATE[syncState]}`} />
          </span>
          <span className="nav-label sb-synced-label">{syncLabel}</span>
        </button>,
        syncTitle
      )}
    </aside>
  );
};
