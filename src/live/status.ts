import type { EmbedAddress } from "../embed/protocol.js";

export interface LiveStatus {
  state: "asleep" | "waking" | "ready" | "restoring" | "failed";
  snapshotId: number | null;
  offScript: boolean;
  url: string | null;
  warning: string | null;
  error: string | null;
  embed?: EmbedAddress | null;
  embedProblem?: string | null;
}

export type LiveEvent =
  | { type: "wake" }
  | { type: "woken" }
  | { type: "failed"; error: string }
  | { type: "restoring"; fresh: boolean }
  | { type: "reached"; snapshotId: number }
  | { type: "restored"; warning: string | null; offScript?: boolean }
  | { type: "warned"; warning: string | null }
  | { type: "acted" }
  | { type: "moved"; url: string | null }
  | { type: "slept" };

export const ASLEEP: LiveStatus = Object.freeze({ state: "asleep", snapshotId: null, offScript: false, url: null, warning: null, error: null });

export function advance(status: LiveStatus, event: LiveEvent): LiveStatus {
  switch (event.type) {
    case "wake":
      if (status.state !== "asleep" && status.state !== "failed") return status;
      return { ...ASLEEP, state: "waking" };
    case "woken":
      return status.state === "waking" ? { ...status, state: "ready" } : status;
    case "failed":
      return status.state === "asleep" ? status : { ...ASLEEP, state: "failed", error: event.error };
    case "restoring":
      if (status.state !== "ready" && status.state !== "restoring") return status;
      return {
        state: "restoring",
        snapshotId: event.fresh ? null : status.snapshotId,
        offScript: false,
        url: event.fresh ? null : status.url,
        warning: null,
        error: null,
      };
    case "reached":
      return status.state === "restoring" ? { ...status, snapshotId: event.snapshotId } : status;
    case "restored":
      return status.state === "restoring" ? { ...status, state: "ready", warning: event.warning, offScript: event.offScript ?? false } : status;
    case "warned":
      if (status.state !== "ready" && status.state !== "restoring") return status;
      return status.warning === event.warning ? status : { ...status, warning: event.warning };
    case "acted":
      return status.state === "ready" && !status.offScript ? { ...status, offScript: true } : status;
    case "moved":
      if (status.state !== "ready" && status.state !== "restoring") return status;
      return status.url === event.url ? status : { ...status, url: event.url };
    case "slept":
      return status.state === "asleep" ? status : { ...ASLEEP };
  }
}
