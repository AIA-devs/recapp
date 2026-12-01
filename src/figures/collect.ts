import { figureRequestsDir } from "../config.js";
import { figureRequest, MAX_FIGURE_REQUESTS, type FigureRequest } from "./request.js";
import { saveFigureRequests, type SaveResult } from "./store.js";

export type FigureKeys = Set<string>;

function labelOf(raw: unknown, position: number): string {
  const slug = typeof raw === "object" && raw !== null ? (raw as { slug?: unknown }).slug : undefined;
  return typeof slug === "string" && slug.trim() !== "" ? `"${slug.trim()}"` : `number ${position}`;
}

function keyOf(request: FigureRequest): string {
  const { point, beats } = request.example;
  return `${request.slug}:${point ?? ""}:${beats ? beats.join("-") : ""}`;
}

export function takeRequests(raw: readonly unknown[], recap: string, taken: FigureKeys): { requests: FigureRequest[]; warnings: string[] } {
  const requests: FigureRequest[] = [];
  const warnings: string[] = [];
  raw.forEach((item, index) => {
    const checked = figureRequest(item);
    if ("problem" in checked) {
      warnings.push(`figure request ${labelOf(item, index + 1)} was dropped: ${checked.problem}`);
      return;
    }
    const request = { ...checked.request, example: { ...checked.request.example, recap } };
    const key = keyOf(request);
    if (taken.has(key)) return;
    if (taken.size >= MAX_FIGURE_REQUESTS) {
      warnings.push(`figure request "${request.slug}" was dropped: a recap keeps at most ${MAX_FIGURE_REQUESTS}`);
      return;
    }
    taken.add(key);
    requests.push(request);
  });
  return { requests, warnings };
}

function plural(count: number): string {
  return `${count} figure ${count === 1 ? "request" : "requests"}`;
}

export function figureNote(saved: SaveResult, warnings: readonly string[]): string {
  const clauses: string[] = [];
  if (saved.saved.length > 0) clauses.push(`${plural(saved.saved.length)} (${[...new Set(saved.saved)].join(", ")})`);
  const failed = saved.failed[0];
  if (failed) clauses.push(`figure requests were not saved: ${failed.reason}`);
  return [...clauses, ...warnings].join("; ");
}

export function sentence(note: string): string {
  return `${note.charAt(0).toUpperCase()}${note.slice(1)}.`;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function recordFigureRequests(raw: readonly unknown[], recap: string, taken: FigureKeys, dir: string = figureRequestsDir(), date: string = new Date().toISOString().slice(0, 10)): Promise<string> {
  if (raw.length === 0) return "";
  try {
    const { requests, warnings } = takeRequests(raw, recap, taken);
    const saved = await saveFigureRequests(dir, requests, date);
    for (const failure of saved.failed) console.error(`The figure request "${failure.slug}" of recap ${recap} could not be saved:`, failure.reason);
    return figureNote(saved, warnings);
  } catch (error) {
    console.error(`The figure requests of recap ${recap} could not be saved:`, message(error));
    return `figure requests were not saved: ${message(error)}`;
  }
}
