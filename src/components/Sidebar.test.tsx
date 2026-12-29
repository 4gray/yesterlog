import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Sidebar, type AppView } from "./Sidebar";

const noop = () => undefined;

const renderSidebar = (showReview: boolean) =>
  renderToStaticMarkup(
    <Sidebar
      view="reports"
      collapsed={false}
      onViewChange={noop}
      onToggleCollapse={noop}
      syncLabel="SYNCED"
      syncState="synced"
      hiddenViews={new Set<AppView>(showReview ? [] : ["review"])}
    />
  );

describe("Sidebar", () => {
  // The Reports sub-tabs moved into ReportsView; the sidebar shows only the
  // primary nav (Review gated on Bitbucket).
  it("shows the Review nav item when Bitbucket is configured", () => {
    expect(renderSidebar(true)).toContain(">Review<");
    expect(renderSidebar(true)).not.toContain("Code review");
  });

  it("hides the Review nav item for Jira-only usage", () => {
    expect(renderSidebar(false)).not.toContain(">Review<");
  });

  it("keeps an icon and a shortcut number on every nav item", () => {
    const markup = renderToStaticMarkup(
      <Sidebar
        view="week"
        collapsed
        onViewChange={noop}
        onToggleCollapse={noop}
        syncLabel="SYNCED"
        syncState="synced"
        hiddenViews={new Set<AppView>(["review", "reports", "recap"])}
      />
    );

    // Today, Week, Month, Reconstruct, Tickets: the focused default set.
    expect(markup.match(/class="nav-key"/g)).toHaveLength(5);
    expect(markup).toContain('<span class="nav-key" aria-hidden="true">5</span>');
    expect(markup.match(/<svg/g)?.length).toBeGreaterThanOrEqual(8);
    expect(markup).not.toContain(">Reports<");
  });

  it("syncs from the status row once Jira is connected", () => {
    const idle = renderToStaticMarkup(
      <Sidebar view="week" collapsed={false} onViewChange={noop} onToggleCollapse={noop} syncLabel="SYNCED 15:08" syncState="synced" onSync={noop} canSync />
    );
    expect(idle).toContain('aria-label="Sync now · synced 15:08"');
    expect(idle).not.toMatch(/class="sb-synced"[^>]*disabled/);

    const disconnected = renderToStaticMarkup(
      <Sidebar view="week" collapsed={false} onViewChange={noop} onToggleCollapse={noop} syncLabel="NOT SYNCED" syncState="stale" onSync={noop} />
    );
    expect(disconnected).toMatch(/class="sb-synced"[^>]*disabled/);
    expect(disconnected).toContain("Connect Jira in settings to sync");

    const syncing = renderToStaticMarkup(
      <Sidebar view="week" collapsed={false} onViewChange={noop} onToggleCollapse={noop} syncLabel="SYNCING…" syncState="syncing" onSync={noop} canSync />
    );
    expect(syncing).toMatch(/class="sb-synced"[^>]*disabled/);
    expect(syncing).toContain("spin");
  });
});
