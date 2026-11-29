import type { Timeline } from "../presentation.js";
import type { PlayerState } from "./controller.js";
import { sceneFrameAt, type SceneFrame, type Show } from "./frame.js";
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

export function visualOnScreen(show: Show, time: number, pointIndex: number): boolean {
  return sceneFrameAt(show, segmentIndexAt(show.timeline, time))?.pointIndex === pointIndex;
}

export interface Pointing {
  serial: number;
  pointIndex: number;
  ids: string[];
  text: string;
  within?: string | null;
  close?: true;
}

export interface PointingResult {
  drawn: boolean;
  applied: string[];
  skipped: { id: string; reason: string }[];
  opened?: string | null;
}

export interface PointedPlayer {
  getState(): PlayerState;
  subscribe(listener: () => void): () => void;
}

export class VisualPointer {
  private current: Pointing | null = null;
  private shownAt = 0;
  private serial = 0;
  private onResult: ((result: PointingResult) => void) | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly unsubscribe: () => void;

  constructor(private readonly player: PointedPlayer) {
    this.unsubscribe = player.subscribe(() => this.onPlayer());
  }

  readonly get = (): Pointing | null => this.current;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  show(target: { pointIndex: number; ids: readonly string[]; text: string; within?: string | null; close?: true }, onResult: ((result: PointingResult) => void) | null = null): boolean {
    const { time, status } = this.player.getState();
    if (status === "playing" || target.ids.length === 0) return false;
    this.shownAt = time;
    this.onResult = onResult;
    this.current = { serial: ++this.serial, pointIndex: target.pointIndex, ids: [...target.ids], text: target.text, ...(target.within ? { within: target.within } : {}), ...(target.close ? { close: true as const } : {}) };
    this.changed();
    return true;
  }

  report(serial: number, result: PointingResult): void {
    if (!this.current || this.current.serial !== serial) return;
    const tell = this.onResult;
    this.onResult = null;
    tell?.(result);
  }

  clear(): void {
    if (!this.current) return;
    this.current = null;
    this.onResult = null;
    this.changed();
  }

  destroy(): void {
    this.unsubscribe();
    this.current = null;
    this.onResult = null;
    this.listeners.clear();
  }

  private onPlayer(): void {
    if (!this.current) return;
    const { time, status } = this.player.getState();
    if (status === "playing" || time !== this.shownAt) this.clear();
  }

  private changed(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

type Resolved = { applied: readonly string[]; skipped: readonly { id: string; reason: string }[] };

export interface PointedViz {
  readonly step: number;
  setStep(step: number): unknown;
  point(ids: readonly string[], options: { text?: string; zoom?: boolean }): Resolved;
  clearPoint(): void;
  open?(id: string | null): Resolved;
  getPlace?(): unknown;
}

export function pointWith(viz: PointedViz, pointing: Pointing, replaces: boolean): PointingResult {
  if (replaces) viz.clearPoint();
  if (pointing.close) {
    viz.clearPoint();
    viz.open?.(null);
    const inside = () => placeReportOf(viz.getPlace?.() ?? null) !== null;
    for (let step = viz.step - 1; inside() && step >= -1; step--) viz.setStep(step);
    if (inside()) return { drawn: true, applied: [], skipped: pointing.ids.map((id) => ({ id, reason: "open" })) };
    return { drawn: true, applied: [...pointing.ids], skipped: [] };
  }
  const target = pointing.ids.length === 1 ? pointing.ids[0] : undefined;
  if (target !== undefined && viz.open && viz.open(target).applied.includes(target)) return { drawn: true, applied: [target], skipped: [], opened: target };
  const options = pointing.text === "" ? { zoom: true } : { text: pointing.text, zoom: true };
  let result = viz.point(pointing.ids, options);
  if (result.skipped.some((entry) => entry.reason === "hidden")) {
    viz.setStep(viz.step);
    result = viz.point(pointing.ids, options);
  }
  let opened: string | null = null;
  if (result.applied.length === 0 && pointing.within && viz.open && viz.open(pointing.within).applied.includes(pointing.within)) {
    opened = pointing.within;
    result = viz.point(pointing.ids, options);
  }
  return { drawn: true, applied: [...result.applied], skipped: result.skipped.map((entry) => ({ id: entry.id, reason: entry.reason })), ...(opened ? { opened } : {}) };
}
