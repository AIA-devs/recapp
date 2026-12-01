import type { SizeEstimate } from "../../core/template.js";
import { computeTrLayout, scaleAxis } from "./layout.js";
import { LABEL_PX } from "./limits.js";
import { TrModel } from "./model.js";
import { SPEC_MEASURE } from "./sizing.js";
import type { TrScene } from "./types.js";

export const EST = {
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
  chipChar: 0.55,
  chipWidth: 6.25,
} as const;

export { SPEC_MEASURE };

export interface TrSize {
  width: number;
  height: number;
  columns: number;
  column: number;
  lines: number;
}

function hundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

export function trSizeInLabels(scene: TrScene): TrSize | null {
  const model = new TrModel(scene);
  const axis = scaleAxis(model);
  if (!axis) return null;
  const layout = computeTrLayout(model, SPEC_MEASURE, axis);
  const longest = Math.max(0, ...scene.steps.flatMap((step) => (step.title === undefined ? [] : [[...step.title].length])));
  const titled = scene.steps.some((step) => step.title !== undefined);
  const illustrative = scene.illustrative === true;
  const room = titled ? (longest <= EST.titleChars ? EST.titleShort : EST.titleLong) : illustrative ? EST.titleShort : 0;
  let width = layout.bounds.width / LABEL_PX + EST.pictureX;
  if (illustrative) width = Math.max(width, EST.chipChar * longest + EST.chipWidth + EST.pictureX);
  const lines = new Set([...layout.ghosts.values()].map((ghost) => ghost.line)).size;
  return { width: hundredths(width), height: hundredths(layout.bounds.height / LABEL_PX + EST.pictureY + room), columns: scene.iterations.length, column: hundredths(layout.columnWidth / LABEL_PX), lines };
}

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function estimateThresholdRailsSize(scene: TrScene): SizeEstimate | null {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const size = trSizeInLabels(scene);
  if (!size) return null;
  const cameras = 'Steps whose "camera" names a few iterations still show those readable.';
  const estimate: SizeEstimate = {
    width: size.width,
    height: size.height,
    narrower: `The picture is about ${String(Math.round(size.width))} label sizes wide: ${String(size.columns)} columns of ${String(size.column)}. Plot fewer iterations, or shorten their labels, values and errors. ${cameras}`,
    lower: `The picture is about ${String(Math.round(size.height))} label sizes high, with ${String(size.lines)} ${size.lines === 1 ? "line" : "lines"} of ghosts. Keep fewer ghosts, or shorter ones. ${cameras}`,
  };
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
