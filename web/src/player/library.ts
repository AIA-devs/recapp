import type { SceneVisual } from "../../../src/presentation.js";
import { demoLibraryUrl } from "../../../src/landing/static/paths.js";
import { LIBRARY_URL } from "../../../src/player/visual.js";
import { STATIC_BASE } from "../static/mode";
import type { Scheme } from "./mermaid";

export interface LibrarySelection {
  id: string;
  label: string;
  type: string;
  text: string;
  payload?: unknown;
}

export interface Viz {
  readonly step: number;
  readonly paused: boolean;
  pause(): void;
  resume(): void;
  seek(step: number, ms: number): void;
  setStep(step: number): unknown;
  point(ids: readonly string[], options: { text?: string; zoom?: boolean }): { applied: string[]; skipped: { id: string; reason: string }[] };
  clearPoint(): void;
  open?(id: string | null): { applied: string[]; skipped: { id: string; reason: string }[] };
  clearSelection?(): void;
  select?(ids: readonly string[]): unknown;
  setTheme(theme: Scheme): void;
  on(event: string, handler: (payload: unknown) => void): () => void;
  getSelection?(): unknown;
  getPlace?(): unknown;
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

export interface VisualsLibrary {
  mount(container: HTMLElement, visual: SceneVisual, options: MountOptions): MountedVisual;
  validateVisual?(visual: SceneVisual): { ok: boolean };
}

let loading: Promise<VisualsLibrary> | null = null;

export function loadLibrary(): Promise<VisualsLibrary> {
  if (!loading) {
    const url = STATIC_BASE !== null ? demoLibraryUrl(STATIC_BASE) : LIBRARY_URL;
    const started = import(url) as Promise<VisualsLibrary>;
    loading = started;
    started.catch(() => {
      if (loading === started) loading = null;
    });
  }
  return loading;
}
