import type { SelectedElement } from "../player/visual.js";
import type { SceneVisual } from "../presentation.js";
import type { Recap } from "../recap.js";
import { visualElement } from "./element.js";
import { MAX_OPEN_LEVELS, openedPart, shownIn, type Entry, type OpenedPart } from "./scene.js";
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

const MAX_NAMED_CHARS = 200;

function notInPicture(label: unknown): string {
  const named = typeof label === "string" ? label.replace(/\s+/g, " ").trim().slice(0, MAX_NAMED_CHARS) : "";
  return `${named === "" ? "The part you picked" : `"${named}"`} is not in the picture at this moment of the show. Pick it again in the picture, or ask without it.`;
}

function selectedOf(raw: unknown, visual: SceneVisual | null): SelectedElement {
  const value = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  if (typeof value.id !== "string" || value.id === "" || (value.text !== undefined && typeof value.text !== "string")) {
    throw new RequestError(400, '"at.selected" must be an element of the visual of that point, with its "id" and "text"');
  }
  const found = visualElement(visual, value.id);
  if (!found) throw new RequestError(400, notInPicture(value.label));
  const text = typeof value.text === "string" ? value.text.slice(0, MAX_DESCRIPTION_CHARS) : "";
  return { id: value.id, label: found.label, type: found.type, text };
}

function openedOf(raw: unknown, data: Entry | null): OpenedPart | null {
  if (!Array.isArray(raw) || raw.some((id) => typeof id !== "string" || id === "")) throw new RequestError(400, '"at.openPath" must be the ids of the nodes open in the visual, outermost first');
  if (raw.length === 0) return null;
  if (raw.length > MAX_OPEN_LEVELS) throw new RequestError(400, `"at.openPath" is deeper than ${MAX_OPEN_LEVELS} levels`);
  if (!data) throw new RequestError(400, '"at.openPath" was sent, but that point has no visual');
  const part = openedPart(data, raw as string[]);
  if (!part) throw new RequestError(400, '"at.openPath" is not a path of nodes, each inside the one before it, in the visual of that point');
  return part;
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
  const visual = points[at.pointIndex]?.scene?.visual ?? null;
  const opened = at.openPath === undefined || at.openPath === null ? null : openedOf(at.openPath, visual?.data ?? null);
  const selected = at.selected === undefined || at.selected === null ? null : selectedOf(at.selected, visual);
  if (opened && selected && !shownIn(opened, selected.id)) throw new RequestError(400, notInPicture(selected.label));
  const place = opened ? { openPath: opened.path.map((node) => node.id) } : {};
  return {
    text,
    at: { time: Math.min(duration, Math.max(0, Math.round(at.time))), pointIndex: at.pointIndex, beatIndex: at.beatIndex, snapshotId: at.snapshotId, url, ...place, ...(selected ? { selected } : {}), ...(at.onPage === true ? { onPage: true as const } : {}) },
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
