import type { RecapView } from "../recap.js";

export type Readiness = { ready: true } | { ready: false; reason: string };

export const DENIED = "RECAPP did not let this page in. Open it through the link that recapp start printed, which carries the viewer key.";
export const DENIED_FIELD = "Asking needs the viewer key.";
export const CROSS_SITE = "RECAPP refused the question because it came from another site. Reload this page from the address RECAPP runs at.";

export function crossSite(error: unknown): boolean {
  return typeof error === "string" && /cross-site/i.test(error);
}

export function readinessOf(recap: Pick<RecapView, "status" | "copyId" | "presentation" | "timeline">, showLoaded: boolean, denied: boolean): Readiness {
  if (denied) return { ready: false, reason: DENIED_FIELD };
  const hasShow = recap.presentation !== null && recap.timeline !== null && recap.timeline.segments.length > 0;
  if (!hasShow && recap.status === "failed") return { ready: false, reason: "This recap could not be prepared, so there is no show to ask about." };
  if (!hasShow) return { ready: false, reason: "You can ask once the show is ready." };
  if (!recap.copyId) return { ready: false, reason: "This recap has no copy of the thread to answer questions." };
  if (!showLoaded) return { ready: false, reason: "The show is loading." };
  return { ready: true };
}

export function refusalOf(status: number, error: unknown): string {
  const said = typeof error === "string" && error.trim() !== "" ? error : null;
  if (status === 403) return crossSite(error) ? CROSS_SITE : DENIED;
  if (status === 409) return said ?? "The recap is not ready for questions yet.";
  if (status === 429) return said ?? "Too many questions are waiting. Ask again when one of them is answered.";
  if (status === 404) return "This recap is no longer kept by RECAPP.";
  if (status >= 500) return `RECAPP could not take the question${said ? `: ${said}` : "."}`;
  return said ?? `RECAPP refused the question (${status}).`;
}
