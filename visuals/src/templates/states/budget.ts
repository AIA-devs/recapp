import { SIZE_BUDGET } from "../../core/limits.js";
import { PICTURE } from "../../core/picture.js";
import type { SizeEstimate } from "../../core/template.js";
import { quote, quoteList } from "../../core/words.js";
import { TEXT } from "../../render/fonts.js";
import { titleInset } from "../../render/hud-layout.js";
import { estimateMeasure } from "../../render/measure.js";
import { computeStatesLayout } from "./layout.js";
import { StatesModel } from "./model.js";
import type { StatesScene } from "./types.js";

export const EST = {
  char: 0.55,
  titleBand: 2.9,
  chip: 6.25,
  chipPad: 6.2,
} as const;

export interface StatesSize {
  width: number;
  height: number;
}

function chars(text: string): number {
  return [...text].length;
}

function hundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

function longest(texts: readonly string[]): number {
  return Math.max(0, ...texts.map(chars));
}

const SMALLEST_LABEL = Math.min(TEXT.label.size, TEXT.edgeLabel.size, TEXT.packet.size);
const READABLE_ZOOM = PICTURE.minText / SMALLEST_LABEL;

export function statesSizeInLabels(scene: StatesScene): StatesSize {
  const layout = computeStatesLayout(new StatesModel(scene), estimateMeasure);
  const titles = scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const illustrative = scene.illustrative === true;
  let top = titleInset(titles, PICTURE.width, estimateMeasure);
  if (illustrative) top = Math.max(top, EST.titleBand * (PICTURE.height / SIZE_BUDGET.height));
  let width = ((layout.bounds.width * READABLE_ZOOM + 2 * PICTURE.pad) / PICTURE.width) * SIZE_BUDGET.width;
  if (illustrative) width = Math.max(width, EST.char * longest(titles) + EST.chip + EST.chipPad);
  return { width, height: ((layout.bounds.height * READABLE_ZOOM + 2 * PICTURE.pad + top) / PICTURE.height) * SIZE_BUDGET.height };
}

function longestTexts(model: StatesModel): string {
  const texts = [...model.states.flatMap((id) => [...model.variants(id, "label"), ...model.variants(id, "sublabel")]), ...model.transitions.flatMap((id) => model.variants(id, "label"))];
  if (model.scene.item !== undefined) texts.push(model.scene.item);
  const top = [...new Set(texts)].sort((a, b) => chars(b) - chars(a) || a.localeCompare(b)).slice(0, 3);
  return top.length > 0 ? ` (the longest: ${quoteList(top)})` : "";
}

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function computeEstimate(scene: StatesScene): SizeEstimate {
  const size = statesSizeInLabels(scene);
  const model = new StatesModel(scene);
  const width = hundredths(size.width);
  const height = hundredths(size.height);
  const root = quote(model.root ?? "start");
  const cameras = "Steps whose \"camera\" names a few states still show those readable.";
  if (model.direction === "right") {
    return {
      width,
      height,
      narrower: `Shorten the labels of states and transitions and the item${longestTexts(model)}, use "direction": "down" for a long life, or split the life into two scenes.${cameras}`,
      lower: `Put fewer states at the same number of transitions from ${root}, shorten sublabels so that fewer states need two lines, or split the life into two scenes. ${cameras}`,
    };
  }
  return {
    width,
    height,
    narrower: `Shorten the labels of states and the item${longestTexts(model)}, put fewer states at the same number of transitions from ${root}, or split the life into two scenes.${cameras}`,
    lower: `Use "direction": "right" for a short life with few layers, or split the life into two scenes. ${cameras}`,
  };
}

export function estimateStatesSize(scene: StatesScene): SizeEstimate {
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
