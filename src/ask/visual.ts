import { pathToFileURL } from "node:url";
import type { Presentation, SceneVisual, Timeline } from "../presentation.js";
import { bundlePath } from "../visuals/library.js";
import type { Moment } from "./types.js";

export interface VisualElement {
  id: string;
  type: string;
  kind: string | null;
  label: string;
  steps: number[];
  dimmed: number[];
}

export interface ShowVisual {
  pointIndex: number;
  title: string;
  template: string;
  elements: VisualElement[];
}

export interface Described {
  id: string;
  label: string;
  type: string;
  payload?: { openPath?: unknown; items?: { id?: unknown; kind?: unknown; state?: { emphasis?: unknown } }[] };
}

export type Describe = (visual: SceneVisual, id: string, step: number) => Described | null;

const MAX_CANDIDATES = 400;

export function candidateIds(data: unknown): string[] {
  const found = new Set<string>();
  const walk = (value: unknown): void => {
    if (found.size >= MAX_CANDIDATES) return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    if (typeof value !== "object" || value === null) return;
    const entry = value as Record<string, unknown>;
    if (typeof entry.id === "string" && entry.id !== "") found.add(entry.id);
    else if (typeof entry.from === "string" && typeof entry.to === "string") found.add(`${entry.from}->${entry.to}`);
    for (const inner of Object.values(entry)) walk(inner);
  };
  walk(data);
  return [...found];
}

function itemOf(described: Described) {
  return described.payload?.items?.find((entry) => entry.id === described.id);
}

function kindOf(described: Described): string | null {
  const kind = itemOf(described)?.kind;
  return typeof kind === "string" && kind !== "" ? kind : null;
}

function openPathOf(described: Described): string[] {
  const path = described.payload?.openPath;
  return Array.isArray(path) ? path.filter((node): node is string => typeof node === "string") : [];
}

export function elementsOf(visual: SceneVisual, describe: Describe): VisualElement[] {
  const ids = candidateIds(visual.data);
  const seen = new Map<string, { last: Described; paths: Map<number, string[]>; dimmed: number[] }>();
  const opened = new Map<number, string[]>();
  for (const id of ids) {
    for (let step = -1; step < visual.steps.length; step++) {
      let described: Described | null;
      try {
        described = describe(visual, id, step);
      } catch {
        return [];
      }
      if (!described) continue;
      const path = openPathOf(described);
      const entry = seen.get(id) ?? { last: described, paths: new Map<number, string[]>(), dimmed: [] };
      entry.last = described;
      entry.paths.set(step, path);
      if (itemOf(described)?.state?.emphasis === "dimmed") entry.dimmed.push(step);
      seen.set(id, entry);
      if (path.includes(id) && path.length > (opened.get(step)?.length ?? 0)) opened.set(step, path);
    }
  }
  return [...seen].map(([id, { last, paths, dimmed }]) => {
    const steps = [...paths].filter(([step, path]) => (opened.get(step) ?? []).every((node) => path.includes(node))).map(([step]) => step);
    return { id, type: last.type, kind: kindOf(last), label: last.label, steps, dimmed: dimmed.filter((step) => steps.includes(step)) };
  });
}

const kept = new WeakMap<SceneVisual, VisualElement[]>();

export function showVisuals(presentation: Presentation | null, describe: Describe | null): ShowVisual[] {
  if (!presentation || !describe) return [];
  const visuals: ShowVisual[] = [];
  presentation.points.forEach((point, pointIndex) => {
    const visual = point.scene?.visual;
    if (!visual || !Array.isArray(visual.steps) || visual.steps.length === 0) return;
    let elements = kept.get(visual);
    if (!elements) {
      elements = elementsOf(visual, describe);
      kept.set(visual, elements);
    }
    if (elements.length > 0) visuals.push({ pointIndex, title: point.title, template: visual.template, elements });
  });
  return visuals;
}

let loading: Promise<Describe | null> | null = null;

export function libraryDescribe(): Promise<Describe | null> {
  if (!loading) {
    loading = (import(pathToFileURL(bundlePath()).href) as Promise<{ describeElement?: unknown }>).then(
      (module) => (typeof module.describeElement === "function" ? (module.describeElement as Describe) : null),
      () => null,
    );
  }
  return loading;
}

export function pointingTime(timeline: Timeline | null, visual: ShowVisual, ids: readonly string[], at: Moment): number | null {
  if (!timeline) return null;
  const wanted = visual.elements.filter((element) => ids.includes(element.id));
  const score = (step: number): number => wanted.filter((element) => element.steps.includes(step)).length;
  const segments = timeline.segments.filter((segment) => segment.pointIndex === visual.pointIndex && segment.visualStep !== null);
  if (segments.length === 0) return null;
  const stepOf = (segment: (typeof segments)[number]): number => segment.visualStep as number;
  const best = Math.max(...segments.map((segment) => score(stepOf(segment))));
  const good = segments.filter((segment) => score(stepOf(segment)) === best);
  const asked = at.pointIndex === visual.pointIndex ? segments.find((segment) => at.time >= segment.start && at.time < segment.end) : undefined;
  if (asked && good.includes(asked)) return at.time;
  const lit = (step: number): number => wanted.filter((element) => element.steps.includes(step) && !element.dimmed.includes(step)).length;
  const brightest = Math.max(...good.map((segment) => lit(stepOf(segment))));
  const steps = [...new Set(good.map(stepOf))].filter((step) => lit(step) === brightest);
  const nearest = (from: number): number =>
    steps.reduce((chosen, candidate) => {
      const nearer = Math.abs(candidate - from) - Math.abs(chosen - from);
      return nearer < 0 || (nearer === 0 && candidate > chosen) ? candidate : chosen;
    });
  const step = asked ? nearest(stepOf(asked)) : Math.max(...steps);
  return good.find((segment) => stepOf(segment) === step)?.start ?? null;
}
