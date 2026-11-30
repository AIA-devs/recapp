import { defineTemplate } from "../../core/define.js";
import { estimateChartSize } from "./budget.js";
import { checkChart } from "./check.js";
import { ChartEngine } from "./engine.js";
import type { ChartFrame } from "./frame.js";
import { normaliseChartScene } from "./normalise.js";
import { chartSceneSchema, type ChartSceneInput } from "./schema.js";
import { CHART_CSS } from "./style.js";
import type { ChartScene } from "./types.js";

export const chart = defineTemplate<ChartSceneInput, ChartScene, ChartFrame>({
  name: "chart",
  summary:
    "Measured numbers before and after the work: up to four big-number tiles, each a headline measure with the number it is compared with, and one plot of bars or a line comparing one measure in one unit across endpoints, pages, builds, stages or the options a choice was made between; only when the context gives the numbers, such as a benchmark or a measurement in the agent's report. Not for rows with several columns or options compared field by field (table), when things run and how long each takes (timeline), or a count moving through stages (pipeline).",
  example: "chart-api-latency.json",
  schema: chartSceneSchema,
  css: CHART_CSS,
  normalise: normaliseChartScene,
  check: checkChart,
  size: (scene) => estimateChartSize(scene),
  engine: (scene) => new ChartEngine(scene),
});
