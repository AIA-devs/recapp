import { isGoOn } from "../conversation/goOn.js";
import { noiseLike } from "./noise.js";

export type MicState = "starting" | "ready" | "blocked" | "insecure" | "unsupported" | "denied" | "missing" | "failed";
export type ServiceState = "unknown" | "ready" | "off" | "unreachable";
export type Phase = "idle" | "hearing" | "transcribing" | "thinking" | "answering" | "answered";

export const RESUME_AFTER_MS = 1500;
export const NOTHING_HEARD = "I did not catch any words, so nothing was asked.";
export const TOO_SHORT = "That was too short to be a question.";

export interface VoiceState {
  mic: MicState;
  service: ServiceState;
  muted: boolean;
  phase: Phase;
  turn: number;
  said: string;
  held: string;
  questionId: string | null;
  note: string | null;
}

export type VoiceEvent =
  | { type: "mic"; mic: MicState }
  | { type: "service"; service: ServiceState }
  | { type: "mute"; on: boolean }
  | { type: "speechStart" }
  | { type: "typed"; text: string }
  | { type: "stagedStopped" }
  | { type: "speechDropped" }
  | { type: "speechEnd" }
  | { type: "transcript"; turn: number; text: string }
  | { type: "transcribeFailed"; turn: number; reason: string }
  | { type: "asked"; turn: number; id: string }
  | { type: "askFailed"; turn: number; reason: string }
  | { type: "answerStarted"; id: string }
  | { type: "answerFinished"; id: string; failed: boolean; moved: boolean; goOn?: boolean }
  | { type: "showPlaying" }
  | { type: "goingOn" }
  | { type: "stay" }
  | { type: "resume" };

export type VoiceEffect =
  | { type: "listen"; open: boolean }
  | { type: "leaveShow"; turn: number }
  | { type: "stopAnswer" }
  | { type: "transcribe"; turn: number }
  | { type: "ask"; turn: number; text: string }
  | { type: "resumeIn"; ms: number }
  | { type: "cancelResume" }
  | { type: "backToShow"; exact: boolean }
  | { type: "goOn" }
  | { type: "silence" };

export interface Step {
  state: VoiceState;
  effects: VoiceEffect[];
}

export function initialVoice(preferences: { muted?: boolean } = {}): VoiceState {
  return {
    mic: "starting",
    service: "unknown",
    muted: preferences.muted ?? false,
    phase: "idle",
    turn: 0,
    said: "",
    held: "",
    questionId: null,
    note: null,
  };
}

export function storedVoice(raw: string | null): { muted: boolean } {
  try {
    const parsed = JSON.parse(raw ?? "{}") as { muted?: unknown } | null;
    return { muted: parsed?.muted === true };
  } catch {
    return { muted: false };
  }
}

export function usable(state: VoiceState): boolean {
  return state.mic === "ready" && state.service === "ready";
}

export function listening(state: VoiceState): boolean {
  return usable(state) && !state.muted;
}

function asks(text: string): boolean {
  return text !== "" && !isGoOn(text) && !noiseLike(text);
}

function nothingAsked(state: VoiceState, note: string): Step {
  if (state.held !== "") return { state: { ...state, phase: "thinking", said: state.held, held: "" }, effects: [{ type: "ask", turn: state.turn, text: state.held }] };
  return { state: { ...state, phase: "idle", note }, effects: [{ type: "backToShow", exact: true }] };
}

function settle(before: VoiceState, state: VoiceState): Step {
  const open = listening(state);
  if (listening(before) !== open) return { state, effects: [{ type: "listen", open }] };
  return { state, effects: [] };
}

