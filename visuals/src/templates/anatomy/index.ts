import { checkStepCount, warnLength } from "../../core/check-common.js";
import { defineTemplate } from "../../core/define.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { estimateAnatomyScene } from "./budget.js";
import { checkAnatomyContent, checkAnatomyEntries, checkAnatomyWarnings } from "./check.js";
import { AnEngine } from "./engine.js";
import type { AnFrame } from "./frame.js";
import { normaliseAnatomy } from "./normalise.js";
import { anatomySceneSchema, type AnatomySceneInput } from "./schema.js";
import { AnInstance, anatomyHooks } from "./state.js";
import { ANATOMY_CSS } from "./style.js";
import type { AnScene } from "./types.js";

function checkAnatomy(_input: AnatomySceneInput, scene: AnScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const before = sink.errors.length;
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  const model = checkAnatomyContent(scene, sink, []);
  if (!model) return;
  checkAnatomyEntries([model], scene.steps, sink);
  if (sink.errors.length > before) return;
  const instance = new AnInstance(model, scene.steps);
  const machine = new StepMachine(model.index, scene.steps, anatomyHooks(instance, (id) => model.index.order(id)));
  const refs = machine.refs(sink);
  scene.steps.forEach((step, index) => refs.checkCommon(index, step));
  if (sink.errors.length > before) return;
  checkAnatomyWarnings([instance], scene.steps, machine.states, sink);
}

export const anatomy = defineTemplate<AnatomySceneInput, AnScene, AnFrame>({
  name: "anatomy",
  summary:
    "One composite object opened to its parts, each with an amount, a unit price, a value and a status, then the rule that combines them, evaluated with the values put in, the total beside the stored value, a threshold, and the decision taken; what would have happened otherwise is shown as a ghost and cleared; use it for \"what is inside this one thing, and why it was treated this way\": an invoice and its meters, an order and its lines, a score and its checks, an account and its allowances; it can also be what opens inside a node or an edge of a graph. Not for rows compared column by column (table), a derivation without parts (formula), or components that call each other (flow).",
  example: "anatomy-pool-uncertain-side.json",
  schema: anatomySceneSchema,
  css: ANATOMY_CSS,
  normalise: normaliseAnatomy,
  check: checkAnatomy,
  size: (scene) => estimateAnatomyScene(scene),
  engine: (scene) => new AnEngine(scene),
});
