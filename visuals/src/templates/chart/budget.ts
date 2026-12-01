import { StepMachine } from "../../core/machine.js";
import type { SizeEstimate } from "../../core/template.js";
import { estimateMeasure } from "../../render/measure.js";
import { computeChartLayout, LABEL_PX, REFERENCE_ASPECT } from "./layout.js";
import { ChartModel } from "./model.js";
import { axisOf, sumOf, type Axis } from "./numbers.js";
import { applyValues, chartHooks, numberAt, type ChartLasting } from "./state.js";
import type { ChartScene } from "./types.js";

export const EST = {
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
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

export interface ChartSize {
  width: number;
  height: number;
}

function hundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

export function chartSizeInLabels(scene: ChartScene): ChartSize {
  const model = new ChartModel(scene);
  const machine = new StepMachine(model.index, scene.steps, chartHooks(model));
  const axis = model.plot ? valueRange(model, scene) : null;
  const layout = computeChartLayout(model, machine.states, axis, estimateMeasure, REFERENCE_ASPECT, true);
  const titles = scene.steps.flatMap((step) => (step.title === undefined ? [] : [[...step.title].length]));
  const titleRoom = titles.length === 0 ? 0 : Math.max(...titles) <= EST.titleChars ? EST.titleShort : EST.titleLong;
  return {
    width: hundredths(layout.bounds.width / LABEL_PX + EST.pictureX),
    height: hundredths(layout.bounds.height / LABEL_PX + EST.pictureY + titleRoom),
  };
}

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function advice(scene: ChartScene): { narrower: string; lower: string } {
  const plot = scene.plot;
  const cameras = 'Steps whose "camera" names the plot, a few categories or the tiles still show those readable.';
  if (plot && plot.kind === "bar" && plot.horizontal) {
    return {
      narrower: `Make the chart narrower: shorten the category labels and the longest numbers, or use fewer or shorter tiles. ${cameras}`,
      lower: `Make the chart lower: use fewer categories or series, or fewer tiles. ${cameras}`,
    };
  }
  return {
    narrower: `Make the chart narrower: use "horizontal": true for long or many category labels, use fewer categories or tiles, or shorten their labels. ${cameras}`,
    lower: `Make the chart lower: use fewer tiles. ${cameras}`,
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
