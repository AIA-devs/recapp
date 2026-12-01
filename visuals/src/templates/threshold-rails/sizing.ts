import type { Measure } from "../../core/template.js";
import { monoUnits, uiUnits } from "../../core/text-units.js";
import { LABEL_PX } from "./limits.js";

export const SPEC_MEASURE: Measure = {
  width: (text, font) => (font.family === "mono" ? monoUnits(text) : uiUnits(text, font.weight >= 600)) * LABEL_PX,
};

export function sizing(measure: Measure): Measure {
  return { width: (text, font) => Math.max(measure.width(text, font), SPEC_MEASURE.width(text, font)) };
}
