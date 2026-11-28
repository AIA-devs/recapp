import type { SceneVisual } from "../../../src/presentation.js";
import type { LibrarySelection, MountedVisual, VisualsLibrary } from "./library";
import type { Scheme } from "./mermaid";

export interface TakenVisual {
  host: HTMLDivElement;
  mounted: MountedVisual;
}

interface Ahead extends TakenVisual {
  pointIndex: number;
  visual: SceneVisual;
  select: ((selected: LibrarySelection) => void) | null;
}

let ahead: Ahead | null = null;

export function aheadPoint(): number | null {
  return ahead?.pointIndex ?? null;
}

export function dropAhead(): void {
  const entry = ahead;
  ahead = null;
  if (!entry) return;
  try {
    entry.mounted.destroy();
  } catch {}
  entry.host.remove();
}

export function mountAhead(library: VisualsLibrary, holder: HTMLElement, visual: SceneVisual, pointIndex: number, theme: Scheme): void {
  dropAhead();
  if (library.validateVisual && !library.validateVisual(visual).ok) return;
  const host = document.createElement("div");
  host.className = "visual-host";
  holder.appendChild(host);
  let entry: Ahead | null = null;
  try {
    const mounted = library.mount(host, visual, { theme, fullLength: true, onSelect: (selected) => entry?.select?.(selected) });
    entry = { pointIndex, visual, host, mounted, select: null };
    ahead = entry;
  } catch {
    host.remove();
  }
}

export function takeAhead(visual: SceneVisual, pointIndex: number, onSelect: (selected: LibrarySelection) => void): TakenVisual | null {
  const entry = ahead;
  if (!entry || entry.visual !== visual || entry.pointIndex !== pointIndex) return null;
  ahead = null;
  entry.select = onSelect;
  return entry;
}
