import { useRef, type ReactNode } from "react";
import type { PlayerController, PlayerState } from "../../../src/player/controller.js";
import { clock } from "../format";
import { keepFocus } from "./focus";
import { NextIcon, PauseIcon, PlayIcon, PreviousIcon, ReplayIcon } from "./icons";
import { BackToShowButton } from "./ReturnToShow";
import { SoundControl } from "./SoundControl";
import { useNarration } from "./useNarration";
import type { Recordings } from "./useRecordings";
import type { SnapshotImages } from "./useSnapshots";

function ControlButton({ label, testId, onClick, disabled, className, state, children }: { label: string; testId: string; onClick: () => void; disabled?: boolean; className?: string; state?: string; children: ReactNode }) {
  return (
    <button type="button" className={`control${className ? ` ${className}` : ""}`} aria-label={label} title={label} data-testid={testId} data-state={state} disabled={disabled} onMouseDown={keepFocus} onClick={onClick}>
      {children}
    </button>
  );
}

export function Controls({
  player,
  state,
  last,
  images,
  recordings,
  away,
  tools,
}: {
  player: PlayerController;
  state: PlayerState;
  last: boolean;
  images: SnapshotImages;
  recordings: Recordings;
  away: boolean;
  tools?: ReactNode;
}) {
  const audioBox = useRef<HTMLDivElement>(null);
  const narration = useNarration(audioBox, player.timeline, recordings, state, away);
  const { status } = state;
  const playing = status === "playing";
  const playLabel = playing ? "Pause (Space or K)" : status === "ended" ? "Play again (Space or K)" : "Play (Space or K)";

  return (
    <div className="controls">
      <ControlButton label="Previous point (Shift+Left)" testId="previous-point" onClick={() => player.previousPoint()}>
        <PreviousIcon />
      </ControlButton>
      <ControlButton label={playLabel} testId="play" className="control-play" state={status} disabled={status === "loading"} onClick={() => player.toggle()}>
        {playing ? <PauseIcon /> : status === "ended" ? <ReplayIcon /> : <PlayIcon />}
      </ControlButton>
      <ControlButton label="Next point (Shift+Right)" testId="next-point" disabled={last} onClick={() => player.nextPoint()}>
        <NextIcon />
      </ControlButton>
      <BackToShowButton />
      {status === "loading" && (
        <span className="controls-note" data-testid="loading-note">
          {images.ready && recordings.total > 0 ? `Loading the narration ${recordings.settled} of ${recordings.total}` : `Loading snapshots ${images.settled} of ${images.total}`}
        </span>
      )}
      <SoundControl narration={narration} />
      <div className="narration-audio" hidden data-testid="narration" ref={audioBox} />
      <span className="time" data-testid="time">
        {clock(state.time)} / {clock(player.timeline.duration)}
      </span>
      {tools}
    </div>
  );
}
