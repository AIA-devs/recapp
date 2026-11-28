import type { Viz, Visual, VisualsLibrary } from "../product/library";

export interface Shown {
  id: string;
  label: string;
  type: string;
  enters: boolean;
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collect(value: unknown, holders: readonly string[], ids: string[], within: Map<string, readonly string[]>, inside: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collect(item, holders, ids, within, inside);
    return;
  }
  if (!isObject(value)) return;
  const id = typeof value["id"] === "string" ? value["id"] : null;
  if (id !== null && !within.has(id)) {
    ids.push(id);
    within.set(id, holders);
  }
  for (const [key, child] of Object.entries(value)) {
    if (key === "steps") continue;
    if (key === "inside" && id !== null && isObject(child)) {
      inside.add(id);
      collect(child, [...holders, id], ids, within, inside);
    } else collect(child, holders, ids, within, inside);
  }
}

function openAt(steps: readonly unknown[], step: number): string | null {
  let open: string | null = null;
  for (let index = 0; index <= step && index < steps.length; index += 1) {
    const entry = steps[index];
    if (isObject(entry) && "open" in entry) open = typeof entry["open"] === "string" ? entry["open"] : null;
  }
  return open;
}

export function shownAt(library: VisualsLibrary, visual: Visual, step: number): Shown[] {
  const ids: string[] = [];
  const within = new Map<string, readonly string[]>();
  const inside = new Set<string>();
  const checked = library.validateVisual(visual);
  if (!checked.ok) return [];
  const scene = checked.value as Json;
  for (const [key, value] of Object.entries(scene)) if (key !== "steps" && key !== "id") collect(value, [], ids, within, inside);
  const open = openAt(visual.steps, step);
  const openPath = open === null ? [] : [...(within.get(open) ?? []), open];
  const path = JSON.stringify(openPath);
  const shown: Shown[] = [];
  for (const id of ids) {
    const element = library.describeElement(visual, id, step);
    if (!element || JSON.stringify(element.payload?.openPath ?? []) !== path) continue;
    shown.push({ id, label: element.label, type: element.type, enters: inside.has(id) && !openPath.includes(id) });
  }
  return shown;
}

export function agentShows(viz: Viz, item: Shown): void {
  if (item.enters) {
    viz.open(item.id);
    return;
  }
  viz.select([item.id]);
  viz.point([item.id], { zoom: true });
}

export function putBack(viz: Viz): void {
  viz.clearPoint();
  viz.open(null);
  viz.clearSelection();
}
