export type CameraRegion = { kind: "all" } | { kind: "ids"; ids: string[] } | { kind: "open"; id: string };

export type Motion = "full" | "reduced";

export function sameRegion(a: CameraRegion, b: CameraRegion): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "open" && b.kind === "open") return a.id === b.id;
  if (a.kind === "ids" && b.kind === "ids") {
    const left = new Set(a.ids);
    const right = new Set(b.ids);
    if (left.size !== right.size) return false;
    for (const id of left) if (!right.has(id)) return false;
    return true;
  }
  return true;
}

export function clamp01(value: number): number {
  if (!(value > 0)) return 0;
  return value >= 1 ? 1 : value;
}

export function mix(from: number, to: number, p: number): number {
  return from + (to - from) * p;
}

export interface Tween<T> {
  from: T;
  to: T;
  p: number;
}

export function tween<T>(from: T, to: T, p: number): Tween<T> {
  return { from, to, p: from === to ? 1 : p };
}

export interface TitleFrame {
  key: string;
  step: number;
  text: string;
  opacity: number;
}

export interface CalloutFrame {
  key: string;
  step: number;
  at: string;
  text: string;
  opacity: number;
  view?: { key: string; frame: unknown };
}

export interface CameraFrame {
  from: CameraRegion;
  to: CameraRegion;
  p: number;
  fade: number;
}

export interface CommonFrame {
  titles: TitleFrame[];
  callouts: CalloutFrame[];
  camera: CameraFrame;
  sceneFade: number;
}
