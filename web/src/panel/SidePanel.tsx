import { useState, type KeyboardEvent, type ReactNode } from "react";
import { keepFocus } from "../player/focus";
import { MicIcon } from "../voice/icons";
import { useVoice } from "../voice/VoiceProvider";
import { VoiceView } from "../voice/VoiceView";

export interface PanelTab {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

export function SidePanel({ tabs }: { tabs: PanelTab[] }) {
  const [selected, setSelected] = useState(tabs[0]?.id ?? "");
  const active = tabs.find((tab) => tab.id === selected) ?? tabs[0];
  const voice = useVoice();
  const mode = voice?.panel ?? "text";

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
    <aside className="side-panel" data-testid="side-panel" data-mode={mode} aria-label="Details">
      {voice && (
        <div className="voice-panel" data-testid="panel-voice" hidden={mode !== "voice"}>
          <VoiceView />
        </div>
      )}
      <div className="tabs-row" hidden={mode !== "text"}>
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
        {voice && (
          <button type="button" className="control tabs-voice" data-testid="voice-open-voice" title="Back to the microphone" onMouseDown={keepFocus} onClick={() => voice.setPanel("voice")}>
            <MicIcon />
            <span>Voice</span>
          </button>
        )}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} className="tab-panel" role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} data-testid={`panel-${tab.id}`} hidden={mode !== "text" || tab.id !== active?.id}>
          {tab.content}
        </div>
      ))}
    </aside>
  );
}
