import { StepMachine } from "../../core/machine.js";
import type { SizeEstimate } from "../../core/template.js";
import { estimateMeasure } from "../../render/measure.js";
import { computeGwLayout, S } from "./layout.js";
import { GwModel } from "./model.js";
import { planOf } from "./plan.js";
import { ESTIMATE, skeletonOf, U } from "./sizes.js";
import { gwHooks } from "./state.js";
import type { GwScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeEstimate(scene: GwScene): SizeEstimate {
  const model = new GwModel(scene);
  const machine = new StepMachine(model.index, scene.steps, gwHooks(model));
  const skeleton = skeletonOf(planOf(model, machine), model.layers().layers, scene.direction, scene.queue.label, ESTIMATE);
  const layout = computeGwLayout(model, machine, estimateMeasure);
  const drawn = { w: U.side + layout.bounds.width / S, h: U.vertical + skeleton.band + layout.bounds.height / S };
  const graph = Math.round(Math.max(skeleton.graph.w, layout.graph.width / S));
  const queue = skeleton.panel ? Math.round(skeleton.panel.w) : 0;
  return {
    width: round(Math.max(skeleton.picture.w, drawn.w)),
    height: round(Math.max(skeleton.picture.h, drawn.h)),
    narrower: `The graph is about ${String(graph)} label sizes wide${queue > 0 ? ` and the queue about ${String(queue)}` : ""}. Shorten labels, values and weights, leave the visited column out with "visited": false, or use "direction": "down".`,
    lower: `The graph is about ${String(Math.round(Math.max(skeleton.graph.h, layout.graph.height / S)))} label sizes high. Show fewer nodes, shorten the ghosts' texts, or use "direction": "right".`,
  };
}

export function estimateGwSize(scene: GwScene): SizeEstimate {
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