export function voiceStep(state: VoiceState, event: VoiceEvent): Step {
  switch (event.type) {
    case "mic":
      return settle(state, { ...state, mic: event.mic });
    case "service":
      return settle(state, { ...state, service: event.service });
    case "mute":
      return settle(state, { ...state, muted: event.on });
    case "speechStart": {
      const turn = state.turn + 1;
      return {
        state: { ...state, phase: "hearing", turn, said: "", questionId: null, note: null },
        effects: [{ type: "cancelResume" }, { type: "stopAnswer" }, { type: "leaveShow", turn }],
      };
    }
    case "typed": {
      const turn = state.turn + 1;
      return {
        state: { ...state, phase: "thinking", turn, said: event.text.trim(), held: "", questionId: null, note: null },
        effects: [{ type: "cancelResume" }, { type: "stopAnswer" }, { type: "leaveShow", turn }, { type: "ask", turn, text: event.text.trim() }],
      };
    }
    case "stagedStopped":
      if (state.phase !== "hearing" && state.phase !== "transcribing") return { state, effects: [] };
      return { state: { ...state, phase: "idle", said: "", held: "", questionId: null, note: null }, effects: [] };
    case "speechDropped":
      if (state.phase !== "hearing") return { state, effects: [] };
      return nothingAsked(state, TOO_SHORT);
    case "speechEnd":
      if (state.phase !== "hearing") return { state, effects: [] };
      return { state: { ...state, phase: "transcribing" }, effects: [{ type: "transcribe", turn: state.turn }] };
    case "transcript": {
      const text = event.text.trim();
      if (event.turn !== state.turn) {
        const undecided = event.turn < state.turn && (state.phase === "hearing" || state.phase === "transcribing");
        return { state: undecided && asks(text) ? { ...state, held: text } : state, effects: [] };
      }
      if (state.phase !== "transcribing") return { state, effects: [] };
      if (isGoOn(text)) return { state: { ...state, phase: "idle", said: text, held: "" }, effects: [{ type: "goOn" }] };
      if (asks(text)) return { state: { ...state, phase: "thinking", said: text, held: "" }, effects: [{ type: "ask", turn: event.turn, text }] };
      return nothingAsked(state, NOTHING_HEARD);
    }
    case "transcribeFailed":
      if (event.turn !== state.turn || state.phase !== "transcribing") return { state, effects: [] };
      return { state: { ...state, phase: "idle", note: event.reason, held: "" }, effects: [] };
    case "asked":
      if (event.turn !== state.turn || state.phase !== "thinking") return { state, effects: [] };
      return { state: { ...state, questionId: event.id }, effects: [] };
    case "askFailed":
      if (event.turn !== state.turn || state.phase !== "thinking") return { state, effects: [] };
      return { state: { ...state, phase: "idle", note: event.reason }, effects: [] };
    case "answerStarted":
      if (event.id !== state.questionId || state.phase !== "thinking") return { state, effects: [] };
      return { state: { ...state, phase: "answering" }, effects: [] };
    case "answerFinished":
      if (event.id !== state.questionId || (state.phase !== "thinking" && state.phase !== "answering")) return { state, effects: [] };
      if (event.goOn && !event.failed) return { state: { ...state, phase: "idle" }, effects: [{ type: "goOn" }] };
      if (event.failed || event.moved) return { state: { ...state, phase: "idle" }, effects: [] };
      return { state: { ...state, phase: "answered" }, effects: [{ type: "resumeIn", ms: RESUME_AFTER_MS }] };
    case "showPlaying":
    case "goingOn":
      if (state.phase === "hearing" || state.phase === "transcribing") return { state, effects: [{ type: "cancelResume" }] };
      return { state: { ...state, phase: "idle", said: "", held: "", questionId: null, note: null }, effects: [{ type: "cancelResume" }, { type: event.type === "goingOn" ? "silence" : "stopAnswer" }] };
    case "stay":
      if (state.phase !== "answered") return { state, effects: [] };
      return { state: { ...state, phase: "idle" }, effects: [{ type: "cancelResume" }] };
    case "resume":
      if (state.phase !== "idle" && state.phase !== "answered") return { state, effects: [] };
      return { state: { ...state, phase: "idle" }, effects: [{ type: "backToShow", exact: false }] };
  }
}

export interface StatusLine {
  text: string;
  tone: "idle" | "live" | "busy" | "bad";
}

export function micProblem(mic: MicState): { title: string; advice: string } | null {
  switch (mic) {
    case "insecure":
      return {
        title: "The browser gives no microphone to this address.",
        advice:
          "A browser opens the microphone only for an address it treats as secure. Three ways out: serve RECAPP over https; open it as http://localhost through an ssh tunnel (ssh -L 4821:localhost:4821 <server>); or, in Chrome, add this address to chrome://flags/#unsafely-treat-insecure-origin-as-secure and restart it. The text panels work as they are.",
      };
    case "unsupported":
      return { title: "This browser cannot record the microphone.", advice: "Use a current Chrome, Safari, Firefox or Edge. The text panels work as they are." };
    case "denied":
      return {
        title: "The microphone is not allowed for this page.",
        advice: "Allow the microphone in the site settings next to the address, then try again. The text panels work as they are.",
      };
    case "missing":
      return { title: "No microphone was found.", advice: "Connect a microphone, then try again. The text panels work as they are." };
    case "failed":
      return { title: "The microphone could not be opened.", advice: "Another program may hold it. Close it, then try again. The text panels work as they are." };
    default:
      return null;
  }
}

export function serviceProblem(service: ServiceState): { title: string; advice: string } | null {
  if (service === "off") {
    return {
      title: "RECAPP has no voice service set up.",
      advice: "Put an ElevenLabs key into the file elevenlabs.key in the RECAPP home, or into ELEVENLABS_API_KEY, and reload. The text panels work as they are.",
    };
  }
  if (service === "unreachable") return { title: "RECAPP could not be asked about its voice.", advice: "Check that RECAPP is still running, then reload. The text panels work as they are." };
  return null;
}

