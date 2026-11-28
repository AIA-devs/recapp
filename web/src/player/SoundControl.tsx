import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useSound } from "../voice/sound";
import { keepFocus } from "./focus";
import { SpeakerIcon } from "./icons";
import { useMoment, useShowControls } from "./ShowProvider";
import type { NarrationSound } from "./useNarration";
import { chooseVoice, narrateAgain, replaceRecap, voiceChoice, type VoiceChoice } from "./voiceSwitch";

function VoiceSelect() {
  const controls = useShowControls();
  const moment = useMoment();
  const latest = useRef(moment);
  latest.current = moment;
  const [choice, setChoice] = useState<VoiceChoice | null>(null);
  const [making, setMaking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    voiceChoice().then(
      (found) => current && setChoice(found),
      () => {},
    );
    return () => {
      current = false;
    };
  }, []);

  if (!controls || !choice || choice.provider === null || choice.voices.length === 0) return null;
  const recapId = controls.recapId;

  const choose = async (event: ChangeEvent<HTMLSelectElement>) => {
    const voiceId = event.target.value;
    const name = choice.voices.find((voice) => voice.id === voiceId)?.name ?? "the new voice";
    setProblem(null);
    setMaking(name);
    try {
      setChoice(await chooseVoice(voiceId));
      const recap = await narrateAgain(recapId);
      const now = latest.current;
      replaceRecap(recap, { pointIndex: now?.frame.pointIndex ?? 0, beatIndex: now?.frame.beatIndex ?? 0 }, now?.state.status === "playing");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    } finally {
      setMaking(null);
    }
  };

  return (
    <span className="narration-voice">
      <label className="narration-voice-control" title="Voice of the narration">
        <span className="narration-voice-label">Voice</span>
        <select className="narration-voice-select" aria-label="Voice" data-testid="narration-voice" value={choice.voiceId ?? ""} disabled={making !== null} onChange={(event) => void choose(event)}>
          {choice.voices.map((voice) => (
            <option key={voice.id} value={voice.id}>
              {voice.name}
            </option>
          ))}
        </select>
      </label>
      {making !== null && (
        <span className="controls-note" data-testid="narration-voice-status" role="status">
          Preparing {making}…
        </span>
      )}
      {problem !== null && (
        <span className="controls-note narration-voice-problem" data-testid="narration-voice-problem" role="alert" title={problem}>
          The voice could not be changed
        </span>
      )}
    </span>
  );
}

export function SoundControl({ narration }: { narration: NarrationSound }) {
  const sound = useSound();
  const muted = sound.muted || sound.volume === 0;
  return (
    <span className="sound" data-testid="sound">
      {narration.blocked && (
        <button type="button" className="control control-sound-blocked" data-testid="sound-blocked" onMouseDown={keepFocus} onClick={narration.enable}>
          <SpeakerIcon muted />
          <span>Sound is blocked. Turn it on</span>
        </button>
      )}
      {narration.present && (
        <>
          <button
            type="button"
            className="control"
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
      <VoiceSelect />
    </span>
  );
}
