import { isGoOn } from "../conversation/goOn.js";

export type MicState = "starting" | "ready" | "blocked" | "insecure" | "unsupported" | "denied" | "missing" | "failed";
export type ServiceState = "unknown" | "ready" | "off" | "unreachable";
export type Phase = "idle" | "hearing" | "transcribing" | "thinking" | "answering" | "answered";

export const RESUME_AFTER_MS = 1500;
export const NOTHING_HEARD = "I did not catch any words, so nothing was asked.";
export const TOO_SHORT = "That was too short to be a question.";

export interface VoiceState {
  mic: MicState;
  service: ServiceState;
  handsFree: boolean;
  muted: boolean;
  holding: boolean;
  phase: Phase;
  turn: number;
  said: string;
  questionId: string | null;
  note: string | null;
}

export type VoiceEvent =
  | { type: "mic"; mic: MicState }
  | { type: "service"; service: ServiceState }
  | { type: "handsFree"; on: boolean }
  | { type: "mute"; on: boolean }
  | { type: "hold" }
  | { type: "release" }
  | { type: "speechStart" }
  | { type: "speechDropped" }
  | { type: "speechEnd" }
  | { type: "transcript"; turn: number; text: string }
  | { type: "transcribeFailed"; turn: number; reason: string }
  | { type: "asked"; turn: number; id: string }
  | { type: "askFailed"; turn: number; reason: string }
  | { type: "answerStarted"; id: string }
  | { type: "answerFinished"; id: string; failed: boolean; moved: boolean; goOn?: boolean }
  | { type: "showPlaying" }
  | { type: "stay" }
  | { type: "resume" };

export type VoiceEffect =
  | { type: "listen"; open: boolean; held: boolean }
  | { type: "leaveShow"; turn: number }
  | { type: "stopAnswer" }
  | { type: "transcribe"; turn: number }
  | { type: "ask"; turn: number; text: string }
  | { type: "resumeIn"; ms: number }
  | { type: "cancelResume" }
  | { type: "backToShow"; exact: boolean }
  | { type: "goOn" };

export interface Step {
  state: VoiceState;
  effects: VoiceEffect[];
}

export function initialVoice(preferences: { handsFree?: boolean; muted?: boolean } = {}): VoiceState {
  return {
    mic: "starting",
    service: "unknown",
    handsFree: preferences.handsFree ?? true,
    muted: preferences.muted ?? false,
    holding: false,
    phase: "idle",
    turn: 0,
    said: "",
    questionId: null,
    note: null,
  };
}

export function usable(state: VoiceState): boolean {
  return state.mic === "ready" && state.service === "ready";
}

export function listening(state: VoiceState): boolean {
  return usable(state) && !state.muted && state.handsFree;
}

function listen(state: VoiceState): VoiceEffect {
  return { type: "listen", open: listening(state), held: usable(state) && !state.muted && state.holding };
}

function settle(before: VoiceState, state: VoiceState, effects: VoiceEffect[] = []): Step {
  const was = listen(before);
  const now = listen(state);
  if (was.type === "listen" && now.type === "listen" && (was.open !== now.open || was.held !== now.held)) return { state, effects: [now, ...effects] };
  return { state, effects };
}

export function voiceStep(state: VoiceState, event: VoiceEvent): Step {
  switch (event.type) {
    case "mic":
      return settle(state, { ...state, mic: event.mic, holding: event.mic === "ready" ? state.holding : false });
    case "service":
      return settle(state, { ...state, service: event.service });
    case "handsFree":
      return settle(state, { ...state, handsFree: event.on, holding: false });
    case "mute":
      return settle(state, { ...state, muted: event.on, holding: false });
    case "hold":
      if (!usable(state) || state.muted || state.handsFree || state.holding) return { state, effects: [] };
      return settle(state, { ...state, holding: true });
    case "release":
      if (!state.holding) return { state, effects: [] };
      return settle(state, { ...state, holding: false });
    case "speechStart": {
      const turn = state.turn + 1;
      return {
        state: { ...state, phase: "hearing", turn, said: "", questionId: null, note: null },
        effects: [{ type: "cancelResume" }, { type: "stopAnswer" }, { type: "leaveShow", turn }],
      };
    }
    case "speechDropped":
      if (state.phase !== "hearing") return { state, effects: [] };
      return { state: { ...state, phase: "idle", note: TOO_SHORT }, effects: [{ type: "backToShow", exact: true }] };
    case "speechEnd":
      if (state.phase !== "hearing") return { state, effects: [] };
      return { state: { ...state, phase: "transcribing" }, effects: [{ type: "transcribe", turn: state.turn }] };
    case "transcript": {
      const text = event.text.trim();
      if (event.turn !== state.turn) return { state, effects: text === "" || isGoOn(text) ? [] : [{ type: "ask", turn: event.turn, text }] };
      if (state.phase !== "transcribing") return { state, effects: [] };
      if (text === "") return { state: { ...state, phase: "idle", note: NOTHING_HEARD }, effects: [{ type: "backToShow", exact: true }] };
      if (isGoOn(text)) return { state: { ...state, phase: "idle", said: text }, effects: [{ type: "goOn" }] };
      return { state: { ...state, phase: "thinking", said: text }, effects: [{ type: "ask", turn: event.turn, text }] };
    }
    case "transcribeFailed":
      if (event.turn !== state.turn || state.phase !== "transcribing") return { state, effects: [] };
      return { state: { ...state, phase: "idle", note: event.reason }, effects: [] };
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
      if (state.phase === "hearing" || state.phase === "transcribing") return { state, effects: [{ type: "cancelResume" }] };
      return { state: { ...state, phase: "idle", said: "", questionId: null, note: null }, effects: [{ type: "cancelResume" }, { type: "stopAnswer" }] };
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

export const HOLD_KEY_LABEL = "V";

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
  if (!state.handsFree) return { text: `Hold the microphone or the ${HOLD_KEY_LABEL} key and speak.`, tone: "idle" };
  return { text: state.phase === "answered" ? "Listening. Ask more, or the show goes on." : "Listening. Just ask.", tone: "live" };
}

export type MicLook = "off" | "muted" | "listening" | "hearing" | "busy" | "hold";

export interface MicBadge {
  text: string;
  look: MicLook;
  problem: boolean;
}

export type ActivityKind = "change" | "page" | "visual" | "code" | "thinking";

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  change: "Writing down your change",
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
  if (hint !== null && state.phase === "idle") return { text: hint, look: state.handsFree ? "listening" : "hold", problem: false };
  if (!state.handsFree) return { text: `Hold to speak (${HOLD_KEY_LABEL})`, look: "hold", problem: false };
  return { text: "Listening", look: "listening", problem: false };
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
