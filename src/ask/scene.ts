import type { OpenNode } from "../player/visual.js";

export type Entry = Record<string, unknown>;

export const MAX_OPEN_LEVELS = 16;

export function entries(value: unknown): Entry[] {
  return Array.isArray(value) ? value.filter((item): item is Entry => typeof item === "object" && item !== null && !Array.isArray(item)) : [];
}

function innerOf(node: Entry): Entry | null {
  return typeof node.inside === "object" && node.inside !== null && !Array.isArray(node.inside) ? (node.inside as Entry) : null;
}

function levelsOf(level: Entry): Entry[] {
  const nested = entries(level.nodes).flatMap((node) => {
    const inner = innerOf(node);
    return inner ? levelsOf(inner) : [];
  });
  return [level, ...nested];
}

function words(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function edgeIdOf(edge: Entry): string | null {
  if (typeof edge.from !== "string" || typeof edge.to !== "string") return null;
  return typeof edge.id === "string" ? edge.id : `${edge.from}->${edge.to}`;
}

export function sceneElement(data: Entry, id: string): { label: string; type: "node" | "edge" | "group" } | null {
  const levels = levelsOf(data);
  const labels = new Map<string, string>();
  for (const node of levels.flatMap((level) => entries(level.nodes))) {
    if (typeof node.id === "string" && !labels.has(node.id)) labels.set(node.id, words(node.label) ?? node.id);
  }
  const node = labels.get(id);
  if (node !== undefined) return { label: node, type: "node" };
  for (const edge of levels.flatMap((level) => entries(level.edges))) {
    if (edgeIdOf(edge) !== id) continue;
    const from = edge.from as string;
    const to = edge.to as string;
    return { label: words(edge.label) ?? `${labels.get(from) ?? from} → ${labels.get(to) ?? to}`, type: "edge" };
  }
  for (const group of levels.flatMap((level) => entries(level.groups))) {
    if (group.id === id) return { label: words(group.label) ?? id, type: "group" };
  }
  return null;
}

export interface OpenedPart {
  path: OpenNode[];
  inner: Entry;
}

export function openedPart(data: Entry, ids: readonly string[]): OpenedPart | null {
  if (ids.length === 0 || ids.length > MAX_OPEN_LEVELS) return null;
  const path: OpenNode[] = [];
  let level = data;
  for (const id of ids) {
    const node = entries(level.nodes).find((candidate) => candidate.id === id);
    const inner = node ? innerOf(node) : null;
    if (!node || !inner) return null;
    path.push({ id, label: words(node.label) ?? id });
    level = inner;
  }
  return { path, inner: level };
}

export function shownIn(part: OpenedPart, id: string): boolean {
  if (part.path[part.path.length - 1]?.id === id) return true;
  const { inner } = part;
  return entries(inner.nodes).some((node) => node.id === id) || entries(inner.edges).some((edge) => edgeIdOf(edge) === id) || entries(inner.groups).some((group) => group.id === id);
}
