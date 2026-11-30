import { numberText } from "../../core/words.js";
import { axisOf, decimalsOf, signedText, tickStep, tickText, withUnit, type Axis } from "../chart/numbers.js";

export { decimalsOf, signedText, withUnit };

export interface XTick {
  value: number;
  text: string;
}

export function roundHalfAway(value: number, decimals: number): number {
  const text = numberText(Math.abs(value));
  const point = text.indexOf(".");
  const whole = point < 0 ? text : text.slice(0, point);
  const fraction = point < 0 ? "" : text.slice(point + 1);
  if (fraction.length <= decimals) return value;
  const kept = BigInt(`${whole}${fraction.slice(0, decimals)}`);
  const up = fraction.charCodeAt(decimals) >= 53;
  const digits = (up ? kept + 1n : kept).toString().padStart(decimals + 1, "0");
  const cut = digits.length - decimals;
  const magnitude = Number(decimals > 0 ? `${digits.slice(0, cut)}.${digits.slice(cut)}` : digits);
  return magnitude === 0 ? 0 : value < 0 ? -magnitude : magnitude;
}

export function axisTicks(from: number, to: number): XTick[] {
  const { m, k } = tickStep(to - from);
  const step = k >= 0 ? m * 10 ** k : m / 10 ** -k;
  const first = Math.ceil(from / step - 1e-9);
  const last = Math.floor(to / step + 1e-9);
  const out: XTick[] = [];
  for (let i = first; i <= last; i++) out.push({ value: k >= 0 ? i * m * 10 ** k : (i * m) / 10 ** -k, text: tickText(i, m, k) });
  return out;
}

export function valueAxis(values: Iterable<number>): Axis | null {
  return axisOf([0, ...values]);
}

export function positionText(at: number, decimals: number | null): string {
  return signedText(decimals === null ? at : roundHalfAway(at, decimals));
}

export type TileNumber = number | string | null;

export function tileNumberText(value: TileNumber): string {
  if (value === null) return "—";
  return typeof value === "number" ? signedText(value) : value;
}

export interface Comparison {
  holds: boolean;
  difference: string | null;
}

export function compare(a: TileNumber, b: TileNumber, within: number, relative: boolean, unit: string | null): Comparison | null {
  if (typeof a !== "number" || typeof b !== "number") return null;
  const gap = Math.abs(a - b);
  if (!relative) {
    const rounded = roundHalfAway(gap, Math.max(decimalsOf(a), decimalsOf(b)));
    return { holds: gap <= within, difference: withUnit(signedText(rounded), unit) };
  }
  if (b === 0) return { holds: a === 0, difference: null };
  const percent = (100 * gap) / Math.abs(b);
  return { holds: 100 * gap <= within * Math.abs(b), difference: `${signedText(roundHalfAway(percent, decimalsOf(within) + 1))} %` };
}

export function withinText(within: number, relative: boolean, unit: string | null): string {
  return relative ? `within ${signedText(within)} %` : `within ${withUnit(signedText(within), unit)}`;
}
