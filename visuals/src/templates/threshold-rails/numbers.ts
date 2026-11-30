import { signedText, withUnit } from "../chart/numbers.js";
import type { Better } from "./limits.js";

export { axisOf, signedText, withUnit, type Axis } from "../chart/numbers.js";

export function valueText(value: number, unit: string | null): string {
  return withUnit(signedText(value), unit);
}

export function sign(better: Better): string {
  return better === "lower" ? "≤" : "≥";
}

export function railText(label: string, better: Better, value: number, unit: string | null): string {
  return `${label} ${sign(better)} ${valueText(value, unit)}`;
}
