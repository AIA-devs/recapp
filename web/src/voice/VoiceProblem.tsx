import { micProblem, serviceProblem } from "../../../src/voice/view.js";
import { useConversation } from "../ask/ConversationProvider";
import { keepFocus } from "../player/focus";
import { useVoice } from "./VoiceProvider";
import "./voice.css";

export function VoiceProblem() {
  const voice = useVoice();
  const conversation = useConversation();
  if (!voice || !conversation) return null;
  const { state, engine } = voice;
  const ready = conversation.readiness.ready;
  const problem = ready ? (serviceProblem(state.service) ?? (state.muted ? null : micProblem(state.mic))) : null;
  if (problem === null) return null;
  const canRetry = state.service === "ready" && state.mic !== "insecure" && state.mic !== "unsupported";

  return (
    <div className="voice-problem" data-testid="voice-problem" role="status">
      <p className="voice-problem-title">{problem.title}</p>
      <p>{problem.advice}</p>
      {canRetry && (
        <button type="button" className="control" data-testid="voice-retry" onMouseDown={keepFocus} onClick={() => engine?.retry()}>
          Try again
        </button>
      )}
    </div>
  );
}
