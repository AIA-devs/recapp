import type { ReactNode } from "react";
import type { PlayerController, PlayerState } from "../../../src/player/controller.js";
import { Icon } from "../Icon";
import { keepFocus } from "./focus";
import type { Recordings } from "./useRecordings";
import type { SnapshotImages } from "./useSnapshots";

function ControlButton({ label, testId, onClick, disabled, className, state, children }: { label: string; testId: string; onClick: () => void; disabled?: boolean; className?: string; state?: string; children: ReactNode }) {
  return (
    <button type="button" className={`icon-button transport-button${className ? ` ${className}` : ""}`} aria-label={label} title={label} data-testid={testId} data-state={state} disabled={disabled} onMouseDown={keepFocus} onClick={onClick}>
      {children}
    </button>
  );
}

export function Transport({
  player,
  state,
  last,
  images,
  recordings,
  onToggle,
  lead,
}: {
  player: PlayerController;
  state: PlayerState;
  last: boolean;
  images: SnapshotImages;
  recordings: Recordings;
  onToggle: () => void;
  lead?: ReactNode;
}) {
  const { status } = state;
  const playing = status === "playing";
  const playLabel = playing ? "Pause (Space or K)" : status === "ended" ? "Play again (Space or K)" : "Play (Space or K)";

  return (
    <div className="transport">
      <ControlButton label="Previous point (Shift+Left)" testId="previous-point" onClick={() => player.previousPoint()}>
        <Icon name="skip-back" />
      </ControlButton>
      <ControlButton label={playLabel} testId="play" className="transport-play" state={status} disabled={status === "loading"} onClick={onToggle}>
        <Icon name={playing ? "pause" : status === "ended" ? "replay" : "play"} />
      </ControlButton>
      <ControlButton label="Next point (Shift+Right)" testId="next-point" disabled={last || status === "ended"} onClick={() => player.nextPoint()}>
        <Icon name="skip-forward" />
      </ControlButton>
      {lead}
      {status === "loading" && (
        <span className="controls-note" data-testid="loading-note">
          {images.ready && recordings.total > 0 ? `Loading the narration ${recordings.settled} of ${recordings.total}` : `Loading snapshots ${images.settled} of ${images.total}`}
        </span>
      )}
    </div>
  );
}
