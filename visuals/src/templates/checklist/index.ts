import { defineTemplate } from "../../core/define.js";
import { estimateChecklistSize } from "./budget.js";
import { checkChecklist } from "./check.js";
import { ChecklistEngine } from "./engine.js";
import type { ChecklistFrame } from "./frame.js";
import { normaliseChecklist } from "./normalise.js";
import { checklistSceneSchema, type ChecklistSceneInput } from "./schema.js";
import { CHECKLIST_CSS } from "./style.js";
import type { ChecklistScene } from "./types.js";

export const checklist = defineTemplate<ChecklistSceneInput, ChecklistScene, ChecklistFrame>({
  name: "checklist",
  summary:
    "What the person asked for set against what the agent did: each ask with its result (done, partly, not done, done differently, dropped), the pieces of work linked to the asks they answer, work nobody asked for, and the risks still open, ticked one by one under a running tally; for the end of a piece of work whose request had several parts, usually as the last visual, after one that shows how the work behaves, and as the first only when the person asks what was done. Not for how the built thing works (flow, sequence, states), which files changed (tree) or what changed in them (code), or a number before and after (chart).",
  example: "checklist-order-emails.json",
  schema: checklistSceneSchema,
  css: CHECKLIST_CSS,
  normalise: normaliseChecklist,
  check: checkChecklist,
  size: (scene) => estimateChecklistSize(scene),
  engine: (scene) => new ChecklistEngine(scene),
});
