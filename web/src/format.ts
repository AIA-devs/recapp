import type { ItemStatus, RecapStatus, StageStatus } from "../../src/recap.js";

export type Tone = "ok" | "warn" | "bad" | "idle" | "accent";

export interface Label {
  text: string;
  tone: Tone;
}

export const RECAP_STATUS: Record<RecapStatus, Label> = {
  preparing: { text: "Preparing", tone: "accent" },
  ready: { text: "Ready", tone: "ok" },
  failed: { text: "Failed", tone: "bad" },
};

export const STAGE_STATUS: Record<StageStatus, Label> = {
  pending: { text: "Waiting", tone: "idle" },
  running: { text: "Running", tone: "accent" },
  done: { text: "Done", tone: "ok" },
  failed: { text: "Failed", tone: "bad" },
};

export const NOT_RUN: Label = { text: "Not run", tone: "idle" };

export const ITEM_STATUS: Record<ItemStatus, Label> = {
  done: { text: "Done", tone: "ok" },
  done_differently: { text: "Done differently", tone: "warn" },
  partly_done: { text: "Partly done", tone: "warn" },
  not_done: { text: "Not done", tone: "bad" },
  not_verified: { text: "Not checked", tone: "idle" },
};

const STAGE_NAMES: Record<string, string> = {
  links: "Pull requests",
  brief: "Brief",
  choice: "What to cover",
  script: "Show script",
  visuals: "Visuals",
  app: "Product start",
  snapshots: "Snapshots",
};

export function stageName(name: string): string {
  return STAGE_NAMES[name] ?? name.charAt(0).toUpperCase() + name.slice(1);
}

export function stagesLabel(numbers: number[]): string {
  const [only] = numbers;
  if (numbers.length <= 1) return `Stage ${only ?? 1}`;
  return `Stages ${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
}

export function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const seconds = total % 60;
  return `${Math.floor(total / 60)}:${seconds < 10 ? "0" : ""}${seconds}`;
}

export function took(startedAt: string | null, finishedAt: string | null): string | null {
  if (!startedAt || !finishedAt) return null;
  return `${Math.max(0, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 1000))} s`;
}

export function runningFor(startedAt: string | null, now: number): string | null {
  if (!startedAt) return null;
  const total = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  if (!Number.isFinite(total)) return null;
  if (total < 60) return `${total} s`;
  return `${Math.floor(total / 60)} min ${total % 60 < 10 ? "0" : ""}${total % 60} s`;
}

export function percent(share: number): string {
  return `${Math.min(100, Math.max(0, share * 100))}%`;
}

export function projectName(cwd: string): string {
  const parts = cwd.split(/[\\/]+/).filter((part) => part !== "");
  return parts[parts.length - 1] ?? "";
}
