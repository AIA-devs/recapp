import { defineTemplate } from "../../core/define.js";
import { estimateStatesSize } from "./budget.js";
import { checkStates } from "./check.js";
import { StatesEngine } from "./engine.js";
import type { StatesFrame } from "./frame.js";
import { normaliseStates } from "./normalise.js";
import { statesSceneSchema, type StatesSceneInput } from "./schema.js";
import { STATES_CSS } from "./style.js";
import type { StatesScene } from "./types.js";

export const states = defineTemplate<StatesSceneInput, StatesScene, StatesFrame>({
  name: "states",
  summary:
    "The life of one thing, such as an order, a connection, a job or a mode of a screen: the states the code lets it be in and the events that move it from one to another, branches and the ways back included, with a token that travels along the transitions to show where the thing is now. Not for one line of stages that never goes back (pipeline), the calls between parties (sequence), how long each state lasts (timeline), many things waiting at once (buckets), or where a mode of a screen shows on it (layout).",
  example: "states-order-payment.json",
  schema: statesSceneSchema,
  css: STATES_CSS,
  normalise: normaliseStates,
  check: checkStates,
  size: (scene) => estimateStatesSize(scene),
  engine: (scene) => new StatesEngine(scene),
});
