import type { Measure } from "../../core/template.js";
import { ESTIMATE } from "../graph-walk/sizes.js";
import { LABEL_PX } from "./limits.js";

export const SPEC_MEASURE: Measure = {
  width: (text, font) => (font.family === "mono" ? ESTIMATE.mono(text) : ESTIMATE.text(text)) * LABEL_PX,
};

export function sizing(measure: Measure): Measure {
  return { width: (text, font) => Math.max(measure.width(text, font), SPEC_MEASURE.width(text, font)) };
}
