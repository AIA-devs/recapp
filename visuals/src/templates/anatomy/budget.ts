import type { SizeEstimate } from "../../core/template.js";
import { AnFacts } from "./facts.js";
import { estimateMeasure } from "../../render/measure.js";
import { ESTIMATE_METRICS, realMetrics } from "./metrics.js";
import { AnModel } from "./model.js";
import { skeletonOf, U, type Skeleton } from "./sizes.js";
import { AnInstance } from "./state.js";
import type { AnContent, AnStep } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function estimatedSkeleton(instance: AnInstance, facts: AnFacts): Skeleton {
  const sk = skeletonOf(instance, facts, ESTIMATE_METRICS);
  const drawn = skeletonOf(instance, facts, realMetrics(estimateMeasure)).picture;
  return { ...sk, picture: { w: Math.max(sk.picture.w, drawn.w), h: Math.max(sk.picture.h, drawn.h) } };
}

export function insideEstimate(content: AnContent, steps: readonly AnStep[]): Skeleton {
  const model = new AnModel(content);
  return estimatedSkeleton(new AnInstance(model, steps), new AnFacts(model, steps));
}

export function titleBand(titles: readonly string[], illustrative: boolean): number {
  const longest = Math.max(0, ...titles.map((title) => title.length));
  if (titles.length === 0) return illustrative ? U.bandShort : 0;
  return longest <= 60 ? U.bandShort : U.bandLong;
}

export function estimateAnatomy(content: AnContent, steps: readonly AnStep[], illustrative: boolean): SizeEstimate {
  const sk = insideEstimate(content, steps);
  const titles = steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const longest = Math.max(0, ...titles.map((title) => title.length));
  let width = sk.picture.w + U.side;
  if (illustrative) width = Math.max(width, U.chipChar * longest + U.chipWidth + U.side);
  const height = sk.picture.h + U.vertical + titleBand(titles, illustrative);
  const parts = Math.round(sk.parts.w);
  return {
    width: round(width),
    height: round(height),
    narrower: `The parts take about ${String(parts)}. Use fewer parts, shorten figures and captions, or move a part's detail into its note.`,
    lower: `The card is about ${String(Math.round(sk.card.h))} label sizes high. Leave out the rule's evaluated row or a readout, use fewer outcomes, or move detail into notes.`,
  };
}

export function estimateAnatomyScene(scene: AnContent & { steps: AnStep[]; illustrative?: boolean }): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const estimate = estimateAnatomy(scene, scene.steps, scene.illustrative === true);
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
