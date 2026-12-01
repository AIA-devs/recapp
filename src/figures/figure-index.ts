import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { FigureRequest } from "./request.js";

export const INDEX_FILE = "index.json";
export const MAX_LISTED = 50;

export interface IndexEntry {
  name: string;
  summary: string;
  count: number;
  firstSeen: string;
  lastSeen: string;
  recaps: string[];
  fallbacks: Record<string, number>;
}

export type FigureIndex = Record<string, IndexEntry>;

export interface FigureHint {
  slug: string;
  summary: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function entryOf(raw: unknown): IndexEntry {
  const entry = isRecord(raw) ? raw : {};
  const fallbacks: Record<string, number> = {};
  if (isRecord(entry.fallbacks)) for (const [name, count] of Object.entries(entry.fallbacks)) if (typeof count === "number") fallbacks[name] = count;
  return {
    name: text(entry.name),
    summary: text(entry.summary),
    count: typeof entry.count === "number" ? entry.count : 0,
    firstSeen: text(entry.firstSeen),
    lastSeen: text(entry.lastSeen),
    recaps: Array.isArray(entry.recaps) ? entry.recaps.filter((id): id is string => typeof id === "string") : [],
    fallbacks,
  };
}

export async function readIndex(dir: string): Promise<FigureIndex> {
  const raw = await readFile(join(dir, INDEX_FILE), "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (raw === null) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`${join(dir, INDEX_FILE)} is not valid JSON, so it was left as it is`);
  }
  if (!isRecord(parsed)) throw new Error(`${join(dir, INDEX_FILE)} is not an object, so it was left as it is`);
  return Object.fromEntries(Object.entries(parsed).map(([slug, entry]) => [slug, entryOf(entry)]));
}

export function grown(before: IndexEntry | undefined, request: FigureRequest, date: string): IndexEntry {
  const { recap } = request.example;
  const recaps = before?.recaps ?? [];
  const fallbacks = before?.fallbacks ?? {};
  return {
    name: request.name,
    summary: request.summary,
    count: (before?.count ?? 0) + 1,
    firstSeen: before?.firstSeen || date,
    lastSeen: date,
    recaps: recaps.includes(recap) ? recaps : [...recaps, recap],
    fallbacks: { ...fallbacks, [request.fallbackUsed]: (fallbacks[request.fallbackUsed] ?? 0) + 1 },
  };
}

export function byCount(index: FigureIndex): [string, IndexEntry][] {
  return Object.entries(index).sort(([slugA, a], [slugB, b]) => b.count - a.count || b.lastSeen.localeCompare(a.lastSeen) || slugA.localeCompare(slugB));
}

export async function indexSummary(dir: string): Promise<FigureHint[]> {
  try {
    return byCount(await readIndex(dir))
      .slice(0, MAX_LISTED)
      .map(([slug, entry]) => ({ slug, summary: entry.summary }));
  } catch {
    return [];
  }
}

export function figureLines(index: FigureIndex): string[] {
  return byCount(index).map(([slug, entry]) => {
    const fallbacks = Object.entries(entry.fallbacks).map(([name, count]) => `${name} x${count}`);
    return `${String(entry.count).padStart(3)}  ${slug}  ${entry.name}  last seen ${entry.lastSeen || "never"}${fallbacks.length > 0 ? `  fallbacks: ${fallbacks.join(", ")}` : ""}`;
  });
}
