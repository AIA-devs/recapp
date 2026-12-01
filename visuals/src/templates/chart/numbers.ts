import { numberText } from "../../core/words.js";
import type { Better } from "./schema.js";

export const MINUS = "−";

export function decimalsOf(value: number): number {
  const text = numberText(Math.abs(value));
  const point = text.indexOf(".");
  return point < 0 ? 0 : text.length - point - 1;
}

function roundTo(value: number, decimals: number): number {
  const magnitude = Number(Math.abs(value).toFixed(Math.min(100, decimals)));
  return value < 0 ? -magnitude : magnitude;
}

export function signedText(value: number): string {
  return value < 0 ? `${MINUS}${numberText(-value)}` : numberText(value);
}

export function withUnit(text: string, unit: string | null | undefined): string {
  return unit ? `${text} ${unit}` : text;
}

export function plainText(value: number): string {
  return signedText(value);
}

export function sumOf(addends: readonly number[]): number {
  let sum = 0;
  let decimals = 0;
  for (const value of addends) {
    sum += value;
    decimals = Math.max(decimals, decimalsOf(value));
  }
  const rounded = roundTo(sum, decimals);
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function sumText(addends: readonly number[]): string {
  return signedText(sumOf(addends));
}

export interface Change {
  text: string;
  sign: -1 | 0 | 1;
}

function percent(before: number, after: number): number {
  const p = (100 * (after - before)) / Math.abs(before);
  const magnitude = Math.round(Math.abs(p) * (1 + 1e-12) + 1e-9);
  return p < 0 ? -magnitude : magnitude;
}

export function changeOf(before: number, after: number, unit: string | null | undefined): Change {
  if (before !== 0) {
    const p = percent(before, after);
    if (p === 0) return { text: "0 %", sign: 0 };
    return { text: `${p > 0 ? "+" : MINUS}${String(Math.abs(p))} %`, sign: p > 0 ? 1 : -1 };
  }
  const difference = sumOf([after, -before]);
  if (difference === 0) return { text: withUnit("0", unit), sign: 0 };
  return { text: withUnit(`${difference > 0 ? "+" : MINUS}${numberText(Math.abs(difference))}`, unit), sign: difference > 0 ? 1 : -1 };
}

export type Verdict = "improvement" | "regression" | "neutral";

export function verdictOf(change: Change, better: Better | null | undefined): Verdict {
  if (!better || change.sign === 0) return "neutral";
  const good = better === "lower" ? change.sign < 0 : change.sign > 0;
  return good ? "improvement" : "regression";
}

export interface Tick {
  index: number;
  value: number;
  text: string;
}

export interface Axis {
  lo: number;
  hi: number;
  m: 1 | 2 | 5;
  k: number;
  step: number;
  ticks: Tick[];
}

function scaled(m: number, k: number): number {
  return k >= 0 ? m * 10 ** k : m / 10 ** -k;
}

export function tickStep(span: number): { m: 1 | 2 | 5; k: number } {
  const target = span / 8;
  const k0 = Math.floor(Math.log10(target));
  for (let k = k0 - 1; k <= k0 + 2; k++) {
    for (const m of [1, 2, 5] as const) {
      if (scaled(m, k) >= target * (1 - 1e-12)) return { m, k };
    }
  }
  return { m: 1, k: k0 + 2 };
}

export function tickText(index: number, m: number, k: number): string {
  const decimals = Math.max(0, -k);
  const whole = Math.abs(index) * m;
  const value = k >= 0 ? whole * 10 ** k : whole / 10 ** -k;
  const text = value.toFixed(Math.min(100, decimals));
  return index < 0 ? `${MINUS}${text}` : text;
}

export function axisOf(numbers: Iterable<number>): Axis | null {
  let lo = 0;
  let hi = 0;
  for (const value of numbers) {
    if (!Number.isFinite(value)) continue;
    lo = Math.min(lo, value);
    hi = Math.max(hi, value);
  }
  if (!(hi - lo > 0)) return null;
  const { m, k } = tickStep(hi - lo);
  const step = scaled(m, k);
  const i0 = Math.floor(lo / step + 1e-9);
  const i1 = Math.ceil(hi / step - 1e-9);
  const ticks: Tick[] = [];
  for (let i = i0; i <= i1; i++) ticks.push({ index: i, value: k >= 0 ? i * m * 10 ** k : (i * m) / 10 ** -k, text: tickText(i, m, k) });
  const first = ticks[0] as Tick;
  const last = ticks[ticks.length - 1] as Tick;
  return { lo: first.value, hi: last.value, m, k, step, ticks };
}
