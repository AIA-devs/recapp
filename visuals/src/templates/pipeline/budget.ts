import { SIZE_BUDGET } from "../../core/limits.js";
import { PICTURE } from "../../core/picture.js";
import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { titleInset } from "../../render/hud-layout.js";
import { estimateMeasure } from "../../render/measure.js";
import { computePipelineLayout, READABLE_ZOOM, REFERENCE_ASPECT } from "./layout.js";
import { PipelineModel } from "./model.js";
import type { PipelineScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function pictureInLabels(width: number, height: number, top: number): { width: number; height: number } {
  return {
    width: ((width * READABLE_ZOOM + 2 * PICTURE.pad) / PICTURE.width) * SIZE_BUDGET.width,
    height: ((height * READABLE_ZOOM + 2 * PICTURE.pad + top) / PICTURE.height) * SIZE_BUDGET.height,
  };
}

function longest(model: PipelineModel): string {
  const labels = model.stages
    .flatMap((id) => [...model.variants(id, "label"), ...model.variants(id, "sublabel")])
    .sort((a, b) => b.length - a.length || a.localeCompare(b))
    .slice(0, 3);
  return labels.length > 0 ? ` (the longest: ${quoteList(labels)})` : "";
}

function computeEstimate(scene: PipelineScene): SizeEstimate {
  const model = new PipelineModel(scene);
  const layout = computePipelineLayout(model, estimateMeasure, REFERENCE_ASPECT);
  const top = titleInset(scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), PICTURE.width, estimateMeasure);
  const size = pictureInLabels(layout.bounds.width, layout.bounds.height, top);
  const lanes = model.hasLanes ? ", or use fewer lanes" : "";
  const cameras = "Steps whose \"camera\" names only a few stages still show those readable.";
  return {
    width: size.width,
    height: size.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${longest(model)} and the item, or merge routine stages into one. ${cameras}`,
    lower: `Make the pipeline lower: use fewer stages${lanes}, or shorter labels and sublabels that fit on one line. ${cameras}`,
  };
}

export function estimatePipelineSize(scene: PipelineScene): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const estimate = computeEstimate(scene);
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
