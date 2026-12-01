import { derivedLineId } from "../../core/check-common.js";
import type { StatesSceneInput } from "./schema.js";
import type { StateDef, StatesScene, StatesStep, TransitionDef } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normaliseStates(scene: StatesSceneInput): StatesScene {
  const out: StatesScene = {
    version: 1,
    template: "states",
    title: scene.title,
    direction: scene.direction ?? "right",
    states: scene.states.map((state) => strip({ ...state }) as StateDef),
    transitions: (scene.transitions ?? []).map((transition) => strip({ ...transition, id: transition.id ?? derivedLineId(transition.from, transition.to) }) as TransitionDef),
    steps: scene.steps.map((step) => strip({ ...step }) as StatesStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.item !== undefined) out.item = scene.item;
  if (scene.start !== undefined) out.start = scene.start;
  if (scene.illustrative !== undefined) out.illustrative = scene.illustrative;
  return out;
}
