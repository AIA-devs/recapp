import { memo, useEffect, useRef } from "react";
import type { PlayerController } from "../../../src/player/controller.js";
import { inProgress, waitingCount } from "../../../src/changes/list.js";
import { useChangesState } from "../changes/ChangesProvider";
import { keepFocus } from "../player/focus";
import type { Chapter } from "../player/Timeline";
import { MicButton } from "../voice/MicButton";
import { useVoice } from "../voice/VoiceProvider";

const Points = memo(function Points({ chapters, current, player }: { chapters: Chapter[]; current: number; player: PlayerController }) {
  const list = useRef<HTMLOListElement>(null);
  const position = chapters.findIndex((chapter) => chapter.pointIndex === current);

  useEffect(() => {
    const item = list.current?.children[position];
    if (item instanceof HTMLElement) item.scrollIntoView({ block: "nearest" });
  }, [position]);

  return (
    <ol className="rail-points" aria-label="Points of the show" ref={list}>
      {chapters.map((chapter) => (
        <li key={chapter.pointIndex}>
          <button
            type="button"
            className="rail-point"
            data-testid="point"
            data-point={chapter.pointIndex}
            aria-current={chapter.pointIndex === current ? "step" : undefined}
            title={chapter.title}
            onMouseDown={keepFocus}
            onClick={() => player.playPoint(chapter.pointIndex)}
          >
            <span className="rail-point-number">{chapter.number}</span>
            <span className="rail-point-title">{chapter.title}</span>
          </button>
        </li>
      ))}
    </ol>
  );
});

function PanelButtons() {
  const voice = useVoice();
  const changes = useChangesState();
  if (!voice) return null;
  const waiting = waitingCount(changes.changes);
  const busy = inProgress(changes.changes).length > 0;
  const buttons = [
    { id: "brief", label: "Brief" },
    { id: "ask", label: "History" },
    { id: "changes", label: "Changes" },
  ];
  return (
    <div className="rail-open" role="group" aria-label="Open the panel">
      {buttons.map((button) => {
        const shown = voice.panelOpen && voice.panelTab === button.id;
        return (
          <button
            key={button.id}
            type="button"
            className="control rail-button"
            data-testid={`open-${button.id}`}
            aria-pressed={shown}
            aria-controls="side-panel"
            onMouseDown={keepFocus}
            onClick={() => (shown ? voice.setPanelOpen(false) : voice.openPanel(button.id))}
          >
            {button.label}
            {button.id === "changes" && waiting > 0 && (
              <span className="changes-count" data-testid="rail-changes-count" aria-label={`, ${waiting} waiting to be sent`}>
                {waiting}
              </span>
            )}
            {button.id === "changes" && busy && <span className="spinner changes-busy" aria-label=", the copy is working" />}
          </button>
        );
      })}
    </div>
  );
}

export function Rail({ chapters, current, player }: { chapters: Chapter[]; current: number; player: PlayerController }) {
  const voice = useVoice();
  const covered = voice?.panelOpen === true;
  return (
    <aside className="rail" data-testid="rail" data-covered={covered || undefined} aria-label="Microphone, points and panel">
      <div className="rail-mic">{!covered && <MicButton large />}</div>
      <Points chapters={chapters} current={current} player={player} />
      <PanelButtons />
      <div className="rail-panel" ref={voice?.setRailSlot} />
    </aside>
  );
}
