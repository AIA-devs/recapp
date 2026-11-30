import { defineTemplate } from "../../core/define.js";
import type { TemplateDefinition } from "../../core/template.js";
import { estimateTimelineSize } from "./budget.js";
import { checkTimeline } from "./check.js";
import { TimelineEngine } from "./engine.js";
import type { TimelineFrame } from "./frame.js";
import { normaliseTimeline } from "./normalise.js";
import { timelineSceneSchema, type TimelineSceneInput } from "./schema.js";
import { TIMELINE_CSS } from "./style.js";
import type { TimelineScene } from "./types.js";

const base = defineTemplate<TimelineSceneInput, TimelineScene, TimelineFrame>({
  name: "timeline",
  summary:
    "When things happen and how long they take, as bars on one time axis with measured or scheduled times: requests in a waterfall, work done one after another against the same work in parallel, a build or a speed fix before and after, the waits between the retries of one call, from a log or a schedule, the jobs of a schedule; a now line shows what has finished by a given moment. Not for the order of calls when their length does not matter (sequence), stages without times (pipeline), totals compared as numbers (chart), or the statuses of one thing (states).",
  example: "timeline-parallel-requests.json",
  schema: timelineSceneSchema,
  css: TIMELINE_CSS,
  normalise: normaliseTimeline,
  check: checkTimeline,
  size: (scene) => estimateTimelineSize(scene),
  engine: (scene) => new TimelineEngine(scene),
});

function withoutHiddenLanes(input: unknown, report: (index: number, id: string) => void): unknown {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return input;
  const lanes = (input as Record<string, unknown>)["lanes"];
  if (!Array.isArray(lanes)) return input;
  let changed = false;
  const copy = lanes.map((lane: unknown, i) => {
    if (typeof lane !== "object" || lane === null || Array.isArray(lane) || !Object.prototype.hasOwnProperty.call(lane, "hidden")) return lane;
    const { hidden: _hidden, ...rest } = lane as Record<string, unknown>;
    const id = typeof rest["id"] === "string" ? rest["id"] : String(i);
    report(i, id);
    changed = true;
    return rest;
  });
  return changed ? { ...(input as Record<string, unknown>), lanes: copy } : input;
}

export const timeline: TemplateDefinition = {
  ...base,
  validate(input, ctx) {
    const before = ctx.sink.errors.length;
    const cleaned = withoutHiddenLanes(input, (index, id) => ctx.sink.error(["lanes", index, "hidden"], `Lane ${JSON.stringify(id)} has "hidden".`, "Lanes cannot be hidden. Put the lane in a group and hide the group."));
    const scene = base.validate(cleaned, ctx);
    return ctx.sink.errors.length > before ? undefined : scene;
  },
};
