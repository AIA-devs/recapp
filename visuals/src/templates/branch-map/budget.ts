import { StepMachine } from "../../core/machine.js";
import type { SizeEstimate } from "../../core/template.js";
import { chars } from "../timeline/lines.js";
import { SPEC_MEASURE, U, computeBmLayout } from "./layout.js";
import { BmModel } from "./model.js";
import { bmHooks } from "./state.js";
import type { BmScene } from "./types.js";

export const EST = {
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
  chipChar: 0.55,
  chipWidth: 6.25,
} as const;

function hundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

export function bmSizeInLabels(scene: BmScene): { width: number; height: number } {
  const model = new BmModel(scene);
  const machine = new StepMachine(model.index, scene.steps, bmHooks(model));
  const layout = computeBmLayout(model, machine.states, SPEC_MEASURE);
  const titles = scene.steps.flatMap((step) => (step.title === undefined ? [] : [chars(step.title)]));
  const longest = Math.max(0, ...titles);
  const room = titles.length === 0 ? 0 : longest <= EST.titleChars ? EST.titleShort : EST.titleLong;
  const illustrative = scene.illustrative === true;
  let width = layout.bounds.width / U + EST.pictureX;
  if (illustrative) width = Math.max(width, EST.chipChar * longest + EST.chipWidth + EST.pictureX);
  return { width: hundredths(width), height: hundredths(layout.bounds.height / U + EST.pictureY + (illustrative ? Math.max(room, EST.titleShort) : room)) };
}

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function estimateBranchMapSize(scene: BmScene): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const size = bmSizeInLabels(scene);
  const cameras = 'Steps whose "camera" names a branch or a few commits still show those readable.';
  const estimate: SizeEstimate = {
    ...size,
    narrower: `Label fewer commits, draw the commits nobody names as a run, or shorten the chips, the branch names and the commit labels: a column is as wide as its longest label. ${cameras}`,
    lower: `Use fewer branches, fewer brackets over the same commits, or fewer chips on one branch: a lane grows with the larger of its bracket lines and its chips. ${cameras}`,
  };
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
