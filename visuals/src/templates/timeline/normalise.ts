import type { TimelineSceneInput } from "./schema.js";
import type { TimelineEvent, TimelineGroup, TimelineLane, TimelineScene, TimelineSpan, TimelineStep, TimePatch } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

function normaliseStep(step: TimelineSceneInput["steps"][number]): TimelineStep {
  const { times, ...rest } = step;
  const out = strip({ ...rest }) as TimelineStep;
  if (times !== undefined) {
    const copy: Record<string, TimePatch | null> = {};
    for (const [id, patch] of Object.entries(times)) copy[id] = patch === null ? null : strip({ ...patch });
    out.times = copy;
  }
  return out;
}

export function normaliseTimeline(scene: TimelineSceneInput): TimelineScene {
  const out: TimelineScene = {
    version: 1,
    template: "timeline",
    title: scene.title,
    unit: scene.unit,
    groups: (scene.groups ?? []).map((group) => strip({ ...group }) as TimelineGroup),
    lanes: scene.lanes.map((lane) => strip({ ...lane }) as TimelineLane),
    spans: (scene.spans ?? []).map((span) => strip({ ...span }) as TimelineSpan),
    events: (scene.events ?? []).map((event) => strip({ ...event }) as TimelineEvent),
    steps: scene.steps.map(normaliseStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.clock !== undefined) out.clock = scene.clock;
  return out;
}
