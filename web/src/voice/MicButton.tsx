import { useEffect, useRef, useState, type ReactNode } from "react";
import { waitingCount } from "../../../src/changes/list.js";
import { micBadge, micSign, type MicBadge, type MicSign, type VoiceState } from "../../../src/voice/view.js";
import { useConversation } from "../ask/ConversationProvider";
import { useChangesState } from "../changes/ChangesProvider";
import { Icon } from "../Icon";
import { keepFocus } from "../player/focus";
import { Sphere, type SphereMood } from "../Sphere";
import { useVoice } from "./VoiceProvider";
import "./voice.css";

const LEVEL_GAIN = 7;
const LEVEL_FALL = 0.82;

export interface Presence {
  text: string;
  mood: SphereMood;
  accent: boolean;
}

export function presenceOf(state: VoiceState | null, badge: MicBadge | null, hint: string | null, speaking: boolean): Presence {
  if (!state || !badge) return { text: speaking ? "Speaking" : "Idle", mood: speaking ? "speaking" : "idle", accent: false };
  if (state.phase === "hearing") return { text: badge.text, mood: "hearing", accent: true };
  if (state.phase === "transcribing" || state.phase === "thinking") return { text: badge.text, mood: "thinking", accent: true };
  if (state.phase === "answering") return { text: badge.text, mood: badge.text === "Answering" ? "speaking" : "thinking", accent: true };
  const hinted = hint !== null && badge.text === hint;
  if (speaking && !badge.problem && !hinted) return { text: "Speaking", mood: "speaking", accent: false };
  if (badge.look === "listening") return { text: hinted ? badge.text : "Idle", mood: "listening", accent: false };
  if (badge.look === "muted") return { text: "Idle", mood: "muted", accent: false };
  return { text: badge.text, mood: badge.problem ? "muted" : "idle", accent: false };
}

export function VoiceRow({ speaking, invite = false, micLabel = null, typing = true, waiting = null, onAsk, lead, after, children }: { speaking: boolean; invite?: boolean; micLabel?: string | null; typing?: boolean; waiting?: string | null; onAsk?: () => void; lead?: ReactNode; after?: ReactNode; children: ReactNode }) {
  const voice = useVoice();
  const conversation = useConversation();
  const root = useRef<HTMLDivElement>(null);
  const level = useRef(0);
  const engine = voice?.engine ?? null;

  useEffect(() => {
    const element = root.current;
    if (!engine || !element) return;
    let shown = 0;
    const stop = engine.onLevel((heard) => {
      shown = Math.max(heard, shown * LEVEL_FALL);
      level.current = shown;
      element.style.setProperty("--voice-level", Math.min(1, shown * LEVEL_GAIN).toFixed(3));
      element.dataset.level = shown.toFixed(4);
      element.dataset.guard = engine.raised() ? "raised" : "normal";
    });
    return () => {
      stop();
      level.current = 0;
      element.style.removeProperty("--voice-level");
    };
  }, [engine]);

  const ready = conversation?.readiness.ready ?? false;
  const state = voice?.state ?? null;
  const real = voice && conversation && state ? micBadge(state, ready, voice.activity, voice.hint) : null;
  const staged = voice?.stagedWho ?? null;
  const badge = real && staged !== null && real.look === "hearing" ? { ...real, text: `Hearing ${staged}` } : real;
  const sign = real && state ? micSign(state, ready) : null;
  const told = (voice?.bridgeView.line ?? null) !== null || (voice?.guideView.line ?? null) !== null;
  const shown = presenceOf(state, badge, voice?.hint ?? null, speaking || told);
  const guest = staged !== null && state !== null && state.phase !== "idle" && state.phase !== "answered" ? { text: state.phase === "answering" ? `Answering ${staged}` : `${staged} asks`, mood: state.phase === "answering" ? ("speaking" as const) : ("hearing" as const), accent: true } : null;
  const presence = guest !== null ? guest : waiting !== null && !told && (!state || state.phase === "idle" || state.phase === "answered") ? { text: waiting, mood: "listening" as const, accent: true } : shown;

  return (
    <div
      className="voice-row"
      ref={root}
      data-testid={voice && conversation ? "voice-view" : undefined}
      data-look={badge?.look}
      data-phase={state?.phase}
      data-mic={state?.mic}
      data-service={state?.service}
      data-muted={state?.muted}
      data-sign={sign?.look}
      data-turn={state?.turn}
      data-question={state?.questionId ?? ""}
      data-spoken={voice?.spoken.length}
      data-mood={presence.mood}
      data-invite={invite || undefined}
      data-staged={staged !== null || undefined}
    >
      {lead}
      <div className="presence">
        <Sphere size={40} span={38} pitch={4} dot={2} mood={presence.mood} accent={presence.accent} level={() => level.current} testId="presence-avatar" />
        <span className="presence-state" role="status" data-testid="voice-status" data-problem={badge?.problem || undefined} title={presence.text}>
          {presence.text}
        </span>
      </div>
      {badge && sign && <MicButton badge={badge} sign={sign} />}
      <div className="subtitle">{children}</div>
      {after}
      {badge && micLabel && (
        <button type="button" className="mic-label" data-testid="mic-label" title="Type a question instead" onMouseDown={keepFocus} onClick={onAsk ?? (() => voice?.openPanel("ask"))}>
          {micLabel}
        </button>
      )}
      {invite && voice && !micLabel && typing && (
        <button type="button" className="ask-invite" data-testid="ask-invite" onClick={onAsk ?? (() => voice.openPanel("ask"))}>
          Type a question
        </button>
      )}
    </div>
  );
}

