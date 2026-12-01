import type { SizeEstimate } from "../../core/template.js";
import { formulaSize } from "./estimate.js";
import type { FormulaScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function titlesOf(scene: Pick<FormulaScene, "steps">): string[] {
  return scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
}

function computeEstimate(scene: FormulaScene): SizeEstimate {
  const size = formulaSize(scene, scene.steps, { runtime: true, titles: titlesOf(scene), illustrative: scene.illustrative === true });
  return {
    width: size.width,
    height: size.height,
    narrower: "Shorten the longest line, split it into two lines that continue with \"=\", or move long words into the line's label.",
    lower: "Use fewer lines, or put a second derivation into its own scene.",
  };
}

export function estimateFormulaSize(scene: FormulaScene): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const estimate = computeEstimate(scene);
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
