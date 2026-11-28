export type ThinkingAbout = "general" | "part";

export const THINKING: readonly { text: string; about: ThinkingAbout }[] = [
  { text: "One moment, let me think about that.", about: "general" },
  { text: "Good question, let me check.", about: "general" },
  { text: "Let me look into that and come back to you.", about: "general" },
  { text: "Give me a moment to check the work.", about: "general" },
  { text: "Okay, let me find out.", about: "general" },
  { text: "Let me look at that part more closely.", about: "part" },
  { text: "Good question about this piece, let me check.", about: "part" },
  { text: "Let me see how that part works.", about: "part" },
];

export const THINKING_LINES: readonly string[] = THINKING.map((line) => line.text);

export function thinkingChoices(about: ThinkingAbout): number[] {
  return THINKING.flatMap((line, index) => (line.about === about ? [index] : []));
}

export function aboutOf(at: { openPath?: readonly string[]; selected?: unknown } | null | undefined): ThinkingAbout {
  return at && ((at.openPath?.length ?? 0) > 0 || at.selected !== undefined) ? "part" : "general";
}

export const THINKING_TEXT_MS = 2500;

export type ThinkingMode = "off" | "voiced" | "text";

export interface ThinkingState {
  mode: ThinkingMode;
  line: number | null;
  last: number | null;
  turn: number;
}

export type ThinkingEvent =
  | { type: "asked"; spoken: boolean; lines: number; voiced: boolean; about: ThinkingAbout; pick: number }
  | { type: "ended"; turn: number }
  | { type: "answer" }
  | { type: "interrupted" };

export type ThinkingEffect = { type: "play"; line: number; turn: number } | { type: "show"; line: number; turn: number; ms: number } | { type: "stop" } | { type: "hide" } | { type: "answer" };

export const NO_THINKING: ThinkingState = { mode: "off", line: null, last: null, turn: 0 };

export function pickLine(last: number | null, choices: readonly number[], pick: number): number {
  const allowed = choices.length > 1 ? choices.filter((choice) => choice !== last) : [...choices];
  if (allowed.length === 0) return 0;
  return allowed[Math.min(allowed.length - 1, Math.max(0, Math.floor(pick * allowed.length)))] ?? 0;
}

export function answerWaits(state: ThinkingState): boolean {
  return state.mode === "voiced";
}

export function thinkingStep(state: ThinkingState, event: ThinkingEvent): { state: ThinkingState; effects: ThinkingEffect[] } {
  switch (event.type) {
    case "asked": {
      if (!event.spoken) return { state, effects: [] };
      const line = pickLine(state.last, thinkingChoices(event.about), event.pick);
      const turn = state.turn + 1;
      const stop: ThinkingEffect[] = state.mode === "off" ? [] : [{ type: "stop" }];
      if (event.voiced && line < event.lines) return { state: { mode: "voiced", line, last: line, turn }, effects: [...stop, { type: "play", line, turn }] };
      return { state: { mode: "text", line, last: line, turn }, effects: [...stop, { type: "show", line, turn, ms: THINKING_TEXT_MS }] };
    }
    case "ended":
      if (event.turn !== state.turn || state.mode === "off") return { state, effects: [] };
      return { state: { ...state, mode: "off", line: null }, effects: [{ type: "hide" }, { type: "answer" }] };
    case "answer":
      if (state.mode !== "text") return { state, effects: [] };
      return { state: { ...state, mode: "off", line: null }, effects: [{ type: "hide" }] };
    case "interrupted":
      if (state.mode === "off") return { state, effects: [] };
      return { state: { ...state, mode: "off", line: null }, effects: [{ type: "stop" }] };
  }
}
