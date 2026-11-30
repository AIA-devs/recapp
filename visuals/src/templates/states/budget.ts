import type { SizeEstimate } from "../../core/template.js";
import { quote, quoteList } from "../../core/words.js";
import { TEXT } from "../../render/fonts.js";
import { estimateMeasure } from "../../render/measure.js";
import { computeStatesLayout } from "./layout.js";
import { StatesModel } from "./model.js";
import type { StatesScene } from "./types.js";

export const EST = {
  char: 0.55,
  pictureX: 6.2,
  pictureY: 6.0,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
  chip: 6.25,
} as const;

export interface StatesSize {
  width: number;
  height: number;
  title: number;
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

export function titleRoom(scene: StatesScene): number {
  const titles = scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  if (titles.length === 0) return scene.illustrative === true ? EST.titleShort : 0;
  return Math.max(...titles.map(chars)) <= EST.titleChars ? EST.titleShort : EST.titleLong;
}

export function statesSizeInLabels(scene: StatesScene): StatesSize {
  const layout = computeStatesLayout(new StatesModel(scene), estimateMeasure);
  const title = titleRoom(scene);
  let width = layout.bounds.width / TEXT.label.size + EST.pictureX;
  if (scene.illustrative === true) {
    const titles = scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
    width = Math.max(width, EST.char * longest(titles) + EST.chip + EST.pictureX);
  }
  return { width, height: layout.bounds.height / TEXT.label.size + EST.pictureY + title, title };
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
