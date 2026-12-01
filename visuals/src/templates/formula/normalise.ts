import type { FormulaSceneInput } from "./schema.js";
import type { FormulaLine, FormulaScene, FormulaStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normaliseFormula(scene: FormulaSceneInput): FormulaScene {
  const out: FormulaScene = {
    version: 1,
    template: "formula",
    title: scene.title,
    align: scene.align === "left" ? "left" : "equals",
    lines: scene.lines.map((line) => strip({ ...line }) as FormulaLine),
    steps: scene.steps.map((step) => strip({ ...step }) as FormulaStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.illustrative !== undefined) out.illustrative = scene.illustrative;
  return out;
}
