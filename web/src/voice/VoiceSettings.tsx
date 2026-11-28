import { micProblem, serviceProblem } from "../../../src/voice/view.js";
import { useConversation } from "../ask/ConversationProvider";
import { keepFocus } from "../player/focus";
import { Icon } from "../Icon";
import { useVoice } from "./VoiceProvider";
import "./voice.css";

export function VoiceSettings() {
  const voice = useVoice();
  const conversation = useConversation();
  if (!voice || !conversation) return null;
  const { state, engine } = voice;
  const ready = conversation.readiness.ready;
  const problem = ready ? (serviceProblem(state.service) ?? (state.muted ? null : micProblem(state.mic))) : null;
  const canRetry = problem !== null && state.service === "ready" && state.mic !== "insecure" && state.mic !== "unsupported";

  return (
    <div className="voice-settings" data-testid="voice-settings">
      <div className="voice-switches">
        <button
          type="button"
          role="switch"
          className="voice-switch"
          data-testid="voice-handsfree"
          aria-checked={state.handsFree}
          disabled={!ready}
          title={state.handsFree ? "The microphone listens all the time" : "The microphone listens only while it is held"}
          onMouseDown={keepFocus}
          onClick={() => voice.setHandsFree(!state.handsFree)}
        >
          <span className="voice-switch-track" aria-hidden="true">
            <span className="voice-switch-knob" />
          </span>
          Hands-free microphone
        </button>
        <button type="button" className="control voice-mute" data-testid="voice-mute" aria-pressed={state.muted} disabled={!ready} onMouseDown={keepFocus} onClick={() => voice.setMuted(!state.muted)}>
          <Icon name={state.muted ? "mic-off" : "mic"} className="icon" />
          <span>{state.muted ? "Unmute" : "Mute"}</span>
        </button>
      </div>
      {problem !== null && (
        <div className="voice-problem" data-testid="voice-problem" role="status">
          <p className="voice-problem-title">{problem.title}</p>
          <p>{problem.advice}</p>
          {canRetry && (
            <button type="button" className="control" data-testid="voice-retry" onMouseDown={keepFocus} onClick={() => engine?.retry()}>
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}
