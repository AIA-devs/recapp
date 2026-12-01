import { defineTemplate } from "../../core/define.js";
import { estimateFormulaSize } from "./budget.js";
import { checkFormula } from "./check.js";
import { FormulaEngine } from "./engine.js";
import type { FormulaFrame } from "./frame.js";
import { normaliseFormula } from "./normalise.js";
import { formulaSceneSchema, type FormulaSceneInput } from "./schema.js";
import { FORMULA_CSS } from "./style.js";
import type { FormulaScene } from "./types.js";

export const formula = defineTemplate<FormulaSceneInput, FormulaScene, FormulaFrame>({
  name: "formula",
  summary:
    "A short derivation of one to four lines of math, revealed term by term while the narration says it: a formula with symbols, each value put in at the sentence that says it, the result with its unit, and an assumption shown to be wrong struck through; also a narrow side panel beside another picture; use it when the arithmetic itself is the point: a window, a budget, a size or a cost computed from a rate or a count. Not for measured numbers before and after (chart), the parts of one object and the decision taken from their total (anatomy), or source lines (code).",
  example: "formula-block-window.json",
  schema: formulaSceneSchema,
  css: FORMULA_CSS,
  normalise: normaliseFormula,
  check: checkFormula,
  size: (scene) => estimateFormulaSize(scene),
  engine: (scene) => new FormulaEngine(scene),
});
