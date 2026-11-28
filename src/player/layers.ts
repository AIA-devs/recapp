import type { Picture } from "./frame.js";

export interface Layers {
  front: string | null;
  back: Picture | null;
  loaded: readonly string[];
}

export interface Layer {
  file: string;
  picture: Picture | null;
  shown: boolean;
  front: boolean;
}

export const NO_LAYERS: Layers = Object.freeze({ front: null, back: null, loaded: Object.freeze([]) as readonly string[] });

export function isReady(layers: Layers): boolean {
  return layers.front !== null && layers.loaded.includes(layers.front);
}

export function mountedFiles(layers: Layers, coming: readonly string[]): string[] {
  const files = [layers.back?.file, layers.front, ...coming].filter((file): file is string => typeof file === "string");
  return [...new Set(files)];
}

export function swapped(layers: Layers, wanted: Picture | null, last: Picture | null, coming: readonly string[] = []): Layers {
  const file = wanted?.file ?? null;
  if (file === layers.front) return layers;
  const kept = isReady(layers) && last && last.file === layers.front ? last : layers.back;
  const back = file === null || kept?.file === file ? null : kept;
  const loaded = layers.loaded.filter((name) => name === file || name === back?.file || coming.includes(name));
  const next: Layers = { front: file, back, loaded: kept?.file === file && !loaded.includes(file) ? [...loaded, file] : loaded };
  return isReady(next) ? { ...next, back: null } : next;
}

export function arrived(layers: Layers, file: string): Layers {
  if (layers.loaded.includes(file)) return layers;
  const loaded = [...layers.loaded, file];
  return file === layers.front ? { front: layers.front, back: null, loaded } : { ...layers, loaded };
}

export function drawn(layers: Layers, wanted: Picture | null, coming: readonly string[] = []): Layer[] {
  const front = wanted && wanted.file === layers.front ? wanted : null;
  const layered: Layer[] = [];
  if (layers.back && !(front && isReady(layers))) layered.push({ file: layers.back.file, picture: layers.back, shown: true, front: false });
  if (front) layered.push({ file: front.file, picture: front, shown: isReady(layers) || !layers.back, front: true });
  for (const file of coming) {
    if (!layered.some((layer) => layer.file === file)) layered.push({ file, picture: null, shown: false, front: false });
  }
  return layered;
}

export function pruned(layers: Layers, coming: readonly string[]): Layers {
  const mounted = mountedFiles(layers, coming);
  const loaded = layers.loaded.filter((file) => mounted.includes(file));
  return loaded.length === layers.loaded.length ? layers : { ...layers, loaded };
}
