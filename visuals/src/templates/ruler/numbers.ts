import { numberText } from "../../core/words.js";
import { isWide } from "../table/estimate.js";
import { decimalText, decimalValue, durationDecimal, times, toDecimal, type Decimal } from "../timeline/numbers.js";
import type { Subunit } from "./types.js";

export { decimalValue, toDecimal, type Decimal };

export const MINUS = "−";
export const APPROX = "≈ ";

export function minus(text: string): string {
  return text.startsWith("-") ? `${MINUS}${text.slice(1)}` : text;
}

export function grouped(plain: string): string {
  const negative = plain.startsWith("-");
  const [whole = "", fraction] = (negative ? plain.slice(1) : plain).split(".");
  const spaced = whole.length >= 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : whole;
  return `${negative ? MINUS : ""}${spaced}${fraction !== undefined ? `.${fraction}` : ""}`;
}

export function authorText(value: number): string {
  return minus(numberText(value));
}

export function exactText(value: Decimal): string {
  return grouped(decimalText(value));
}

export function exactLength(a: number, b: number): Decimal {
  return durationDecimal(Math.min(a, b), Math.max(a, b));
}

export function roundedDecimal(value: number): Decimal {
  const a = Math.abs(value);
  if (a === 0 || !Number.isFinite(a)) return { int: 0n, scale: 0 };
  const sign = value < 0 ? -1n : 1n;
  if (a >= 1000) return { int: sign * BigInt(Math.floor(a + 0.5 + 1e-9)), scale: 0 };
  const decimals = 2 - Math.floor(Math.log10(a));
  return { int: sign * BigInt(Math.floor(a * 10 ** decimals + 0.5 + 1e-9)), scale: decimals };
}

export function roundedNumber(value: number): number {
  return decimalValue(roundedDecimal(value));
}

export function convertedText(value: number): string {
  const rounded = roundedDecimal(value);
  const approximate = Math.abs(decimalValue(rounded) - value) > 1e-9 * Math.max(1, Math.abs(value));
  return `${approximate ? APPROX : ""}${exactText(rounded)}`;
}

export function measureText(unit: string, subunit: Subunit | undefined, value: number, exact: Decimal | null): string {
  if (subunit && value > 0 && value < 1) return `${convertedText(value * subunit.per)} ${subunit.unit}`;
  return `${exact ? exactText(exact) : convertedText(value)} ${unit}`;
}

function decade(m: number, k: number): Decimal {
  return k >= 0 ? { int: BigInt(m) * 10n ** BigInt(k), scale: 0 } : { int: BigInt(m), scale: -k };
}

export function autoStep(range: number): Decimal {
  const k0 = Math.floor(Math.log10(Math.max(1e-300, range / 8))) - 1;
  for (let k = k0; k < k0 + 8; k++) {
    for (const m of [1, 2, 5]) {
      const step = decade(m, k);
      if (decimalValue(step) * 8 >= range * (1 - 1e-12)) return step;
    }
  }
  return decade(1, k0 + 8);
}

export interface TickSet {
  step: Decimal;
  indices: number[];
  values: Decimal[];
  texts: string[];
}

const MAX_TICKS = 400;

export function tickSet(lo: number, hi: number, step: Decimal): TickSet {
  const t = decimalValue(step);
  const first = Math.ceil(lo / t - 1e-9);
  const last = Math.min(Math.floor(hi / t + 1e-9), first + MAX_TICKS);
  const indices: number[] = [];
  const values: Decimal[] = [];
  for (let i = first; i <= last; i++) {
    indices.push(i);
    values.push(times(step, BigInt(i)));
  }
  const shortest = values.map((value) => {
    const text = decimalText(value);
    const point = text.indexOf(".");
    return point < 0 ? 0 : text.length - point - 1;
  });
  const fixed = Math.max(0, ...shortest);
  return { step, indices, values, texts: values.map((value) => grouped(decimalText(value, fixed))) };
}

export function referenceTicks(from: number, to: number, tick: number | undefined): TickSet {
  return tickSet(from, to, tick !== undefined ? toDecimal(tick) : autoStep(to - from));
}

export function tickCount(from: number, to: number, tick: number): number {
  return Math.floor(to / tick + 1e-9) - Math.ceil(from / tick - 1e-9) + 1;
}

export const RULER_UNITS = 60;
export const LABEL_GAP = 0.6;

const UPPER_OR_DIGIT = /^[\p{Lu}\p{Nd}]$/u;

export function textUnits(text: string): number {
  let sum = 0;
  for (const ch of text) sum += isWide(ch.codePointAt(0) ?? 0) ? 1.1 : UPPER_OR_DIGIT.test(ch) ? 0.7 : 0.55;
  return sum;
}

export function monoUnits(text: string): number {
  let sum = 0;
  for (const ch of text) sum += isWide(ch.codePointAt(0) ?? 0) ? 1.1 : 0.6;
  return sum;
}

function thinning(): Generator<number> {
  function* run(): Generator<number> {
    yield 1;
    for (let scale = 1; scale < 1e12; scale *= 10) for (const m of [2, 5, 10]) yield m * scale;
  }
  return run();
}

export function labelCentre(centre: number, width: number): number {
  return Math.min(Math.max(centre, width / 2), RULER_UNITS - width / 2);
}

export function thin(units: readonly number[], texts: readonly string[], indices: readonly number[]): boolean[] {
  const widths = texts.map(monoUnits);
  for (const j of thinning()) {
    const carried = indices.map((index, i) => (((index % j) + j) % j === 0 ? i : -1)).filter((i) => i >= 0);
    let fine = true;
    for (let n = 1; n < carried.length && fine; n++) {
      const a = carried[n - 1] as number;
      const b = carried[n] as number;
      const right = labelCentre(units[a] as number, widths[a] as number) + (widths[a] as number) / 2;
      const left = labelCentre(units[b] as number, widths[b] as number) - (widths[b] as number) / 2;
      if (left - right < LABEL_GAP - 1e-9) fine = false;
    }
    if (fine) {
      const keep = new Set(carried);
      return texts.map((_, i) => keep.has(i));
    }
  }
  return texts.map(() => false);
}
