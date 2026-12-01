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

function scaled(value: number, decimals: number): bigint {
  return BigInt(Math.round(value * 10 ** decimals));
}

export function compare(a: TileNumber, b: TileNumber, within: number, relative: boolean, unit: string | null): Comparison | null {
  if (typeof a !== "number" || typeof b !== "number") return null;
  const gap = Math.abs(a - b);
  const decimals = Math.max(decimalsOf(a), decimalsOf(b));
  const wide = scaled(a, decimals) - scaled(b, decimals);
  const apart = wide < 0n ? -wide : wide;
  if (!relative) {
    const rounded = roundHalfAway(gap, decimals);
    const limit = Math.max(decimals, decimalsOf(within));
    return { holds: apart * 10n ** BigInt(limit - decimals) <= scaled(within, limit), difference: withUnit(signedText(rounded), unit) };
  }
  if (b === 0) return { holds: a === 0, difference: null };
  const percent = (100 * gap) / Math.abs(b);
  const tolerance = decimalsOf(within);
  const base = scaled(b, decimals);
  const holds = 100n * apart * 10n ** BigInt(tolerance) <= scaled(within, tolerance) * (base < 0n ? -base : base);
  return { holds, difference: `${signedText(roundHalfAway(percent, tolerance + 1))} %` };
}

export function withinText(within: number, relative: boolean, unit: string | null): string {
  return relative ? `within ${signedText(within)} %` : `within ${withUnit(signedText(within), unit)}`;
}
