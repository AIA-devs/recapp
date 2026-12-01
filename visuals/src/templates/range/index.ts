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
    "How much sits along a continuous range: bars over bands of a numeric axis, such as response times, sizes, ages or price ticks, with a cursor at the current position, the two sides of it drawn in two fills, the band the cursor stands in highlighted or the gap it stands in, and a drain that sweeps one side into a result tile, checked against another number within a tolerance; use it when where a position falls in a distribution explains the behaviour: a timeout that cuts off the slow requests, a size limit that rejects the large files, a price that sits between ranges. Not for bars over named categories (chart), one value per iteration judged against thresholds (threshold-rails), or items that move between containers (buckets).",
  example: "range-pool-gap.json",
  schema: rangeSceneSchema,
  css: RANGE_CSS,
  normalise: normaliseRangeScene,
  check: checkRange,
  size: (scene) => estimateRangeSize(scene),
  engine: (scene) => new RangeEngine(scene),
});
