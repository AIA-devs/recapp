import { ceilDivide, compareDecimal, decimalValue, tickTexts, times, toDecimal, type Decimal } from "./numbers.js";
import type { Unit } from "./types.js";

export interface Axis {
  unit: Unit;
  max: number;
  step: number;
  end: number;
  ticks: number[];
  labels: string[];
}

const TICKS = 8n;

const FIXED: Readonly<Record<"min" | "h", { steps: readonly number[]; base: number }>> = {
  min: { steps: [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720], base: 1440 },
  h: { steps: [0.25, 0.5, 1, 2, 3, 6, 12], base: 24 },
};

function decade(m: number, k: number): Decimal {
  return k >= 0 ? { int: BigInt(m) * 10n ** BigInt(k), scale: 0 } : { int: BigInt(m), scale: -k };
}

function enough(step: Decimal, max: Decimal): boolean {
  return compareDecimal(times(step, TICKS), max) >= 0;
}

function decadeStep(max: Decimal, factor: bigint, from: number): Decimal {
  for (let k = from; k < from + 400; k++) {
    for (const m of [1, 2, 5]) {
      const step = decade(m, k);
      const candidate = factor === 1n ? step : times(step, factor);
      if (enough(candidate, max)) return candidate;
    }
  }
  return decade(1, from + 400);
}

export function tickStep(max: Decimal, unit: Unit): Decimal {
  if (unit === "min" || unit === "h") {
    const fixed = FIXED[unit];
    for (const value of fixed.steps) {
      const step = toDecimal(value);
      if (enough(step, max)) return step;
    }
    return decadeStep(max, BigInt(fixed.base), 0);
  }
  const estimate = Math.floor(Math.log10(Math.max(Number.MIN_VALUE, decimalValue(max) / 8))) - 1;
  return decadeStep(max, 1n, Number.isFinite(estimate) ? estimate : -30);
}

export function computeAxis(maxValue: number, unit: Unit, clockMinutes: number | null): Axis {
  const max = toDecimal(maxValue);
  const step = tickStep(max, unit);
  const count = ceilDivide(max, step);
  const ticks: Decimal[] = [];
  for (let i = 0n; i <= count; i++) ticks.push(times(step, i));
  const end = times(step, count);
  return { unit, max: maxValue, step: decimalValue(step), end: decimalValue(end), ticks: ticks.map(decimalValue), labels: tickTexts(ticks, unit, clockMinutes) };
}