export function StageMic() {
  const voice = useVoice();
  const conversation = useConversation();
  const state = voice?.state ?? null;
  const badge = voice && conversation && state ? micBadge(state, conversation.readiness.ready, voice.activity, voice.hint) : null;
  if (!badge) return null;
  return (
    <span className="stage-mic" data-look={badge.look} data-testid="stage-mic">
      <MicButton badge={badge} />
      <span className="stage-mic-text">{state?.muted ? "Turn on the microphone to ask aloud" : badge.text}</span>
    </span>
  );
}

interface Trouble {
  key: string;
  reason: string;
  advice: string;
  retry: boolean;
}

function troubleOf(state: VoiceState): Trouble | null {
  if (state.service === "off") return { key: "off", reason: "RECAPP has no voice service set up.", advice: "Put an ElevenLabs key into elevenlabs.key in the RECAPP home, then reload.", retry: false };
  if (state.service === "unreachable") return { key: "unreachable", reason: "RECAPP did not answer about its voice.", advice: "Check that RECAPP is still running, then reload.", retry: false };
  if (state.muted) return null;
  switch (state.mic) {
    case "insecure":
      return { key: "insecure", reason: "This address is not secure, so the browser blocks the microphone.", advice: "Open it over https or localhost.", retry: false };
    case "unsupported":
      return { key: "unsupported", reason: "This browser cannot record the microphone.", advice: "Open the page in a current Chrome, Safari, Firefox or Edge.", retry: false };
    case "denied":
      return { key: "denied", reason: "Microphone access was denied.", advice: "Allow it in the browser's site settings.", retry: true };
    case "missing":
      return { key: "missing", reason: "No microphone found.", advice: "Connect one, then click the button again.", retry: true };
    case "failed":
      return { key: "failed", reason: "The microphone could not be opened.", advice: "Another program may be using it. Close it, then click the button again.", retry: true };
    default:
      return null;
  }
}

export interface MicSwitch {
  ready: boolean;
  on: boolean;
  label: string;
  problem: string | null;
  press(): void;
}

export function useMicSwitch(): MicSwitch | null {
  const voice = useVoice();
  const conversation = useConversation();
  if (!voice || !conversation) return null;
  const { engine, state } = voice;
  const ready = conversation.readiness.ready;
  const trouble = troubleOf(state);
  const on = ready && !state.muted && trouble === null && state.mic !== "blocked";
  const press = () => {
    if (!engine || !ready) return;
    if (trouble) {
      if (trouble.retry) engine.retry();
      return;
    }
    if (state.mic === "blocked") return void engine.unblock();
    if (state.muted) {
      voice.setMuted(false);
      if (state.mic === "denied" || state.mic === "missing" || state.mic === "failed") engine.retry();
      return;
    }
    voice.setMuted(true);
  };
  return {
    ready,
    on,
    label: !ready ? conversation.readiness.reason : on ? "Turn the microphone off" : "Turn the microphone on and say it",
    problem: trouble ? `${trouble.reason} ${trouble.advice}` : null,
    press,
  };
}

