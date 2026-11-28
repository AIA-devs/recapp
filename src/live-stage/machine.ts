import type { LiveStatus } from "../live/status.js";
import { collapse, touches, type ClientMessage, type InputMessage } from "./messages.js";

export type StageMode = "show" | "going" | "live" | "returning";
export type LiveCause = "viewer" | "app";
export type GoingPhase = "connecting" | "asked" | "stopped";

export interface ShowMoment {
  time: number;
  playing: boolean;
  target: number | null;
  exact: boolean;
}

export interface StageState {
  mode: StageMode;
  cause: LiveCause | null;
  status: LiveStatus | null;
  connected: boolean;
  left: ShowMoment | null;
  target: number | null;
  phase: GoingPhase | null;
  restoring: boolean;
  reasked: boolean;
  progress: number;
  held: InputMessage[];
  problem: string | null;
  notice: string | null;
}

export type StageEvent =
  | { type: "connected" }
  | { type: "disconnected" }
  | { type: "status"; status: LiveStatus }
  | { type: "refused"; request: string; reason: string }
  | { type: "input"; input: InputMessage[] }
  | { type: "show"; time: number; playing: boolean }
  | { type: "open" }
  | { type: "showLive" }
  | { type: "showSnapshots" }
  | { type: "back" }
  | { type: "returned" }
  | { type: "retry" }
  | { type: "timeout"; progress: number }
  | { type: "dismiss" };

export type PlayerCommand = { type: "leave"; time: number } | { type: "back" };

export interface StageStep {
  state: StageState;
  send: ClientMessage[];
  player: PlayerCommand | null;
  wake: boolean;
}

export const MAX_HELD = 200;
export const REPLACED =
  "Another viewer or the agent took the live page to another moment of the show while it was opening, so it is not at this moment.";
export const TOO_LONG = "The live page took too long to get to this moment of the show.";
export const NOT_THERE = "The live page could not be brought to this moment of the show.";
export const SLEPT = "The live page went to sleep before it was ready.";
export const NOT_SENT = "Your click was not sent, because the live page is not quite what the show had on screen: the show had already moved the page on for its next step. Click again on the live page.";
const SAME_TIME_MS = 1;

export const INITIAL_STAGE: StageState = Object.freeze({
  mode: "show",
  cause: null,
  status: null,
  connected: false,
  left: null,
  target: null,
  phase: null,
  restoring: false,
  reasked: false,
  progress: 0,
  held: [],
  problem: null,
  notice: null,
});

function step(state: StageState, extra: Partial<Omit<StageStep, "state">> = {}): StageStep {
  return { state, send: extra.send ?? [], player: extra.player ?? null, wake: extra.wake ?? false };
}

function awake(status: LiveStatus | null): boolean {
  return status?.state === "waking" || status?.state === "ready" || status?.state === "restoring";
}

function stopped(status: LiveStatus | null): boolean {
  return status?.state === "asleep" || status?.state === "failed";
}

function atTarget(status: LiveStatus | null, target: number | null): boolean {
  return status?.state === "ready" && target !== null && status.snapshotId === target && !status.offScript;
}

function hold(held: InputMessage[], input: InputMessage[]): InputMessage[] {
  const next = [...held];
  for (const message of input) {
    if (next.length >= MAX_HELD) break;
    collapse(next, message);
  }
  return next;
}

function restore(target: number): ClientMessage {
  return { type: "restore", snapshotId: target };
}

function onShow(state: StageState): StageState {
  return { ...state, mode: "show", cause: null, target: null, phase: null, restoring: false, reasked: false, held: [], problem: null, notice: null };
}

function halt(state: StageState, problem: string): StageStep {
  return step({ ...state, phase: "stopped", restoring: false, held: [], problem, progress: state.progress + 1 });
}

function arrive(state: StageState): StageStep {
  const landed: StageState = { ...state, mode: "live", phase: null, restoring: false, reasked: false, held: [], problem: null };
  if (state.left?.exact === false && state.held.some(touches)) return step({ ...landed, notice: NOT_SENT });
  return step(landed, { send: state.held });
}

function ask(state: StageState, target: number, extra: Partial<StageState> = {}): StageStep {
  return step({ ...state, phase: "asked", restoring: false, problem: null, progress: state.progress + 1, ...extra }, { send: [restore(target)] });
}

