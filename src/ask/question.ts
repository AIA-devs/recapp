import type { SelectedElement } from "../player/visual.js";
import type { Recap } from "../recap.js";
import type { Moment } from "./types.js";

export const MAX_QUESTION_CHARS = 4000;
const MAX_DESCRIPTION_CHARS = 4000;

export type QuestionRecap = Pick<Recap, "presentation" | "timeline" | "snapshots">;

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function isIndex(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export type Entry = Record<string, unknown>;

export function entries(value: unknown): Entry[] {
  return Array.isArray(value) ? value.filter((item): item is Entry => typeof item === "object" && item !== null && !Array.isArray(item)) : [];
}

function levelsOf(level: Entry): Entry[] {
  const nested = entries(level.nodes).flatMap((node) => (typeof node.inside === "object" && node.inside !== null && !Array.isArray(node.inside) ? levelsOf(node.inside as Entry) : []));
  return [level, ...nested];
}

function words(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function sceneElement(data: Entry, id: string): { label: string; type: "node" | "edge" | "group" } | null {
  const levels = levelsOf(data);
  const labels = new Map<string, string>();
  for (const node of levels.flatMap((level) => entries(level.nodes))) {
    if (typeof node.id === "string" && !labels.has(node.id)) labels.set(node.id, words(node.label) ?? node.id);
  }
  const node = labels.get(id);
  if (node !== undefined) return { label: node, type: "node" };
  for (const edge of levels.flatMap((level) => entries(level.edges))) {
    if (typeof edge.from !== "string" || typeof edge.to !== "string") continue;
    const edgeId = typeof edge.id === "string" ? edge.id : `${edge.from}->${edge.to}`;
    if (edgeId !== id) continue;
    return { label: words(edge.label) ?? `${labels.get(edge.from) ?? edge.from} → ${labels.get(edge.to) ?? edge.to}`, type: "edge" };
  }
  for (const group of levels.flatMap((level) => entries(level.groups))) {
    if (group.id === id) return { label: words(group.label) ?? id, type: "group" };
  }
  return null;
}

function selectedOf(raw: unknown, data: Entry | null): SelectedElement {
  const value = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  if (typeof value.id !== "string" || value.id === "" || (value.text !== undefined && typeof value.text !== "string")) {
    throw new RequestError(400, '"at.selected" must be an element of the visual of that point, with its "id" and "text"');
  }
  if (!data) throw new RequestError(400, '"at.selected" was sent, but that point has no visual');
  const found = sceneElement(data, value.id);
  if (!found) throw new RequestError(400, '"at.selected" is not an element of the visual of that point');
  const text = typeof value.text === "string" ? value.text.slice(0, MAX_DESCRIPTION_CHARS) : "";
  return { id: value.id, label: found.label, type: found.type, text };
}

export function parseQuestion(body: unknown, recap: QuestionRecap, maxChars: number = MAX_QUESTION_CHARS): { text: string; at: Moment; spoken?: true } {
  const raw = (typeof body === "object" && body !== null ? body : {}) as { text?: unknown; at?: unknown; spoken?: unknown };
  if (raw.spoken !== undefined && typeof raw.spoken !== "boolean") throw new RequestError(400, '"spoken" must be true or false');
  if (typeof raw.text !== "string" || raw.text.trim() === "") throw new RequestError(400, 'The question needs a "text"');
  const text = raw.text.trim();
  if (text.length > maxChars) throw new RequestError(400, `The question is longer than ${maxChars} characters`);
  if (typeof raw.at !== "object" || raw.at === null) throw new RequestError(400, 'The question needs "at", the moment it was asked at');
  const at = raw.at as Record<string, unknown>;
  const duration = recap.timeline?.duration ?? 0;
  if (typeof at.time !== "number" || !Number.isFinite(at.time)) throw new RequestError(400, '"at.time" must be a moment of the show in milliseconds');
  const points = recap.presentation?.points ?? [];
  if (!isIndex(at.pointIndex) || at.pointIndex >= points.length) throw new RequestError(400, '"at.pointIndex" is not a point of the show');
  if (!isIndex(at.beatIndex) || at.beatIndex >= (points[at.pointIndex]?.beats.length ?? 0)) {
    throw new RequestError(400, '"at.beatIndex" is not a beat of that point');
  }
  if (at.snapshotId !== null && (!isIndex(at.snapshotId) || !recap.snapshots.some((snapshot) => snapshot.id === at.snapshotId))) {
    throw new RequestError(400, '"at.snapshotId" must be a snapshot of the recap or null');
  }
  const url = at.snapshotId === null ? null : (recap.snapshots.find((snapshot) => snapshot.id === at.snapshotId)?.url ?? null);
  const data = points[at.pointIndex]?.scene?.visual.data ?? null;
  const selected = at.selected === undefined || at.selected === null ? null : selectedOf(at.selected, data);
  return {
    text,
    at: { time: Math.min(duration, Math.max(0, Math.round(at.time))), pointIndex: at.pointIndex, beatIndex: at.beatIndex, snapshotId: at.snapshotId, url, ...(selected ? { selected } : {}) },
    ...(raw.spoken === true ? { spoken: true as const } : {}),
  };
}

export function notReady(recap: Recap): string | null {
  if (recap.copyId && recap.presentation && recap.timeline) return null;
  const failed = recap.stages.find((stage) => stage.status === "failed");
  if (failed) return `This recap stopped at the ${failed.name} step${failed.error ? ` (${failed.error})` : ""}, so there is no show to ask about.`;
  if (recap.stages.some((stage) => stage.status === "pending" || stage.status === "running")) return "The recap is still being prepared. Ask once the show is ready.";
  return "This recap has no recorded show to ask about.";
}
