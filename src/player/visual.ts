import type { Timeline } from "../presentation.js";
import type { SceneFrame } from "./frame.js";
import { segmentIndexAt } from "./timeline.js";

export const PLAY_WINDOW_MS = 400;
export const LIBRARY_URL = "/lib/visuals.js";

export interface VisualMove {
  step: number;
  animate: boolean;
}

export function visualStepAt(timeline: Timeline, time: number): number | null {
  const segment = timeline.segments[segmentIndexAt(timeline, time)];
  return segment?.visualStep ?? null;
}

export function visualMove(shown: number, target: SceneFrame, time: number, playing: boolean, sought = false): VisualMove | null {
  if (target.step === shown) return sought && !playing ? { step: shown, animate: false } : null;
  const into = time - target.since;
  const animate = playing && target.step > shown && target.step >= 0 && into >= 0 && into <= PLAY_WINDOW_MS;
  return { step: target.step, animate };
}

export interface SelectedElement {
  id: string;
  label: string;
  type: string;
  text: string;
}

export interface OpenNode {
  id: string;
  label: string;
}

export interface DiagramPlace {
  openPath: OpenNode[];
  byViewer: boolean;
}

class PerPoint<T> {
  private current: { pointIndex: number; value: T } | null = null;
  private readonly listeners = new Set<() => void>();

  set(pointIndex: number, value: T): void {
    this.current = { pointIndex, value };
    this.changed();
  }

  clear(pointIndex?: number): void {
    if (!this.current || (pointIndex !== undefined && this.current.pointIndex !== pointIndex)) return;
    this.current = null;
    this.changed();
  }

  at(pointIndex: number): T | null {
    return this.current && this.current.pointIndex === pointIndex ? this.current.value : null;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private changed(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

export class VisualSelection extends PerPoint<SelectedElement> {}

export class VisualPlace extends PerPoint<DiagramPlace> {}

const LIMITS: Record<keyof SelectedElement, number> = { id: 200, label: 200, type: 40, text: 4000 };

export function selectedElementOf(raw: unknown): SelectedElement | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  const element: Partial<SelectedElement> = {};
  for (const key of Object.keys(LIMITS) as (keyof SelectedElement)[]) {
    const field = value[key];
    if (typeof field !== "string") return null;
    element[key] = field.slice(0, LIMITS[key]);
  }
  return element.id === "" ? null : (element as SelectedElement);
}

export interface ReportedItem {
  id: string;
  label: string;
  type: string;
}

export interface SelectionReport {
  items: ReportedItem[];
  openPath: string[];
  text: string;
}

function itemOf(raw: unknown): ReportedItem | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { id, label, type } = raw as Record<string, unknown>;
  if (typeof id !== "string" || id === "" || typeof label !== "string" || typeof type !== "string") return null;
  return { id: id.slice(0, LIMITS.id), label: label.slice(0, LIMITS.label), type: type.slice(0, LIMITS.type) };
}

export function selectionReportOf(raw: unknown): SelectionReport | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  const items = Array.isArray(value.items) ? value.items.map(itemOf).filter((item): item is ReportedItem => item !== null) : [];
  const openPath = Array.isArray(value.openPath) ? value.openPath.filter((id): id is string => typeof id === "string" && id !== "") : [];
  return { items, openPath, text: typeof value.text === "string" ? value.text.slice(0, LIMITS.text) : "" };
}

export function selectionAfter(stored: SelectedElement | null, report: SelectionReport | null): SelectedElement | null {
  if (!report) return null;
  const item = report.items.find((candidate) => candidate.id === stored?.id) ?? report.items[0];
  return item ? { id: item.id, label: item.label, type: item.type, text: report.text } : null;
}

export function placeReportOf(raw: unknown): DiagramPlace | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  const openPath = (Array.isArray(value.openPath) ? value.openPath : []).flatMap((node: unknown): OpenNode[] => {
    if (typeof node === "string" && node !== "") return [{ id: node.slice(0, LIMITS.id), label: node.slice(0, LIMITS.label) }];
    if (typeof node !== "object" || node === null) return [];
    const { id, label } = node as Record<string, unknown>;
    if (typeof id !== "string" || id === "") return [];
    return [{ id: id.slice(0, LIMITS.id), label: (typeof label === "string" && label !== "" ? label : id).slice(0, LIMITS.label) }];
  });
  return openPath.length === 0 ? null : { openPath, byViewer: value.byViewer === true };
}
