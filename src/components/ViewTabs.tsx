interface ViewTabsProps<T extends string> {
  label: string;
  tabs: ReadonlyArray<{ id: T; label: string }>;
  value: T;
  onChange: (tab: T) => void;
}

/** In-view sub-page strip shared by Reports and Review. */
export const ViewTabs = <T extends string>({ label, tabs, value, onChange }: ViewTabsProps<T>) => (
  <div className="report-tabs" role="tablist" aria-label={label}>
    {tabs.map((tab) => (
      <button
        key={tab.id}
        type="button"
        role="tab"
        aria-selected={value === tab.id}
        className={`report-tab${value === tab.id ? " active" : ""}`}
        onClick={() => onChange(tab.id)}
      >
        {tab.label}
      </button>
    ))}
  </div>
);
