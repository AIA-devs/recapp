import { defineTemplate } from "../../core/define.js";
import { estimateRangeSize } from "./budget.js";
import { checkRange } from "./check.js";
import { RangeEngine } from "./engine.js";
import type { RangeFrame } from "./frame.js";
import { normaliseRangeScene } from "./normalise.js";
import { rangeSceneSchema, type RangeSceneInput } from "./schema.js";
import { RANGE_CSS } from "./style.js";
import type { RangeScene } from "./types.js";

export const range = defineTemplate<RangeSceneInput, RangeScene, RangeFrame>({
  name: "range",
  summary:
    "How much sits along a continuous range, as bars over bands of a numeric axis such as price ticks, response times or sizes, with a cursor at the current position, the two sides of it in two fills, the band at the cursor or the gap there, and a drain that sweeps one side into a result tile checked against another number within a tolerance. Not for bars over named categories (chart), one value per iteration against thresholds (threshold-rails), or items moving between containers (buckets).",
  example: "range-pool-gap.json",
  schema: rangeSceneSchema,
  css: RANGE_CSS,
  normalise: normaliseRangeScene,
  check: checkRange,
  size: (scene) => estimateRangeSize(scene),
  engine: (scene) => new RangeEngine(scene),
});
