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

export function visualMove(shown: number, target: SceneFrame, time: number, playing: boolean, sought = false, resumed = false): VisualMove | null {
  if (target.step === shown) return (sought && !playing) || (resumed && playing) ? { step: shown, animate: false } : null;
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

export class VisualSelection {
  private current: { pointIndex: number; element: SelectedElement } | null = null;
  private readonly listeners = new Set<() => void>();

  set(pointIndex: number, element: SelectedElement): void {
    this.current = { pointIndex, element };
    this.changed();
  }

  clear(pointIndex?: number): void {
    if (!this.current || (pointIndex !== undefined && this.current.pointIndex !== pointIndex)) return;
    this.current = null;
    this.changed();
  }

  at(pointIndex: number): SelectedElement | null {
    return this.current && this.current.pointIndex === pointIndex ? this.current.element : null;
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
