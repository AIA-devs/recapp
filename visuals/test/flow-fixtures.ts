import { validateScene } from "../src/core/validate.js";
import { isDeck } from "../src/core/validate.js";
import { FlowEngine } from "../src/templates/flow/engine.js";
import type { FlowScene } from "../src/templates/flow/types.js";
import type { FlowState } from "../src/templates/flow/state.js";
import { example, type Json } from "./helpers.js";

export function flowEngine(input: unknown): FlowEngine {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  const value = result.value;
  if (isDeck(value)) {
    const scene = value.scenes.find((s) => s.template === "flow");
    if (!scene) throw new Error("No flow scene in deck");
    return new FlowEngine(scene as FlowScene);
  }
  return new FlowEngine(value as FlowScene);
}

export function deckFlowScene(): Json {
  const deck = example("deck-catalog-cache");
  const scene = (deck["scenes"] as Json[]).find((s) => s["template"] === "flow") as Json;
  return { version: 1, ...scene };
}

export const FLOW_EXAMPLES: [string, () => unknown][] = [
  ["flow-order-emails", () => example("flow-order-emails")],
  ["flow-two-databases", () => example("flow-two-databases")],
  ["deck-catalog-cache (flow scene)", () => example("deck-catalog-cache")],
];

export function serialiseState(state: FlowState): unknown {
  return {
    index: state.index,
    objects: [...state.objects.entries()].sort(([a], [b]) => a.localeCompare(b)),
    visible: [...state.visible].sort(),
    open: state.lasting.open,
    openPath: state.lasting.openPath,
    camera: state.camera,
    region: state.region,
    focus: state.focus,
    emphasis: [...state.emphasis.entries()].sort(([a], [b]) => a.localeCompare(b)),
    title: state.title,
    pulse: state.pulse,
    callouts: state.callouts,
    packets: state.moment.packets,
  };
}

export { seededRandom } from "../scripts/random.js";
