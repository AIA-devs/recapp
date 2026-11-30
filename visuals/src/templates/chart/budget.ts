import { StepMachine } from "../../core/machine.js";
import type { SizeEstimate } from "../../core/template.js";
import { numberText } from "../../core/words.js";
import { ChartModel } from "./model.js";
import { axisOf, sumOf, type Axis } from "./numbers.js";
import { applyValues, chartHooks, numberAt, type ChartLasting, type ChartState } from "./state.js";
import type { ChartScene } from "./types.js";

export const EST = {
  char: 0.55,
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  area: 30,
  areaWide: 50,
  callout: 16.6,
  pill: 5.05,
  big: 2.6,
  slot: 1.6,
  delta: 4.5,
  ticks: 4.5,
  point: 3,
  calloutRow: 2.6,
  tilesPerRow: 4,
} as const;

export function foldNumbers(model: ChartModel, scene: ChartScene): ChartLasting[] {
  const out: ChartLasting[] = [{ numbers: model.initialNumbers() }];
  for (const step of scene.steps) out.push(applyValues(model, out[out.length - 1] as ChartLasting, step.values));
  return out;
}

export function stackSums(model: ChartModel, lastings: readonly ChartLasting[]): number[] {
  const out: number[] = [];
  if (!model.stacked) return out;
  for (const lasting of lastings) {
    for (const category of model.categories) {
      const addends = model.valuesOfCategory(category.id).flatMap((value) => {
        const number = numberAt(lasting, value.id);
        return number === null ? [] : [number];
      });
      if (addends.length > 0) out.push(sumOf(addends));
    }
  }
  return out;
}

export function rangeNumbers(model: ChartModel, lastings: readonly ChartLasting[]): number[] {
  const out: number[] = [0];
  for (const lasting of lastings) {
    for (const value of model.values) {
      const number = numberAt(lasting, value.id);
      if (number !== null) out.push(number);
    }
  }
  for (const threshold of model.thresholds) out.push(threshold.value);
  out.push(...stackSums(model, lastings));
  return out;
}

export function valueRange(model: ChartModel, scene: ChartScene): Axis | null {
  return axisOf(rangeNumbers(model, foldNumbers(model, scene)));
}

function longest(texts: Iterable<string>): number {
  let out = 0;
  for (const text of texts) out = Math.max(out, [...text].length);
  return out;
}

function changes(lastings: readonly ChartLasting[], id: string): boolean {
  for (let i = 1; i < lastings.length; i++) {
    const before = numberAt(lastings[i - 1] as ChartLasting, id);
    const after = numberAt(lastings[i] as ChartLasting, id);
    if (before !== null && after !== null && before !== after) return true;
  }
  return false;
}

export interface TileSize {
  width: number;
  height: number;
}

export interface ChartSize {
  width: number;
  height: number;
  tiles: { width: number; height: number; tile: TileSize | null };
  plot: { width: number; height: number } | null;
}

function tileSizes(model: ChartModel, lastings: readonly ChartLasting[]): TileSize | null {
  if (model.tiles.length === 0) return null;
  let width = 0;
  let height = 0;
  for (const tile of model.tiles) {
    const numbers = lastings.map((lasting) => numberAt(lasting, tile.id) ?? tile.value);
    const digits = longest(numbers.map(numberText));
    const big = (changes(lastings, tile.id) ? 2 * digits : digits) + (tile.unit ? 1 + [...tile.unit].length : 0);
    const from = tile.before !== undefined ? `from ${numberText(tile.before)}${tile.unit ? ` ${tile.unit}` : ""}` : null;
    const sublabels = model.variants(tile.id, "sublabel");
    const inner = Math.max(EST.char * longest(model.variants(tile.id, "label")), EST.char * longest(sublabels), EST.glyph * big, from === null ? 0 : EST.char * [...from].length + EST.pill);
    width = Math.max(width, inner + 2 * EST.pad);
    height = Math.max(height, EST.line + (sublabels.length > 0 ? EST.line : 0) + EST.big + (tile.before !== undefined ? EST.line : 0) + 2 * EST.pad);
  }
  return { width, height };
}

function valuePlaces(model: ChartModel, states: readonly ChartState[]): number {
  let status = false;
  let mark = false;
  for (const state of states) {
    for (const value of model.values) {
      if ((state.objects.get(value.id)?.status ?? "idle") !== "idle") status = true;
      const own = state.objects.get(value.id)?.mark ?? null;
      const removed = state.objects.get(value.series)?.mark === "removed" || state.objects.get(value.category)?.mark === "removed";
      if (own !== null || removed) mark = true;
    }
  }
  return (status ? EST.glyph : 0) + (mark ? EST.glyph : 0);
}

