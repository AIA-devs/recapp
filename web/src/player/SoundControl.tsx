import type { CSSProperties } from "react";
import { percent } from "../format";
import { nextRate, useSound } from "../voice/sound";
import { keepFocus } from "./focus";
import { SpeakerIcon } from "./icons";
import type { NarrationSound } from "./useNarration";

export function SoundControl({ narration }: { narration: NarrationSound }) {
  const sound = useSound();
  const muted = sound.muted || sound.volume === 0;
  return (
    <span className="sound" data-testid="sound">
      {narration.blocked && (
        <button type="button" className="button control-sound-blocked" data-testid="sound-blocked" onMouseDown={keepFocus} onClick={narration.enable}>
          <SpeakerIcon muted />
          <span>Sound is blocked. Turn it on</span>
        </button>
      )}
      <button type="button" className="control speed" data-testid="speed" aria-label={`Speed ${sound.rate}×. Change it`} title="Speed of the show" onMouseDown={keepFocus} onClick={() => sound.setRate(nextRate(sound.rate))}>
        {sound.rate}×
      </button>
      {narration.present && (
        <>
          <button
            type="button"
            className="icon-button"
            aria-label={muted ? "Turn the narration on" : "Mute the narration"}
            title={muted ? "Turn the narration on" : "Mute the narration"}
            aria-pressed={muted}
            data-testid="mute"
            onMouseDown={keepFocus}
            onClick={() => {
              if (muted && sound.volume === 0) sound.setVolume(1);
              sound.setMuted(!muted);
            }}
          >
            <SpeakerIcon muted={muted} />
          </button>
          <input
            className="volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={sound.muted ? 0 : sound.volume}
            style={{ "--volume-fill": percent(sound.muted ? 0 : sound.volume) } as CSSProperties}
            aria-label="Volume of the narration"
            data-testid="volume"
            onChange={(event) => {
              const volume = Number(event.target.value);
              sound.setVolume(volume);
              sound.setMuted(volume === 0);
            }}
          />
        </>
      )}
    </span>
  );
}
