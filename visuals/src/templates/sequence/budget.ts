import { SIZE_BUDGET } from "../../core/limits.js";
import { PICTURE } from "../../core/picture.js";
import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { titleInset } from "../../render/hud-layout.js";
import { estimateMeasure } from "../../render/measure.js";
import { computeSequenceLayout, READABLE_ZOOM, REFERENCE_ASPECT } from "./layout.js";
import { SequenceModel } from "./model.js";
import type { SequenceScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function sequencePictureInLabels(width: number, height: number, top: number): { width: number; height: number } {
  return {
    width: ((width * READABLE_ZOOM + 2 * PICTURE.pad) / PICTURE.width) * SIZE_BUDGET.width,
    height: ((height * READABLE_ZOOM + 2 * PICTURE.pad + top) / PICTURE.height) * SIZE_BUDGET.height,
  };
}

function longest(labels: readonly string[]): string {
  const sorted = [...labels].sort((a, b) => b.length - a.length || a.localeCompare(b)).slice(0, 3);
  return sorted.length > 0 ? ` (the longest: ${quoteList(sorted)})` : "";
}

function computeEstimate(scene: SequenceScene): SizeEstimate {
  const model = new SequenceModel(scene);
  const layout = computeSequenceLayout(model, estimateMeasure, REFERENCE_ASPECT);
  const top = titleInset(scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), PICTURE.width, estimateMeasure);
  const size = sequencePictureInLabels(layout.top.width, layout.top.height, top);
  const messages = longest(scene.messages.map((message) => message.label));
  const participants = scene.participants.length;
  return {
    width: size.width,
    height: size.height,
    narrower: `Make the picture narrower: shorten the longest message labels${messages} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(participants)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(scene.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`,
  };
}

export function estimateSequenceSize(scene: SequenceScene): SizeEstimate {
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
