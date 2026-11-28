import type { ReactNode } from "react";
import type { PlayerController, PlayerState } from "../../../src/player/controller.js";
import { clock } from "../format";
import type { Chapter } from "./Chapters";
import { keepFocus } from "./focus";
import { ArrowIcon, NextIcon, PauseIcon, PlayIcon, PreviousIcon, ReplayIcon } from "./icons";
import type { SnapshotImages } from "./useSnapshots";

function ControlButton({ label, testId, onClick, disabled, className, state, children }: { label: string; testId: string; onClick: () => void; disabled?: boolean; className?: string; state?: string; children: ReactNode }) {
  return (
    <button type="button" className={`control${className ? ` ${className}` : ""}`} aria-label={label} title={label} data-testid={testId} data-state={state} disabled={disabled} onMouseDown={keepFocus} onClick={onClick}>
      {children}
    </button>
  );
}

export function Controls({ player, state, next, last, images }: { player: PlayerController; state: PlayerState; next: Chapter | null; last: boolean; images: SnapshotImages }) {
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
      {next !== null && (
        <button type="button" className="control control-continue" data-testid="continue" title="Continue (Enter)" onMouseDown={keepFocus} onClick={() => player.proceed()}>
          <span className="continue-text">
            Continue to {next.number}. {next.title}
          </span>
          <ArrowIcon />
        </button>
      )}
      {status === "loading" && (
        <span className="controls-note" data-testid="loading-note">
          Loading snapshots {images.settled} of {images.total}
        </span>
      )}
      <span className="time" data-testid="time">
        {clock(state.time)} / {clock(player.timeline.duration)}
      </span>
    </div>
  );
}
