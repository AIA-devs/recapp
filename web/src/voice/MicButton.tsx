import { useEffect, useRef, type PointerEvent } from "react";
import { micBadge } from "../../../src/voice/view.js";
import { useConversation } from "../ask/ConversationProvider";
import { keepFocus } from "../player/focus";
import { MicIcon, MicOffIcon, PanelIcon } from "./icons";
import { useVoice } from "./VoiceProvider";
import "./voice.css";

const LEVEL_GAIN = 7;
const LEVEL_FALL = 0.82;

export function MicButton({ large = false }: { large?: boolean }) {
  const voice = useVoice();
  const conversation = useConversation();
  const root = useRef<HTMLDivElement>(null);
  const engine = voice?.engine ?? null;

  useEffect(() => {
    const element = root.current;
    if (!engine || !element) return;
    let shown = 0;
    const stop = engine.onLevel((level) => {
      shown = Math.max(level, shown * LEVEL_FALL);
      element.style.setProperty("--voice-level", Math.min(1, shown * LEVEL_GAIN).toFixed(3));
      element.dataset.level = shown.toFixed(4);
      element.dataset.guard = engine.raised() ? "raised" : "normal";
    });
    return () => {
      stop();
      element.style.removeProperty("--voice-level");
    };
  }, [engine]);

  if (!voice || !conversation) return null;
  const { state } = voice;
  const ready = conversation.readiness.ready;
  const badge = micBadge(state, ready, voice.activity, voice.hint);
  const holdMode = ready && state.service === "ready" && state.mic === "ready" && !state.handsFree && !state.muted;
  const label = !ready
    ? conversation.readiness.reason
    : badge.problem
      ? `${badge.text}. Open the panel to see what to do`
      : state.mic === "blocked"
        ? "Start listening"
        : state.muted
          ? "Unmute the microphone"
          : holdMode
            ? "Hold to speak"
            : "Mute the microphone";

  const onClick = () => {
    if (!engine || !ready) return;
    if (badge.problem) return voice.setPanelOpen(true);
    if (state.mic === "blocked") return void engine.unblock();
    if (state.muted) return voice.setMuted(false);
    if (state.handsFree && state.mic === "ready") voice.setMuted(true);
  };
  const onDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (!holdMode || event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    voice.hold();
  };
  const onUp = () => {
    if (holdMode || state.holding) voice.release();
  };

  return (
    <div
      className={large ? "mic mic-large" : "mic"}
      ref={root}
      data-testid="voice-view"
      data-look={badge.look}
      data-phase={state.phase}
      data-mic={state.mic}
      data-service={state.service}
      data-hands-free={state.handsFree}
      data-muted={state.muted}
      data-turn={state.turn}
      data-question={state.questionId ?? ""}
      data-spoken={voice.spoken.length}
    >
      <span className="mic-status" role="status" data-testid="voice-status" data-problem={badge.problem || undefined}>
        {badge.text}
      </span>
      <span className="mic-ring">
        <span className="mic-halo" aria-hidden="true" />
        <button
          type="button"
          className="control mic-button"
          data-testid="voice-mic"
          aria-label={label}
          title={label}
          aria-pressed={holdMode ? state.holding : undefined}
          disabled={!ready}
          onMouseDown={keepFocus}
          onClick={onClick}
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onContextMenu={(event) => holdMode && event.preventDefault()}
        >
          {badge.look === "muted" || badge.look === "off" ? <MicOffIcon /> : <MicIcon />}
        </button>
      </span>
    </div>
  );
}

export function PanelToggle() {
  const voice = useVoice();
  if (!voice) return null;
  const label = voice.panelOpen ? "Hide the panel" : "Show the brief, the questions and the changes";
  return (
    <button
      type="button"
      className="control panel-toggle"
      data-testid="panel-toggle"
      aria-label={label}
      title={label}
      aria-expanded={voice.panelOpen}
      aria-controls="side-panel"
      onMouseDown={keepFocus}
      onClick={() => voice.setPanelOpen(!voice.panelOpen)}
    >
      <PanelIcon />
    </button>
  );
}
