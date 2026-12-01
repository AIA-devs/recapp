import type { RangeSceneInput } from "./schema.js";
import type { RangeBand, RangeComparison, RangeGhost, RangePlot, RangeScene, RangeStep, RangeTile } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

function normalisePlot(plot: RangeSceneInput["plot"]): RangePlot {
  const { axis, quantity, bands, cursor, sides, ...rest } = plot;
  const out = { ...(strip({ ...rest }) as Omit<RangePlot, "axis" | "quantity" | "bands" | "cursor" | "sides">), axis: strip({ ...axis }), quantity: strip({ ...quantity }), bands: bands.map((band) => strip({ ...band }) as RangeBand) } as RangePlot;
  if (cursor) out.cursor = { ...cursor };
  if (sides) out.sides = { ...sides };
  return out;
}

function normaliseStep(step: RangeSceneInput["steps"][number]): RangeStep {
  const { drain, ...rest } = step;
  const out = strip({ ...rest }) as RangeStep;
  if (drain) out.drain = { ...drain };
  return out;
}

export function normaliseRangeScene(scene: RangeSceneInput): RangeScene {
  const out: RangeScene = {
    version: 1,
    template: "range",
    title: scene.title,
    plot: normalisePlot(scene.plot),
    tiles: (scene.tiles ?? []).map((tile) => strip({ ...tile }) as RangeTile),
    comparisons: (scene.comparisons ?? []).map((comparison) => strip({ ...comparison, relative: comparison.relative ?? true }) as RangeComparison),
    ghosts: (scene.ghosts ?? []).map((ghost) => strip({ ...ghost }) as RangeGhost),
    steps: scene.steps.map(normaliseStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.illustrative !== undefined) out.illustrative = scene.illustrative;
  return out;
}
