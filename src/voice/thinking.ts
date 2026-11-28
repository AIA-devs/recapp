export const THINKING_LINES = [
  "One moment, let me think about that.",
  "Give me a second, I'll look into it.",
  "Let me check that and come right back.",
  "Just a moment, I'm on it.",
] as const;

export const THINKING_TEXT_MS = 2500;

export type ThinkingMode = "off" | "voiced" | "text";

export interface ThinkingState {
  mode: ThinkingMode;
  line: number | null;
  last: number | null;
  turn: number;
}

export type ThinkingEvent =
  | { type: "asked"; spoken: boolean; lines: number; voiced: boolean; pick: number }
  | { type: "ended"; turn: number }
  | { type: "answer" }
  | { type: "interrupted" };

export type ThinkingEffect = { type: "play"; line: number; turn: number } | { type: "show"; line: number; turn: number; ms: number } | { type: "stop" } | { type: "hide" } | { type: "answer" };

export const NO_THINKING: ThinkingState = { mode: "off", line: null, last: null, turn: 0 };

export function pickLine(last: number | null, count: number, pick: number): number {
  if (count <= 1) return 0;
  const choices = last === null || last >= count ? count : count - 1;
  const step = Math.min(choices - 1, Math.max(0, Math.floor(pick * choices)));
  if (last === null || last >= count) return step;
  return (last + 1 + step) % count;
}

export function answerWaits(state: ThinkingState): boolean {
  return state.mode === "voiced";
}

export function thinkingStep(state: ThinkingState, event: ThinkingEvent): { state: ThinkingState; effects: ThinkingEffect[] } {
  switch (event.type) {
    case "asked": {
      if (!event.spoken) return { state, effects: [] };
      const line = pickLine(state.last, Math.max(event.lines, THINKING_LINES.length), event.pick);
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
