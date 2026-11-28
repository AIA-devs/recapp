import { useState, type KeyboardEvent, type ReactNode } from "react";

export interface PanelTab {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

export function SidePanel({ tabs }: { tabs: PanelTab[] }) {
  const [selected, setSelected] = useState(tabs[0]?.id ?? "");
  const active = tabs.find((tab) => tab.id === selected) ?? tabs[0];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (tabs.length < 2 || !active || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const index = tabs.indexOf(active);
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    if (!next) return;
    setSelected(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <aside className="side-panel" data-testid="side-panel" aria-label="Details">
      <div className="tabs" role="tablist" aria-label="Details" onKeyDown={onKeyDown}>
        {tabs.map((tab) => {
          const current = tab.id === active?.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              className="tab"
              data-testid={`tab-${tab.id}`}
              aria-selected={current}
              aria-controls={`panel-${tab.id}`}
              tabIndex={current ? 0 : -1}
              onClick={() => setSelected(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} className="tab-panel" role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} data-testid={`panel-${tab.id}`} hidden={tab.id !== active?.id}>
          {tab.content}
        </div>
      ))}
    </aside>
  );
}
