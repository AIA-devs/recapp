import { defineTemplate } from "../../core/define.js";
import { estimateThresholdRailsSize } from "./budget.js";
import { checkThresholdRails } from "./check.js";
import { TrEngine } from "./engine.js";
import type { TrFrame } from "./frame.js";
import { normaliseThresholdRails } from "./normalise.js";
import { thresholdRailsSceneSchema, type ThresholdRailsSceneInput } from "./schema.js";
import { TR_CSS } from "./style.js";
import type { TrScene } from "./types.js";

export const thresholdRails = defineTemplate<ThresholdRailsSceneInput, TrScene, TrFrame>({
  name: "threshold-rails",
  summary:
    "One value per iteration, such as a pass, a run or a rollout wave, judged against an enter rail and a looser stay rail, with the rail that applies at each iteration highlighted, the standing after each in a band, failed iterations as gaps that reset or keep the standing, a replay of the same iterations under the other rule, and the consequences that did not happen as ghosts. Not for measured numbers without a rule that judges them (chart), a quantity along a continuous range (range), or named statuses that change for other reasons (states).",
  example: "threshold-rails-price-source.json",
  schema: thresholdRailsSceneSchema,
  css: TR_CSS,
  normalise: normaliseThresholdRails,
  check: checkThresholdRails,
  size: (scene) => estimateThresholdRailsSize(scene),
  engine: (scene) => new TrEngine(scene),
});
