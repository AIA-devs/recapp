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
    "One value per iteration, such as a pass, a run, a check or a rollout wave, judged against an enter rail and a looser stay rail: the rail that applies at each iteration is highlighted, the standing after each is a band under the plot, a failed iteration is a gap that resets or keeps the standing, the same iterations are replayed under the other rule on the same picture, and the consequences that did not happen are ghosts; use it when a rule with a memory decides something from a measured value: hysteresis, qualify and stay qualified, a circuit breaker, an autoscaler, a promotion gate. Not for measured numbers without a rule that judges them (chart), a quantity along a continuous range (range), or named statuses that change for other reasons (states).",
  example: "threshold-rails-price-source.json",
  schema: thresholdRailsSceneSchema,
  css: TR_CSS,
  normalise: normaliseThresholdRails,
  check: checkThresholdRails,
  size: (scene) => estimateThresholdRailsSize(scene),
  engine: (scene) => new TrEngine(scene),
});
