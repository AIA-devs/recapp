import type { SizeEstimate } from "../../core/template.js";
import { computeRulerLayout, SPEC_MEASURE, U } from "./layout.js";
import { RulerModel } from "./model.js";
import { textUnits } from "./numbers.js";
import type { RulerScene } from "./types.js";

export const EST = {
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
  chip: 6.25,
  chipChar: 0.55,
} as const;

function hundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

export function rulerSizeInLabels(scene: RulerScene): { width: number; height: number } {
  const layout = computeRulerLayout(new RulerModel(scene), SPEC_MEASURE, textUnits("  ") * U);
  const titles = scene.steps.flatMap((step) => (step.title === undefined ? [] : [[...step.title].length]));
  const longest = titles.length === 0 ? 0 : Math.max(...titles);
  const room = titles.length === 0 ? 0 : longest <= EST.titleChars ? EST.titleShort : EST.titleLong;
  const band = scene.illustrative === true ? Math.max(room, EST.titleShort) : room;
  const width = layout.bounds.width / U + EST.pictureX;
  return {
    width: hundredths(scene.illustrative === true ? Math.max(width, EST.chipChar * longest + EST.chip + EST.pictureX) : width),
    height: hundredths(layout.bounds.height / U + EST.pictureY + band),
  };
}

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function estimateRulerSize(scene: RulerScene): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const size = rulerSizeInLabels(scene);
  const cameras = 'Steps whose "camera" names a window, a pin or a gap still show those readable.';
  const estimate: SizeEstimate = {
    ...size,
    narrower: `Shorten the labels of windows and pins, the label of a rate or of a scale, and the units: the ruler keeps its length, so the label column and the texts that reach the ends make the picture wider. ${cameras}`,
    lower: `Shorten the labels of windows and pins so fewer of them stack on extra lines above and below the scales, give fewer pins a readout, use fewer windows or gaps. ${cameras}`,
  };
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
