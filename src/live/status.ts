import type { EmbedAddress } from "../embed/protocol.js";

export interface LiveStatus {
  state: "asleep" | "waking" | "ready" | "failed";
  error: string | null;
  embed?: EmbedAddress;
  signedIn?: { at: string; origin: string } | null;
}

export type LiveEvent = { type: "wake" } | { type: "woken" } | { type: "failed"; error: string } | { type: "slept" };

export const ASLEEP: LiveStatus = Object.freeze({ state: "asleep", error: null });

export function advance(status: LiveStatus, event: LiveEvent): LiveStatus {
  switch (event.type) {
    case "wake":
      if (status.state !== "asleep" && status.state !== "failed") return status;
      return { ...ASLEEP, state: "waking" };
    case "woken":
      return status.state === "waking" ? { ...status, state: "ready" } : status;
    case "failed":
      return status.state === "asleep" ? status : { ...ASLEEP, state: "failed", error: event.error };
    case "slept":
      return status.state === "asleep" ? status : { ...ASLEEP };
  }
}
