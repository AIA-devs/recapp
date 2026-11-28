import { SIZE_BUDGET } from "../../core/limits.js";
import { PICTURE } from "../../core/picture.js";
import type { Measure, SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { titleInset } from "../../render/hud-layout.js";
import { estimateMeasure } from "../../render/measure.js";
import { computePipelineLayout, READABLE_ZOOM, REFERENCE_ASPECT } from "./layout.js";
import { PipelineModel } from "./model.js";
import type { PipelineScene } from "./types.js";

export const WIDENING = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 } as const;

export function widenedMeasure(bold: number): Measure {
  const regular = 1 + (bold - 1) * WIDENING.regularShare;
  return {
    width(text, font) {
      const width = estimateMeasure.width(text, font);
      return font.family === "mono" ? width : width * (font.weight >= 600 ? bold : regular);
    },
  };
}

export const ESTIMATE_MEASURES: readonly Measure[] = WIDENING.bold.map(widenedMeasure);

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export const ONE_LINE = { label: 16, sublabel: 18 } as const;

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
  const titles = scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const over = (candidate: { width: number; height: number }) => Math.max(candidate.width / SIZE_BUDGET.width, candidate.height / SIZE_BUDGET.height);
  let size = { width: 0, height: 0 };
  for (const measure of ESTIMATE_MEASURES) {
    const layout = computePipelineLayout(model, measure, REFERENCE_ASPECT);
    const candidate = pictureInLabels(layout.bounds.width, layout.bounds.height, titleInset(titles, PICTURE.width, measure));
    if (over(candidate) > over(size)) size = candidate;
  }
  const cameras = "Steps whose \"camera\" names only a few stages still show those readable.";
  if (model.hasLanes) {
    return {
      width: size.width,
      height: size.height,
      narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(ONE_LINE.label)} characters so that each stage stays one column wide${longest(model)}. ${cameras}`,
      lower: `Make the pipeline lower: keep labels to about ${String(ONE_LINE.label)} characters and sublabels to about ${String(ONE_LINE.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${cameras}`,
    };
  }
  return {
    width: size.width,
    height: size.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${longest(model)} and the item, or merge routine stages into one. ${cameras}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${cameras}`,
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