function MicButton({ badge, sign = null }: { badge: MicBadge; sign?: MicSign | null }) {
  const voice = useVoice();
  const conversation = useConversation();
  const ring = useRef<HTMLSpanElement>(null);
  const asked = useRef(false);
  const [shown, setShown] = useState(false);
  const state = voice?.state ?? null;
  const trouble = state ? troubleOf(state) : null;
  const troubleKey = trouble?.key ?? null;
  const mic = state?.mic ?? null;

  useEffect(() => {
    if (troubleKey === null) {
      setShown(false);
      if (mic === "ready" || mic === "blocked") asked.current = false;
      return;
    }
    if (asked.current) {
      asked.current = false;
      setShown(true);
    }
  }, [troubleKey, mic]);

  useEffect(() => {
    if (!shown) return;
    const onPointer = (event: globalThis.PointerEvent) => {
      if (ring.current && event.target instanceof Node && ring.current.contains(event.target)) return;
      setShown(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setShown(false);
    };
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [shown]);

  if (!voice || !conversation || !state) return null;
  const { engine } = voice;
  const ready = conversation.readiness.ready;
  const label = !ready
    ? conversation.readiness.reason
    : trouble
      ? `${badge.text}. ${trouble.reason}`
      : state.mic === "blocked"
        ? "Start listening"
        : state.muted
          ? "Turn the microphone on"
          : "Turn the microphone off";

  const onClick = () => {
    if (!engine || !ready) return;
    if (trouble) {
      if (shown) return setShown(false);
      if (trouble.retry) {
        asked.current = true;
        return engine.retry();
      }
      return setShown(true);
    }
    if (state.mic === "blocked") return void engine.unblock();
    if (state.muted) {
      asked.current = true;
      voice.setMuted(false);
      if (state.mic === "denied" || state.mic === "missing" || state.mic === "failed") engine.retry();
      return;
    }
    voice.setMuted(true);
  };
  const off = badge.look !== "hearing" && (state.muted || badge.look === "off");

  const button = (
    <span className="mic-ring" ref={sign ? undefined : ring}>
      <span className="mic-halo" aria-hidden="true" />
      <button
        type="button"
        className="mic-button"
        data-testid="voice-mic"
        aria-label={label}
        title={shown ? undefined : label}
        aria-expanded={trouble ? shown : undefined}
        aria-controls={trouble ? "mic-popover" : undefined}
        disabled={!ready}
        onMouseDown={keepFocus}
        onClick={onClick}
      >
        <Icon name={off ? "mic-off" : "mic"} />
      </button>
      {shown && trouble && (
        <span className="mic-popover" id="mic-popover" role="alert" data-testid="mic-popover" data-reason={trouble.key}>
          <span className="mic-popover-reason">{trouble.reason}</span>
          <span className="mic-popover-advice">{trouble.advice}</span>
        </span>
      )}
    </span>
  );
  if (!sign) return button;
  return (
    <span className="mic" data-sign={sign.look} ref={ring}>
      {button}
      <span className="mic-sign" data-testid="mic-sign" onMouseDown={keepFocus} onClick={onClick}>
        {sign.text}
      </span>
    </span>
  );
}

export function PanelToggle() {
  const voice = useVoice();
  const changes = useChangesState();
  if (!voice) return null;
  const waiting = voice.panelOpen ? 0 : waitingCount(changes.changes);
  const label = voice.panelOpen ? "Hide the panel" : `Show the questions and the changes${waiting > 0 ? `, ${waiting} waiting to be sent` : ""}`;
  return (
    <button
      type="button"
      className="icon-button panel-toggle"
      data-testid="panel-toggle"
      aria-label={label}
      title={label}
      aria-expanded={voice.panelOpen}
      aria-controls="side-panel"
      onMouseDown={keepFocus}
      onClick={() => voice.setPanelOpen(!voice.panelOpen)}
    >
      <Icon name={voice.panelOpen ? "sidebar-open" : "sidebar"} />
      {waiting > 0 && (
        <span className="toggle-count" data-testid="toggle-changes-count" aria-hidden="true">
          {waiting}
        </span>
      )}
    </button>
  );
}
