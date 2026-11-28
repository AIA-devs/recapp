import { openedPart, sceneElement, type Entry } from "../ask/scene.js";
import type { SpokenPart } from "../ask/types.js";
import type { Phase } from "./view.js";

export const GUIDE_TEXT_MS = 4000;
export const GUIDE_WAIT_MS = 2500;
export const GUIDE_HOLD_MS = 1500;
export const GUIDE_LIMIT_MS = 9000;
export const GUIDE_KEPT = 1000;

export type GuideTarget = { kind: "inside"; openPath: string[] } | { kind: "picked"; id: string };

function ended(label: string): string {
  return /[.!?…]$/.test(label) ? label : `${label}.`;
}

export function insideLine(label: string): string {
  return `We are inside ${ended(label)} Ask what you want to know.`;
}

export function pickedLine(label: string): string {
  return `You picked ${ended(label)} What do you want to know about it?`;
}

export function spokenLabel(label: string): string {
  return label.replace(/\s*(?:→|->)\s*/g, " to ").replace(/\s+/g, " ").trim();
}

export function guideAllowed(phase: Phase | null, saying: boolean, bridging: boolean): boolean {
  if (saying || bridging) return false;
  return phase === null || phase === "idle" || phase === "answered";
}

export function guideQuery(pointIndex: number, target: GuideTarget): string {
  const query = new URLSearchParams({ point: String(pointIndex) });
  if (target.kind === "inside") for (const id of target.openPath) query.append("open", id);
  else query.set("pick", target.id);
  return query.toString();
}

export function guideTargetOf(query: URLSearchParams): { pointIndex: number; target: GuideTarget } | null {
  const point = query.get("point") ?? "";
  if (!/^\d{1,4}$/.test(point)) return null;
  const pointIndex = Number(point);
  const openPath = query.getAll("open");
  const picks = query.getAll("pick");
  if (openPath.length > 0 && picks.length === 0) return openPath.every((id) => id !== "") ? { pointIndex, target: { kind: "inside", openPath } } : null;
  const pick = picks[0];
  if (picks.length === 1 && openPath.length === 0 && pick !== undefined && pick !== "") return { pointIndex, target: { kind: "picked", id: pick } };
  return null;
}

export interface RecapGuide {
  provider: string;
  voiceId: string;
  lines: SpokenPart[];
}

export function guideTextOf(data: unknown, target: GuideTarget): string | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  if (target.kind === "inside") {
    const inner = openedPart(data as Entry, target.openPath)?.path.at(-1);
    return inner ? insideLine(spokenLabel(inner.label)) : null;
  }
  const found = sceneElement(data as Entry, target.id);
  return found ? pickedLine(spokenLabel(found.label)) : null;
}

export function keptGuideLine(guide: RecapGuide | null | undefined, voice: { provider: string; voiceId: string }, text: string): SpokenPart | null {
  if (!guide || guide.provider !== voice.provider || guide.voiceId !== voice.voiceId) return null;
  return guide.lines.find((line) => line.text === text) ?? null;
}

export function withGuideLine(guide: RecapGuide | null | undefined, voice: { provider: string; voiceId: string }, line: SpokenPart): RecapGuide {
  const same = guide && guide.provider === voice.provider && guide.voiceId === voice.voiceId ? guide.lines.filter((kept) => kept.text !== line.text) : [];
  return { provider: voice.provider, voiceId: voice.voiceId, lines: [...same, line].slice(-GUIDE_KEPT) };
}
