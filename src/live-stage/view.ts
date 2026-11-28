import { NOT_THERE, type StageState } from "./machine.js";
import { touches } from "./messages.js";
import { restoreProgress, type RestoreProgress, type ShowStep } from "./target.js";

export type Tone = "ok" | "warn" | "bad" | "idle" | "busy";

export interface Pill {
  text: string;
  short: string;
  tone: Tone;
  action: "open" | "show" | null;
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
  kind: "offline" | "busy";
  text: string;
}

export interface Toast {
  kind: "warning" | "notice";
  text: string;
}

export interface StageView {
  pill: Pill | null;
  cover: Cover | null;
  banner: Banner | null;
  toasts: Toast[];
  back: "header" | "cover" | null;
}

const STARTING = "Starting the product and a browser for it…";

function pillOf(state: StageState): Pill | null {
  if (state.mode === "live") return null;
  if (state.mode === "going") {
    if (state.phase === "stopped") return { text: "Live page could not be opened", short: "Not opened", tone: "bad", action: null, title: state.problem ?? NOT_THERE };
    return { text: "Opening the live page", short: "Opening", tone: "busy", action: null, title: "The live page is being brought to this moment of the show" };
  }
  const status = state.status;
  switch (status?.state) {
    case undefined:
      return { text: "Live page: checking", short: "Live", tone: "idle", action: null, title: "Asking RECAPP about the live page" };
    case "waking":
      return { text: "Live page starting", short: "Starting", tone: "busy", action: "open", title: "The product and a browser are starting in the background" };
    case "restoring":
      return { text: "Live page following the show", short: "Following", tone: "busy", action: "open", title: "The live page is being brought to the moment on screen" };
    case "ready":
      if (status.offScript) {
        return { text: "The live page is off the show · show it", short: "Off the show", tone: "idle", action: "show", title: "The live page was changed after the show's last snapshot. Click to see it as it is." };
      }
      return { text: "Live page ready · click the page to try it", short: "Live ready", tone: "ok", action: "open", title: "Click the page to use the real product from this moment" };
    case "asleep":
      return { text: "Live page asleep · click the page to wake it", short: "Asleep", tone: "idle", action: "open", title: "The live page sleeps after ten minutes without use" };
    case "failed": {
      const reason = status.error ?? "it did not say why";
      return { text: `Live page did not start: ${reason}`, short: "Not started", tone: "idle", action: "open", title: `The live page did not start: ${reason}. Click the page to try again.` };
    }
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

function atSnapshot(state: StageState): boolean {
  const status = state.status;
  return status?.state === "ready" && state.target !== null && status.snapshotId === state.target && !status.offScript;
}

function coverOf(state: StageState, steps: readonly ShowStep[]): Cover | null {
  const status = state.status;
  if (state.mode === "going") {
    if (state.phase === "stopped") {
      return { kind: "stopped", title: "The live page could not be opened", detail: state.problem ?? NOT_THERE, progress: null, note: null, action: "Try again" };
    }
    if (atSnapshot(state)) return null;
    return {
      kind: "going",
      title: "Opening the live page",
      detail: goingDetail(state),
      progress: restoreProgress(status, state.target, steps),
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
  if (!state.connected) return { kind: "offline", text: state.status === null ? "Connecting to the live page…" : "The connection to the live page was lost. Reconnecting…" };
  if (state.status?.state === "waking") return { kind: "busy", text: "The live page is starting…" };
  if (state.status?.state === "restoring") return { kind: "busy", text: "The page is being brought to a moment of the show…" };
  return null;
}

function toastsOf(state: StageState, dismissed: string | null): Toast[] {
  if (state.mode !== "live") return [];
  const toasts: Toast[] = [];
  const warning = state.status?.state === "ready" ? state.status.warning : null;
  if (warning !== null && warning !== dismissed) toasts.push({ kind: "warning", text: warning });
  if (state.notice !== null && state.notice !== warning) toasts.push({ kind: "notice", text: state.notice });
  return toasts;
}

export function stageView(state: StageState, steps: readonly ShowStep[], dismissedWarning: string | null): StageView {
  const cover = coverOf(state, steps);
  const back = cover ? "cover" : state.mode === "live" ? "header" : null;
  return { pill: pillOf(state), cover, banner: bannerOf(state), toasts: toastsOf(state, dismissedWarning), back };
}
