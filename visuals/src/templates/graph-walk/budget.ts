import { StepMachine } from "../../core/machine.js";
import type { SizeEstimate } from "../../core/template.js";
import { GwModel } from "./model.js";
import { planOf } from "./plan.js";
import { ESTIMATE, skeletonOf } from "./sizes.js";
import { gwHooks } from "./state.js";
import type { GwScene } from "./types.js";

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function estimateGwSize(scene: GwScene): SizeEstimate {
  const model = new GwModel(scene);
  const machine = new StepMachine(model.index, scene.steps, gwHooks(model));
  const skeleton = skeletonOf(planOf(model, machine), model.layers().layers, scene.direction, scene.queue.label, ESTIMATE);
  const graph = Math.round(skeleton.graph.w);
  const queue = skeleton.panel ? Math.round(skeleton.panel.w) : 0;
  return {
    width: round(skeleton.picture.w),
    height: round(skeleton.picture.h),
    narrower: `The graph is about ${String(graph)} label sizes wide${queue > 0 ? ` and the queue about ${String(queue)}` : ""}. Shorten labels, values and weights, leave the visited column out with "visited": false, or use "direction": "down".`,
    lower: `The graph is about ${String(Math.round(skeleton.graph.h))} label sizes high. Show fewer nodes, shorten the ghosts' texts, or use "direction": "right".`,
  };
}