function go(state: StageState, input: InputMessage[], now: ShowMoment, cause: LiveCause, keepLeft: boolean): StageStep {
  const left = keepLeft && state.left ? state.left : now;
  if (left.target === null) return step(state);
  const fromShow = state.mode === "show" || state.mode === "returning";
  const player: PlayerCommand | null = fromShow ? { type: "leave", time: left.time } : null;
  const going: StageState = {
    ...state,
    mode: "going",
    cause,
    left,
    target: left.target,
    phase: "connecting",
    restoring: false,
    reasked: false,
    progress: state.progress + 1,
    held: hold([], input),
    problem: null,
    notice: null,
  };
  if (!state.connected) return { ...step(going), player };
  if (atTarget(state.status, left.target)) {
    const landed = arrive(going);
    return { ...landed, send: [restore(left.target), ...landed.send], player };
  }
  return { ...ask(going, left.target), player };
}

function onStatus(state: StageState, status: LiveStatus): StageStep {
  const next: StageState = { ...state, status };
  if (state.mode !== "going" || state.phase !== "asked" || state.target === null) return step(next);
  if (status.state === "restoring") return step({ ...next, restoring: true, progress: state.progress + 1 });
  if (status.state === "waking") return step({ ...next, progress: state.progress + 1 });
  if (status.state === "failed") return halt(next, status.error ?? NOT_THERE);
  if (status.state === "asleep") return halt(next, SLEPT);
  if (atTarget(status, state.target)) return arrive(next);
  if (!state.restoring) return step(next);
  if (status.offScript) return halt(next, status.warning ?? NOT_THERE);
  if (state.reasked) return halt(next, REPLACED);
  return ask(next, state.target, { reasked: true });
}

export function stepStage(state: StageState, event: StageEvent, now: ShowMoment): StageStep {
  switch (event.type) {
    case "connected": {
      const next: StageState = { ...state, connected: true };
      if (state.mode !== "going" || state.phase !== "connecting" || state.target === null) return step(next);
      return ask(next, state.target);
    }
    case "disconnected": {
      const next: StageState = { ...state, connected: false };
      if (state.mode === "going" && state.phase === "asked") return step({ ...next, phase: "connecting", restoring: false });
      return step(next);
    }
    case "status":
      return onStatus(state, event.status);
    case "refused":
      if (state.mode === "going" && event.request === "restore" && state.phase !== null) return halt(state, event.reason);
      if (state.mode === "live" && event.request !== "restore" && event.reason !== state.status?.warning) return step({ ...state, notice: event.reason });
      return step(state);
    case "input": {
      if (event.input.length === 0) return step(state);
      const touching = event.input.some(touches);
      if (state.mode === "show") return touching ? go(state, event.input, now, "viewer", false) : step(state);
      if (state.mode === "going") return state.phase === "stopped" ? step(state) : step({ ...state, held: hold(state.held, event.input) });
      if (state.mode === "live") {
        if (state.connected && state.status?.state === "ready") {
          return step(touching && state.cause !== "viewer" ? { ...state, cause: "viewer" } : state, { send: event.input });
        }
        if (state.connected && stopped(state.status) && touching) return go(state, [], now, "viewer", true);
      }
      return step(state);
    }
    case "show": {
      if ((state.mode !== "going" && state.mode !== "live") || !state.left) return step(state);
      if (!event.playing && Math.abs(event.time - state.left.time) < SAME_TIME_MS) return step(state);
      return step(onShow(state));
    }
    case "open":
      return state.mode === "show" || state.mode === "returning" ? go(state, [], now, "viewer", false) : step(state);
    case "showLive":
      if (state.mode !== "show" && state.mode !== "returning") return step(state);
      if (awake(state.status) && now.target !== null) {
        return step({ ...onShow(state), mode: "live", cause: "app", left: now, target: now.target }, { player: { type: "leave", time: now.time } });
      }
      return go(state, [], now, "app", false);
    case "showSnapshots":
      return state.mode === "going" || state.mode === "live" ? step(onShow(state)) : step(state);
    case "back":
      if (state.mode !== "going" && state.mode !== "live") return step(state);
      return step({ ...onShow(state), mode: "returning" }, { player: { type: "back" } });
    case "returned":
      return state.mode === "returning" ? step({ ...state, mode: "show" }) : step(state);
    case "retry": {
      if (state.mode === "going" && state.target !== null) {
        const retried: StageState = { ...state, phase: "connecting", restoring: false, reasked: false, held: [], problem: null, progress: state.progress + 1 };
        return state.connected ? ask(retried, state.target) : step(retried);
      }
      if (state.mode === "live") return stopped(state.status) && state.connected ? go(state, [], now, state.cause ?? "viewer", true) : step(state);
      return state.mode === "show" && stopped(state.status) ? step(state, { wake: true }) : step(state);
    }
    case "timeout":
      if (state.mode !== "going" || state.phase === "stopped" || event.progress !== state.progress) return step(state);
      return halt(state, TOO_LONG);
    case "dismiss":
      return step({ ...state, notice: null });
  }
}
