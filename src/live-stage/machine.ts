import type { LiveStatus } from "../live/status.js";
import { collapse, touches, type ClientMessage, type InputMessage } from "./messages.js";

export type StageMode = "show" | "going" | "live" | "returning";
export type LiveCause = "viewer" | "outside" | "app";
export type GoingPhase = "connecting" | "asked" | "stopped";

export interface ShowMoment {
  time: number;
  playing: boolean;
  target: number | null;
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
  held: InputMessage[];
  refused: string | null;
  dropped: boolean;
  acting: boolean;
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
  | { type: "dismiss" };

export type PlayerCommand = { type: "pause" } | { type: "resume"; time: number; playing: boolean };

export interface StageStep {
  state: StageState;
  send: ClientMessage[];
  player: PlayerCommand | null;
  wake: boolean;
}

export const MAX_HELD = 200;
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
  held: [],
  refused: null,
  dropped: false,
  acting: false,
});

const PAUSE: PlayerCommand = { type: "pause" };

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

function onShow(state: StageState): StageState {
  return { ...state, mode: "show", cause: null, target: null, phase: null, restoring: false, held: [], refused: null, dropped: false };
}

function restore(target: number): ClientMessage {
  return { type: "restore", snapshotId: target };
}

function sendInput(state: StageState, input: InputMessage[]): StageStep {
  return step({ ...state, acting: state.acting || input.some(touches) }, { send: input });
}

function arrive(state: StageState): StageStep {
  const exact = state.status?.snapshotId === state.target;
  const landed: StageState = { ...state, mode: "live", phase: null, restoring: false, held: [], dropped: !exact && state.held.some(touches) };
  return exact ? sendInput(landed, state.held) : step(landed);
}

function go(state: StageState, input: InputMessage[], now: ShowMoment, cause: LiveCause, keepLeft: boolean): StageStep {
  const left = keepLeft && state.left ? state.left : now;
  if (left.target === null) return step(state);
  const player = state.mode === "show" || state.mode === "returning" ? PAUSE : null;
  const going: StageState = {
    ...state,
    mode: "going",
    cause,
    left,
    target: left.target,
    phase: "connecting",
    restoring: false,
    held: hold([], input),
    refused: null,
    dropped: false,
  };
  if (!state.connected) return step(going, { player });
  const asked: StageState = { ...going, phase: "asked" };
  if (atTarget(state.status, left.target)) {
    const live = sendInput({ ...asked, mode: "live", phase: null, held: [] }, going.held);
    return { ...live, send: [restore(left.target), ...live.send], player };
  }
  return step(asked, { send: [restore(left.target)], player });
}

function onStatus(state: StageState, status: LiveStatus, now: ShowMoment): StageStep {
  const previous = state.status;
  const expected = state.acting && status.offScript;
  const next: StageState = { ...state, status, acting: status.state === "restoring" || status.offScript ? false : state.acting };
  if (state.mode === "show") {
    const turned = status.state === "ready" && status.offScript && previous !== null && !previous.offScript;
    if (turned && !expected && now.target !== null) {
      return step({ ...next, mode: "live", cause: "outside", left: now, target: now.target, phase: null, held: [], refused: null, dropped: false }, { player: PAUSE });
    }
    return step(next);
  }
  if (state.mode !== "going" || state.phase !== "asked") return step(next);
  if (status.state === "restoring") return step({ ...next, restoring: true });
  if (stopped(status)) return step({ ...next, phase: "stopped", restoring: false, held: [] });
  if (status.state !== "ready") return step(next);
  if (atTarget(status, state.target)) return arrive(next);
  if (state.restoring && status.warning !== null) return arrive(next);
  return step(next);
}

export function stepStage(state: StageState, event: StageEvent, now: ShowMoment): StageStep {
  switch (event.type) {
    case "connected": {
      const next: StageState = { ...state, connected: true };
      if (state.mode !== "going" || state.phase !== "connecting" || state.target === null) return step(next);
      return step({ ...next, phase: "asked", restoring: false }, { send: [restore(state.target)] });
    }
    case "disconnected": {
      const next: StageState = { ...state, connected: false };
      if (state.mode === "going" && state.phase === "asked") return step({ ...next, phase: "connecting", restoring: false });
      return step(next);
    }
    case "status":
      return onStatus(state, event.status, now);
    case "refused":
      if (state.mode === "going" && event.request === "restore") return step({ ...state, phase: "stopped", restoring: false, held: [], refused: event.reason });
      if (state.mode === "live") return step({ ...state, refused: event.reason });
      return step(state);
    case "input": {
      if (event.input.length === 0) return step(state);
      const touching = event.input.some(touches);
      if (state.mode === "show") return touching ? go(state, event.input, now, "viewer", false) : step(state);
      if (state.mode === "going") return state.phase === "stopped" ? step(state) : step({ ...state, held: hold(state.held, event.input) });
      if (state.mode === "live") {
        if (state.connected && state.status?.state === "ready") return sendInput({ ...state, cause: touching ? "viewer" : state.cause, dropped: false, refused: null }, event.input);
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
      if (state.connected && awake(state.status) && now.target !== null) {
        return step({ ...state, mode: "live", cause: "app", left: now, target: now.target, phase: null, held: [], refused: null, dropped: false }, { player: PAUSE });
      }
      return go(state, [], now, "app", false);
    case "showSnapshots":
      return state.mode === "going" || state.mode === "live" ? step(onShow(state)) : step(state);
    case "back": {
      if (state.mode !== "going" && state.mode !== "live") return step(state);
      const left = state.left;
      if (!left) return step(onShow(state));
      return step({ ...onShow(state), mode: "returning" }, { player: { type: "resume", time: left.time, playing: left.playing } });
    }
    case "returned":
      return state.mode === "returning" ? step({ ...state, mode: "show" }) : step(state);
    case "retry": {
      if (state.mode === "going" && state.target !== null) {
        const retried: StageState = { ...state, phase: "connecting", restoring: false, held: [], refused: null };
        if (!state.connected) return step(retried);
        return step({ ...retried, phase: "asked" }, { send: [restore(state.target)] });
      }
      if (state.mode === "live") return stopped(state.status) && state.connected ? go(state, [], now, state.cause ?? "viewer", true) : step(state);
      if (stopped(state.status)) return step({ ...state, refused: null }, { wake: true });
      return step(state);
    }
    case "dismiss":
      return step({ ...state, refused: null, dropped: false });
  }
}
