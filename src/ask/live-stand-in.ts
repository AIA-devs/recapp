import type { Beat } from "../presentation.js";

export interface LiveStatus {
  state: "asleep" | "waking" | "ready" | "restoring" | "failed";
  snapshotId: number | null;
  offScript: boolean;
  url: string | null;
  warning: string | null;
  error: string | null;
}

export interface LivePage {
  status(): LiveStatus;
  restore(snapshotId: number): Promise<void>;
  act(beat: Beat): Promise<{ url: string; status: number | null }>;
  look(): Promise<{ url: string; title: string; aria: string }>;
  screenshot(): Promise<Buffer>;
}

export function livePage(_recapId: string): LivePage {
  throw new Error("The live page is not available");
}