function plotSize(model: ChartModel, scene: ChartScene, lastings: readonly ChartLasting[], states: readonly ChartState[]): { width: number; height: number } | null {
  const plot = model.plot;
  if (!plot) return null;
  const numbers: string[] = [];
  if (model.stacked) numbers.push(...stackSums(model, lastings).map(numberText));
  else for (const lasting of lastings) for (const value of model.values) {
    const number = numberAt(lasting, value.id);
    if (number !== null) numbers.push(numberText(number));
  }
  const anyChange = model.values.some((value) => changes(lastings, value.id));
  const digits = longest(numbers);
  const v = anyChange ? 2 * digits + 1 : digits;
  const g = valuePlaces(model, states);
  const p = plot.delta ? EST.delta : 0;
  const c = scene.steps.some((step) => (step.callout ?? []).some((callout) => model.valueOf.has(callout.at))) ? EST.callout : 0;
  const header = 3 * EST.line + 2 * EST.pad;
  const categoryChars = longest(model.categories.flatMap((category) => model.variants(category.id, "label")));
  const slots = model.stacked ? 1 : model.series.length;
  let width: number;
  let height: number;
  if (model.horizontal) {
    width = EST.char * categoryChars + EST.pad + EST.areaWide + EST.char * v + g + p + c + 2 * EST.pad;
    height = model.categories.length * (slots * EST.slot + EST.pad) + EST.line + (model.thresholds.length > 0 ? EST.line : 0) + header;
  } else {
    const label = EST.char * categoryChars + EST.pad;
    const category = plot.kind === "line" ? Math.max(label, EST.point) : Math.max(label, slots * Math.max(EST.slot, EST.char * v + g + p));
    const thresholdChars = longest(model.thresholds.flatMap((threshold) => model.variants(threshold.id, "label")));
    width = EST.ticks + model.categories.length * category + EST.char * thresholdChars + EST.pad + 2 * EST.pad;
    height = EST.area + EST.line + header + (c > 0 ? EST.calloutRow : 0);
  }
  const badges = model.variants(plot.id, "badge");
  const headerWidth = EST.char * longest(model.variants(plot.id, "label")) + EST.glyph + (badges.length > 0 ? EST.char * longest(badges) + EST.pad : 0);
  const legend = model.series.reduce((sum, entry) => sum + EST.glyph + EST.char * longest(model.variants(entry.id, "label")) + EST.pad, 0);
  return { width: Math.max(width, headerWidth, legend), height };
}

export function chartSizeInLabels(scene: ChartScene): ChartSize {
  const model = new ChartModel(scene);
  const lastings = foldNumbers(model, scene);
  const machine = new StepMachine(model.index, scene.steps, chartHooks(model));
  const tile = tileSizes(model, lastings);
  const count = model.tiles.length;
  const perRow = Math.min(count, EST.tilesPerRow);
  const rows = Math.ceil(count / EST.tilesPerRow);
  const tiles = tile ? { width: perRow * tile.width + (perRow - 1) * EST.pad, height: rows * (tile.height + EST.pad), tile } : { width: 0, height: 0, tile: null };
  const plot = plotSize(model, scene, lastings, machine.states);
  return {
    width: Math.max(tiles.width, plot?.width ?? 0) + 2 * EST.pad,
    height: tiles.height + (plot?.height ?? 0) + 2 * EST.pad,
    tiles,
    plot,
  };
}

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function advice(scene: ChartScene): { narrower: string; lower: string } {
  const plot = scene.plot;
  const cameras = 'Steps whose "camera" names the plot, a few categories or the tiles still show those readable.';
  if (plot && plot.kind === "bar" && plot.horizontal) {
    return {
      narrower: `Make the chart narrower: shorten the category labels and the longest numbers, use fewer or shorter tiles, or pin callouts to fewer values. ${cameras}`,
      lower: `Make the chart lower: use fewer categories or series, or fewer tiles. ${cameras}`,
    };
  }
  return {
    narrower: `Make the chart narrower: use "horizontal": true for long or many category labels, use fewer categories or tiles, shorten their labels, or pin callouts to fewer values. ${cameras}`,
    lower: `Make the chart lower: use fewer tiles, or pin callouts to fewer values. ${cameras}`,
  };
}

export function estimateChartSize(scene: ChartScene): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const size = chartSizeInLabels(scene);
  const estimate: SizeEstimate = { width: size.width, height: size.height, ...advice(scene) };
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
