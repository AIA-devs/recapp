import { useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MicButton } from "../voice/MicButton";
import { keepFocus } from "../player/focus";
import { CloseIcon } from "../voice/icons";
import { useVoice } from "../voice/VoiceProvider";
import { VoiceSettings } from "../voice/VoiceSettings";

export interface PanelTab {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

export function SidePanel({ tabs }: { tabs: PanelTab[] }) {
  const [own, setOwn] = useState(tabs[0]?.id ?? "");
  const voice = useVoice();
  const selected = voice ? (voice.panelTab ?? tabs[0]?.id ?? "") : own;
  const setSelected = voice ? voice.setPanelTab : setOwn;
  const active = tabs.find((tab) => tab.id === selected) ?? tabs[0];
  const open = voice ? voice.panelOpen : true;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (tabs.length < 2 || !active || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const index = tabs.indexOf(active);
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    if (!next) return;
    setSelected(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  const slot = voice?.railSlot ?? null;
  const panel = (
    <aside className="side-panel" id="side-panel" data-testid="side-panel" data-place={slot ? "rail" : "page"} aria-label="Details" hidden={!open}>
      <div className="tabs-row">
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
        {voice && open && <MicButton />}
        {voice && (
          <button type="button" className="control panel-close" data-testid="panel-close" aria-label="Hide the panel" title="Hide the panel" onMouseDown={keepFocus} onClick={() => voice.setPanelOpen(false)}>
            <CloseIcon />
          </button>
        )}
      </div>
      {voice && <VoiceSettings />}
      {tabs.map((tab) => (
        <div key={tab.id} className="tab-panel" role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} data-testid={`panel-${tab.id}`} hidden={tab.id !== active?.id}>
          {tab.content}
        </div>
      ))}
    </aside>
  );
  return slot ? createPortal(panel, slot) : panel;
}
