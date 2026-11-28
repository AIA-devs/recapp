import type { SpokenPart } from "../ask/types.js";
import type { Recap } from "../recap.js";
import { recapLanguage } from "./language.js";

export const BRIDGE_LINES = ["Now, let's get back to the demo.", "Okay, back to the demo.", "Alright, let's pick the demo up again.", "Good. Back to the demo."] as const;
export const BRIDGE_TITLE = "Back to the demo";
export const COVER_MS = 280;
export const SILENT_HOLD_MS = 900;
export const LINE_LIMIT_MS = 8000;

export interface RecapBridge {
  provider: string;
  voiceId: string;
  lines: SpokenPart[];
}

export function bridgeSpoken(recap: Pick<Recap, "narration" | "options" | "presentation" | "brief">): boolean {
  return (recap.narration?.clips.length ?? 0) > 0 && recapLanguage(recap) === "en";
}

export function bridgeKept(recap: Pick<Recap, "narration" | "bridge">): RecapBridge | null {
  const kept = recap.bridge;
  const narration = recap.narration;
  if (!kept || !narration || kept.voiceId !== narration.voiceId || kept.provider !== narration.provider) return null;
  return kept.lines.length === BRIDGE_LINES.length && kept.lines.every((line, index) => line.text === BRIDGE_LINES[index]) ? kept : null;
}

export type BridgePhase = "idle" | "covering" | "speaking";

export interface BridgeState {
  phase: BridgePhase;
  target: number;
  title: string;
  line: number | null;
  turn: number;
}

export type BridgeEvent =
  | { type: "back"; target: number; title: string; lines: number }
  | { type: "covered"; turn: number }
  | { type: "said"; turn: number }
  | { type: "cancel" };

export type BridgeEffect =
  | { type: "silence" }
  | { type: "coverFor"; ms: number; turn: number }
  | { type: "seek"; target: number }
  | { type: "say"; line: number; turn: number }
  | { type: "holdFor"; ms: number; turn: number }
  | { type: "stopLine" }
  | { type: "play"; target: number };

export const NO_BRIDGE: BridgeState = { phase: "idle", target: 0, title: "", line: null, turn: 0 };

export function bridgeStep(state: BridgeState, event: BridgeEvent): { state: BridgeState; effects: BridgeEffect[] } {
  switch (event.type) {
    case "back": {
      if (state.phase !== "idle") return { state, effects: [] };
      const turn = state.turn + 1;
      const line = event.lines > 0 ? (state.line === null ? 0 : (state.line + 1) % event.lines) : null;
      return { state: { phase: "covering", target: event.target, title: event.title, line, turn }, effects: [{ type: "silence" }, { type: "coverFor", ms: COVER_MS, turn }] };
    }
    case "covered":
      if (state.phase !== "covering" || event.turn !== state.turn) return { state, effects: [] };
      return {
        state: { ...state, phase: "speaking" },
        effects: [{ type: "seek", target: state.target }, state.line === null ? { type: "holdFor", ms: SILENT_HOLD_MS, turn: state.turn } : { type: "say", line: state.line, turn: state.turn }],
      };
    case "said":
      if (state.phase !== "speaking" || event.turn !== state.turn) return { state, effects: [] };
      return { state: { ...state, phase: "idle" }, effects: [{ type: "play", target: state.target }] };
    case "cancel":
      if (state.phase === "idle") return { state, effects: [] };
      return { state: { ...state, phase: "idle" }, effects: [{ type: "stopLine" }] };
  }
}