export function statusLine(state: VoiceState, answerVisible = false): StatusLine {
  const service = serviceProblem(state.service);
  if (service) return { text: service.title, tone: "bad" };
  const mic = micProblem(state.mic);
  if (mic) return { text: mic.title, tone: "bad" };
  if (state.service === "unknown" || state.mic === "starting") return { text: "Opening the microphone…", tone: "idle" };
  if (state.mic === "blocked") return { text: "Tap the microphone to start listening.", tone: "idle" };
  switch (state.phase) {
    case "hearing":
      return { text: "Hearing you…", tone: "live" };
    case "transcribing":
      return { text: "Writing down what you said…", tone: "busy" };
    case "thinking":
      return { text: answerVisible ? "Answering…" : "Thinking…", tone: "busy" };
    case "answering":
      return { text: "Answering…", tone: "busy" };
    default:
      break;
  }
  if (state.note) return { text: state.note, tone: "bad" };
  if (state.muted) return { text: "The microphone is muted.", tone: "idle" };
  return { text: state.phase === "answered" ? "Listening. Ask more, or the show goes on." : "Listening. Just ask.", tone: "live" };
}

export type MicLook = "off" | "muted" | "listening" | "hearing" | "busy";

export interface MicBadge {
  text: string;
  look: MicLook;
  problem: boolean;
}

export type ActivityKind = "change" | "edit" | "remove" | "page" | "visual" | "code" | "thinking";

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  change: "Writing down your change",
  edit: "Updating your change",
  remove: "Removing your change",
  page: "Trying it on the page",
  visual: "Showing it on the diagram",
  code: "Checking the code",
  thinking: "Thinking",
};

export const NOT_CAUGHT = "Did not catch that";
export const HINT_MS = 3500;

export function hintFor(before: VoiceState, after: VoiceState): string | null {
  if (after.note === before.note || after.phase !== "idle") return null;
  return after.note === NOTHING_HEARD || after.note === TOO_SHORT ? NOT_CAUGHT : null;
}

export function micBadge(state: VoiceState, ready = true, activity: ActivityKind | null = null, hint: string | null = null): MicBadge {
  if (!ready) return { text: "Not ready", look: "off", problem: false };
  if (serviceProblem(state.service)) return { text: "No voice", look: "off", problem: true };
  if (state.service === "unknown") return { text: "Opening…", look: "off", problem: false };
  if (state.phase === "hearing") return { text: "Hearing you", look: "hearing", problem: false };
  if (state.phase === "transcribing") return { text: "Transcribing", look: "busy", problem: false };
  if ((state.phase === "thinking" || state.phase === "answering") && activity !== null) return { text: ACTIVITY_LABELS[activity], look: "busy", problem: false };
  if (state.phase === "thinking") return { text: "Thinking", look: "busy", problem: false };
  if (state.phase === "answering") return { text: "Answering", look: "busy", problem: false };
  if (state.muted) return { text: "Muted", look: "muted", problem: false };
  if (micProblem(state.mic)) return { text: "No microphone", look: "off", problem: true };
  if (state.mic === "starting") return { text: "Opening…", look: "off", problem: false };
  if (state.mic === "blocked") return { text: "Tap to listen", look: "off", problem: false };
  if (hint !== null && state.phase === "idle") return { text: hint, look: "listening", problem: false };
  return { text: "Listening", look: "listening", problem: false };
}

export type MicSignLook = "listening" | "muted" | "unavailable" | "off";

export interface MicSign {
  text: string;
  look: MicSignLook;
}

export function micSign(state: VoiceState, ready = true): MicSign {
  if (!ready) return { text: "Off", look: "off" };
  if (serviceProblem(state.service)) return { text: "No voice", look: "unavailable" };
  if (state.muted) return { text: "Muted", look: "muted" };
  if (micProblem(state.mic)) return { text: "No mic", look: "unavailable" };
  if (state.service === "unknown" || state.mic === "starting") return { text: "Opening…", look: "off" };
  if (state.mic === "blocked") return { text: "Off", look: "off" };
  return { text: "Listening", look: "listening" };
}

export type ConversationCaption = { kind: "hearing" | "said" | "answer" | "note"; text: string };

export interface CaptionSource {
  state: VoiceState;
  saying: string | null;
  noted?: string | null;
  question: { status: string; answer: string; error: string | null; speech?: readonly unknown[] } | null;
}

export const NOTED_MS = 4000;
const NOTED_CHARS = 110;

export function notedLine(text: string): string {
  const first = (text.trim().split(/\n|(?<=[.!?])\s/)[0] ?? "").trim();
  if (first.length <= NOTED_CHARS) return `Noted: ${first}`;
  const cut = first.slice(0, NOTED_CHARS);
  const space = cut.lastIndexOf(" ");
  return `Noted: ${(space > NOTED_CHARS / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export function conversationCaption({ state, saying, noted, question }: CaptionSource): ConversationCaption | null {
  if (state.phase === "hearing" || state.phase === "transcribing") return { kind: "hearing", text: "" };
  if (noted) return { kind: "note", text: notedLine(noted) };
  if (state.questionId !== null && question?.status === "failed") return { kind: "note", text: `The answer failed. ${question.error ?? "No reason was given."}` };
  if (saying !== null && saying !== "") return { kind: "answer", text: saying };
  if (state.questionId !== null && question) {
    if (question.status === "done" && (question.speech?.length ?? 0) === 0 && question.answer.trim() !== "") return { kind: "answer", text: question.answer.trim() };
  }
  if (state.said !== "") return { kind: "said", text: state.said };
  if (state.note !== null) return { kind: "note", text: state.note };
  return null;
}
