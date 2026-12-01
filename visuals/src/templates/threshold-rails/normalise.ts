import type { Better, Start } from "./limits.js";
import type { ThresholdRailsSceneInput } from "./schema.js";
import type { TrGhost, TrIteration, TrRail, TrScene, TrStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normaliseThresholdRails(scene: ThresholdRailsSceneInput): TrScene {
  const standing = scene.standing ?? {};
  const out: TrScene = {
    version: 1,
    template: "threshold-rails",
    title: scene.title,
    y: strip({ ...scene.y }),
    better: (scene.better ?? "higher") as Better,
    rails: scene.rails.map((rail) => strip({ ...rail }) as TrRail),
    standing: { in: standing.in ?? "in", out: standing.out ?? "out", start: (standing.start ?? "out") as Start },
    carry: scene.carry ?? false,
    iterations: scene.iterations.map((iteration) => strip({ ...iteration }) as TrIteration),
    ghosts: (scene.ghosts ?? []).map((ghost) => strip({ ...ghost }) as TrGhost),
    steps: scene.steps.map((step) => strip({ ...step }) as TrStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.illustrative !== undefined) out.illustrative = scene.illustrative;
  if (scene.x !== undefined) out.x = { ...scene.x };
  return out;
}
