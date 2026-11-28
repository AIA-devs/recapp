import { useEffect, useRef, type PointerEvent } from "react";
import { micProblem, serviceProblem, statusLine, type StatusLine, type VoiceState } from "../../../src/voice/view.js";
import { AnswerText } from "../ask/AnswerText";
import { useConversation, useQuestions } from "../ask/ConversationProvider";
import { useLive } from "../live/LiveProvider";
import { keepFocus } from "../player/focus";
import { BackToShowButton } from "../player/ReturnToShow";
import { useShowControls } from "../player/ShowProvider";
import { MicIcon, MicOffIcon, TextIcon } from "./icons";
import { useVoice } from "./VoiceProvider";
import "./voice.css";

const LEVEL_GAIN = 7;
const LEVEL_FALL = 0.82;

type MicLook = "off" | "muted" | "listening" | "hearing" | "busy" | "hold";

function lookOf(state: VoiceState, ready: boolean): MicLook {
  if (!ready || state.service !== "ready" || (state.mic !== "ready" && !state.muted)) return "off";
  if (state.phase === "hearing") return "hearing";
  if (state.phase === "transcribing" || state.phase === "thinking" || state.phase === "answering") return "busy";
  if (state.muted) return "muted";
  return state.handsFree ? "listening" : "hold";
}

function micLabel(state: VoiceState, look: MicLook): string {
  if (state.mic === "blocked") return "Start listening";
  if (micProblem(state.mic)) return "Try the microphone again";
  if (state.muted) return "Unmute the microphone";
  if (!state.handsFree) return "Hold to speak";
  return look === "off" ? "Microphone" : "Mute the microphone";
}

export function VoiceView() {
  const voice = useVoice();
  const conversation = useConversation();
  const questions = useQuestions();
  const controls = useShowControls();
  const live = useLive();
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
  const question = state.questionId ? (questions.find((candidate) => candidate.id === state.questionId) ?? null) : null;
  const listeningNow = state.phase === "hearing" || state.phase === "transcribing";
  const answer = !listeningNow && question && question.answer !== "" ? question.answer : null;
  const said = !listeningNow && answer === null && state.said !== "" ? state.said : null;
  const failure = !listeningNow && question?.status === "failed" ? (question.error ?? "No reason was given.") : null;
  const status: StatusLine = ready ? statusLine(state, answer !== null) : { text: conversation.readiness.ready ? "" : conversation.readiness.reason, tone: "idle" };
  const problem = ready ? (serviceProblem(state.service) ?? (state.muted ? null : micProblem(state.mic))) : null;
  const look = lookOf(state, ready);
  const holdMode = ready && state.service === "ready" && state.mic === "ready" && !state.handsFree && !state.muted;
  const canRetry = problem !== null && state.service === "ready" && state.mic !== "insecure" && state.mic !== "unsupported";

  const onMic = () => {
    if (!engine || !ready) return;
    if (state.mic === "blocked") return void engine.unblock();
    if (canRetry) return engine.retry();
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
      className="voice"
      ref={root}
      data-testid="voice-view"
      data-phase={state.phase}
      data-mic={state.mic}
      data-service={state.service}
      data-hands-free={state.handsFree}
      data-muted={state.muted}
      data-turn={state.turn}
      data-question={state.questionId ?? ""}
      data-spoken={voice.spoken.length}
    >
      <div className="voice-top">
        <button type="button" className="control voice-open" data-testid="voice-open-text" title="Brief, questions and changes as text" onMouseDown={keepFocus} onClick={() => voice.setPanel("text")}>
          <TextIcon />
          <span>Text</span>
        </button>
      </div>
      <div className="voice-stage">
        <div className="voice-mic-wrap" data-look={look}>
          <span className="voice-halo" aria-hidden="true" />
          <button
            type="button"
            className="voice-mic"
            data-testid="voice-mic"
            data-look={look}
            aria-label={micLabel(state, look)}
            title={micLabel(state, look)}
            aria-pressed={holdMode ? state.holding : undefined}
            onMouseDown={keepFocus}
            onClick={onMic}
            onPointerDown={onDown}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onContextMenu={(event) => holdMode && event.preventDefault()}
          >
            {look === "muted" || look === "off" ? <MicOffIcon className="voice-mic-icon" /> : <MicIcon className="voice-mic-icon" />}
          </button>
        </div>
        <p className="voice-status" role="status" data-testid="voice-status" data-tone={status.tone}>
          {status.text}
        </p>
      </div>
      {problem !== null ? (
        <div className="voice-problem" data-testid="voice-problem">
          <p>{problem.advice}</p>
          <div className="voice-problem-actions">
            {canRetry && (
              <button type="button" className="control" data-testid="voice-retry" onMouseDown={keepFocus} onClick={() => engine?.retry()}>
                Try again
              </button>
            )}
            <button type="button" className="control" data-testid="voice-problem-text" onMouseDown={keepFocus} onClick={() => voice.setPanel("text")}>
              Open the text panels
            </button>
          </div>
        </div>
      ) : (
        <div className="voice-text" data-testid="voice-text" data-kind={answer !== null ? "answer" : said !== null ? "said" : "none"} aria-live="polite">
          {answer !== null ? (
            <p className="voice-answer">
              <AnswerText text={answer} duration={controls?.show.timeline.duration ?? 0} onSeek={conversation.seek} />
            </p>
          ) : said !== null ? (
            <p className="voice-said">{said}</p>
          ) : null}
          {failure !== null && (
            <p className="voice-failure" data-testid="voice-failure">
              <span className="strong">The answer failed.</span> {failure}
            </p>
          )}
        </div>
      )}
      <div className="voice-controls">
        <BackToShowButton hidden={live?.view === "going" || live?.view === "live"} />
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
            Hands-free
          </button>
          <button type="button" className="control voice-mute" data-testid="voice-mute" aria-pressed={state.muted} disabled={!ready} onMouseDown={keepFocus} onClick={() => voice.setMuted(!state.muted)}>
            {state.muted ? <MicOffIcon /> : <MicIcon />}
            <span>{state.muted ? "Unmute" : "Mute"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
