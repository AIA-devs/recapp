import type { StageState } from "./machine.js";
import { touches } from "./messages.js";
import { restoreProgress, type RestoreProgress } from "./target.js";

export type Tone = "ok" | "warn" | "bad" | "idle" | "busy";

export interface Pill {
  text: string;
  short: string;
  tone: Tone;
  action: "try" | "retry" | null;
  title: string;
}

export interface Cover {
  kind: "going" | "stopped" | "failed" | "asleep";
  title: string;
  detail: string;
  progress: RestoreProgress | null;
  note: string | null;
  action: string | null;
}

export interface Banner {
  kind: "offline" | "busy" | "outside";
  text: string;
}

export interface Toast {
  kind: "warning" | "refused" | "dropped";
  text: string;
}

export interface StageView {
  pill: Pill | null;
  cover: Cover | null;
  banner: Banner | null;
  toasts: Toast[];
}

const STARTING = "Starting the product and a browser for it…";

function pillOf(state: StageState): Pill | null {
  if (state.mode === "live") return null;
  if (state.mode === "going" && state.phase === "stopped") return { text: "Live page could not be opened", short: "Failed", tone: "bad", action: null, title: "The live page could not be opened" };
  if (state.mode === "going") return { text: "Opening the live page", short: "Opening", tone: "busy", action: null, title: "The live page is being brought to this moment of the show" };
  const status = state.status;
  if (!state.connected) {
    const text = status === null ? "Live page: connecting" : "Live page: reconnecting";
    return { text, short: "Live", tone: "idle", action: null, title: "Connecting to the live page" };
  }
  switch (status?.state) {
    case undefined:
    case "waking":
      return { text: "Live page starting", short: "Starting", tone: "busy", action: null, title: "The product and a browser are starting in the background" };
    case "ready":
      return { text: "Live page ready · click the page to try it", short: "Live ready", tone: "ok", action: "try", title: "Click the page to use the real product from this moment" };
    case "restoring":
      return { text: "Live page restoring", short: "Restoring", tone: "busy", action: null, title: "The live page is being brought to a moment of the show" };
    case "asleep":
      return { text: "Live page asleep · click the page to wake it", short: "Asleep", tone: "idle", action: "try", title: "The live page sleeps after ten minutes without use" };
    case "failed":
      return { text: "Live page failed · try again", short: "Failed", tone: "bad", action: "retry", title: status.error ?? "The live page failed" };
  }
}

function goingDetail(state: StageState): string {
  if (!state.connected) return "Connecting to RECAPP…";
  switch (state.status?.state) {
    case "restoring":
      return "Replaying the show up to this moment";
    case "ready":
      return "Bringing the page to this moment of the show…";
    default:
      return STARTING;
  }
}

function coverOf(state: StageState, snapshotIds: readonly number[]): Cover | null {
  const status = state.status;
  if (state.mode === "going") {
    if (state.phase === "stopped") {
      const reason = state.refused ?? (status?.state === "failed" ? status.error : null) ?? (status?.state === "asleep" ? "It was put to sleep before it was ready." : null);
      return { kind: "stopped", title: "The live page could not be opened", detail: reason ?? "Something went wrong while it was opening.", progress: null, note: null, action: "Try again" };
    }
    return {
      kind: "going",
      title: "Opening the live page",
      detail: goingDetail(state),
      progress: restoreProgress(status, state.target, snapshotIds),
      note: state.held.some(touches) ? "Your click goes through as soon as the page is there." : null,
      action: null,
    };
  }
  if (state.mode !== "live") return null;
  if (status?.state === "failed") return { kind: "failed", title: "The live page stopped", detail: status.error ?? "It stopped without saying why.", progress: null, note: null, action: "Start it again" };
  if (status?.state === "asleep") {
    return {
      kind: "asleep",
      title: "The live page is asleep",
      detail: "It sleeps after ten minutes without use. Wake it to go on from this moment of the show.",
      progress: null,
      note: null,
      action: "Wake it",
    };
  }
  return null;
}

function bannerOf(state: StageState): Banner | null {
  if (state.mode !== "live") return null;
  if (!state.connected) return { kind: "offline", text: "The connection to the live page was lost. Reconnecting…" };
  const status = state.status;
  if (status?.state === "waking") return { kind: "busy", text: "The live page is starting…" };
  if (status?.state === "restoring") return { kind: "busy", text: "The page is being brought to a moment of the show…" };
  if (status?.state === "ready" && state.cause === "outside") return { kind: "outside", text: "The page is being changed by the agent or another viewer. Click it to take over." };
  return null;
}

function toastsOf(state: StageState, dismissed: string | null): Toast[] {
  if (state.mode !== "live") return [];
  const toasts: Toast[] = [];
  const warning = state.status?.warning ?? null;
  if (warning !== null && warning !== dismissed && state.status?.state === "ready") toasts.push({ kind: "warning", text: warning });
  if (state.refused !== null) toasts.push({ kind: "refused", text: `The live page refused that: ${state.refused}` });
  if (state.dropped) toasts.push({ kind: "dropped", text: "Your click was not sent, because the page could not be brought to this moment of the show." });
  return toasts;
}

export function stageView(state: StageState, snapshotIds: readonly number[], dismissedWarning: string | null): StageView {
  return { pill: pillOf(state), cover: coverOf(state, snapshotIds), banner: bannerOf(state), toasts: toastsOf(state, dismissedWarning) };
}
