export type Scheme = "light" | "dark";
export type Motion = "full" | "reduced";

export const LIBRARY_URL = "/lib/visuals.js";

export interface Visual {
  template: string;
  data: Record<string, unknown>;
  steps: unknown[];
}

export interface LibraryAction {
  id: string;
  kind: string;
  targets: string[];
  start: number;
  duration: number;
}

export interface LibraryStep {
  index: number;
  sceneId: string | null;
  sceneTitle: string;
  step: number;
  part: string | null;
  chapterStart: boolean;
  title: string | null;
  say: string | null;
  actions: LibraryAction[];
  minMs: number;
}

export interface Issue {
  path: string;
  message: string;
  hint?: string;
}

export type ValidationResult = { ok: true; value: unknown; warnings: Issue[] } | { ok: false; issues: Issue[]; warnings: Issue[] };

export interface LibrarySelection {
  id: string;
  label: string;
  type: string;
  text: string;
  payload?: { openPath: string[] };
}

export interface LibraryPlace {
  sceneId: string | null;
  step: number;
  openPath: { id: string; label: string }[];
  byViewer: boolean;
  text: string;
}

export interface Resolved {
  applied: string[];
  skipped: { id: string; reason: "unknown" | "hidden" | "no-inside" }[];
}

export interface Viz {
  readonly ready: Promise<void>;
  readonly step: number;
  readonly paused: boolean;
  readonly steps: readonly LibraryStep[];
  setStep(step: number, options?: { animate?: boolean }): Promise<{ completed: boolean }>;
  pause(): void;
  resume(): void;
  seek(step: number, ms: number): void;
  setRate(rate: number): void;
  setTheme(theme: Scheme): void;
  setMotion(motion: Motion | "auto"): void;
  on(event: "place", handler: (place: LibraryPlace | null) => void): () => void;
  on(event: string, handler: (payload: unknown) => void): () => void;
  getPlace(): LibraryPlace | null;
  select(ids: readonly string[]): Resolved;
  clearSelection(): void;
  open(id: string | null): Resolved;
  point(ids: readonly string[], options?: { text?: string; zoom?: boolean }): Resolved;
  clearPoint(): void;
  destroy(): void;
  clock?(): number;
}

export interface MountedVisual {
  goTo(step: number, options: { animate: boolean }): void;
  destroy(): void;
  readonly viz: Viz;
}

export interface MountOptions {
  theme: Scheme;
  fullLength: boolean;
  onSelect?: (element: LibrarySelection) => void;
}

export interface VizOptions {
  theme?: Scheme;
  step?: number;
  motion?: Motion | "auto";
}

export interface VisualsLibrary {
  mount(container: HTMLElement, visual: Visual, options: MountOptions): MountedVisual;
  createViz(container: HTMLElement, input: unknown, options?: VizOptions): Viz;
  validateVisual(visual: unknown): ValidationResult;
  validateScene(input: unknown): ValidationResult;
  listSteps(input: unknown): LibraryStep[];
  describeElement(visual: Visual, id: string, step?: number): LibrarySelection | null;
}

let loading: Promise<VisualsLibrary> | null = null;

export function loadLibrary(): Promise<VisualsLibrary> {
  if (!loading) {
    const url = LIBRARY_URL;
    const started = import(/* @vite-ignore */ url) as Promise<VisualsLibrary>;
    loading = started;
    started.catch(() => {
      if (loading === started) loading = null;
    });
  }
  return loading;
}
