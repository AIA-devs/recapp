import { StepMachine } from "../../core/machine.js";
import type { SizeEstimate } from "../../core/template.js";
import { chars } from "../timeline/lines.js";
import { computeRangeLayout, ESTIMATE, LABEL_PX } from "./layout.js";
import { RangeModel } from "./model.js";
import { rangeHooks } from "./state.js";
import type { RangeScene } from "./types.js";

export const EST = {
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
  chipChar: 0.55,
  chipWidth: 6.25,
  callout: 16.6,
} as const;

function hundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

export function titleBand(titles: readonly number[], illustrative: boolean): number {
  if (titles.length === 0) return illustrative ? EST.titleShort : 0;
  return Math.max(...titles) <= EST.titleChars ? EST.titleShort : EST.titleLong;
}

export function estimateRangeSize(scene: RangeScene): SizeEstimate {
  const model = new RangeModel(scene);
  const machine = new StepMachine(model.index, scene.steps, rangeHooks(model));
  const layout = computeRangeLayout(model, machine.states, ESTIMATE);
  const titles = scene.steps.flatMap((step) => (step.title === undefined ? [] : [chars(step.title)]));
  const illustrative = scene.illustrative === true;
  let width = layout.bounds.width / LABEL_PX + (model.hasCallout ? EST.callout : 0) + EST.pictureX;
  if (illustrative) width = Math.max(width, EST.chipChar * Math.max(0, ...titles) + EST.chipWidth + EST.pictureX);
  const height = layout.bounds.height / LABEL_PX + EST.pictureY + titleBand(titles, illustrative);
  const lines = layout.plot.labelLines;
  return {
    width: hundredths(width),
    height: hundredths(height),
    narrower: "Shorten the band labels, the tile labels and their units, or use fewer tiles; steps whose \"camera\" names the plot or a few bands still show those readable.",
    lower: `Band labels take ${String(lines)} ${lines === 1 ? "line" : "lines"}, a ghost row takes room from the plot, and each comparison and tile row adds its height. Shorten the labels, label fewer bands, put the detail into their notes, or drop a ghost or a comparison.`,
  };
}
