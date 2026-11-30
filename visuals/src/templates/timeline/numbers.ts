import { numberText } from "../../core/words.js";
import type { Unit } from "./types.js";

export interface Decimal {
  int: bigint;
  scale: number;
}

const TEN = 10n;

function pow10(n: number): bigint {
  return TEN ** BigInt(Math.max(0, n));
}

export function toDecimal(value: number): Decimal {
  const text = numberText(value);
  const negative = text.startsWith("-");
  const body = negative ? text.slice(1) : text;
  const [whole = "0", fraction = ""] = body.split(".");
  const int = BigInt(`${whole}${fraction}`);
  return { int: negative ? -int : int, scale: fraction.length };
}

export function decimalsOf(value: number): number {
  return toDecimal(value).scale;
}

function align(a: Decimal, b: Decimal): [bigint, bigint, number] {
  const scale = Math.max(a.scale, b.scale);
  return [a.int * pow10(scale - a.scale), b.int * pow10(scale - b.scale), scale];
}

export function compareDecimal(a: Decimal, b: Decimal): number {
  const [x, y] = align(a, b);
  return x < y ? -1 : x > y ? 1 : 0;
}

export function subtract(a: Decimal, b: Decimal): Decimal {
  const [x, y, scale] = align(a, b);
  return { int: x - y, scale };
}

export function times(a: Decimal, factor: bigint): Decimal {
  return { int: a.int * factor, scale: a.scale };
}

export function ceilDivide(a: Decimal, b: Decimal): bigint {
  const [x, y] = align(a, b);
  if (y <= 0n) return 0n;
  const q = x / y;
  return q * y < x ? q + 1n : q;
}

function roundHalfUp(a: Decimal, decimals: number): Decimal {
  if (a.scale <= decimals) return a;
  const drop = pow10(a.scale - decimals);
  const negative = a.int < 0n;
  const magnitude = negative ? -a.int : a.int;
  let q = magnitude / drop;
  if ((magnitude % drop) * 2n >= drop) q += 1n;
  return { int: negative ? -q : q, scale: decimals };
}

export function decimalText(a: Decimal, fixed?: number): string {
  let int = a.int;
  let scale = a.scale;
  while (scale > 0 && int % TEN === 0n) {
    int /= TEN;
    scale--;
  }
  if (fixed !== undefined && fixed > scale) {
    int *= pow10(fixed - scale);
    scale = fixed;
  }
  const negative = int < 0n;
  const digits = (negative ? -int : int).toString().padStart(scale + 1, "0");
  const whole = digits.slice(0, digits.length - scale);
  const fraction = scale > 0 ? `.${digits.slice(digits.length - scale)}` : "";
  return `${negative ? "-" : ""}${whole}${fraction}`;
}

export function decimalValue(a: Decimal): number {
  return Number(decimalText(a));
}

export function shortText(value: number): string {
  return numberText(value);
}

export function durationDecimal(start: number, end: number): Decimal {
  const a = toDecimal(start);
  const b = toDecimal(end);
  return roundHalfUp(subtract(b, a), Math.min(3, Math.max(a.scale, b.scale)));
}

export function durationNumber(start: number, end: number): number {
  return decimalValue(durationDecimal(start, end));
}

export function durationText(start: number, end: number, unit: Unit): string {
  return `${decimalText(durationDecimal(start, end))} ${unit}`;
}

export function roundedText(value: number, decimals: number): string {
  const factor = 10 ** decimals;
  const scaled = Math.floor(value * factor + 0.5 + 1e-9);
  return decimalText({ int: BigInt(scaled), scale: decimals });
}

export function parseClock(clock: string | undefined): number | null {
  if (clock === undefined) return null;
  const match = /^(\d\d):(\d\d)$/.exec(clock);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

const DAY = 86400;

function secondsPerUnit(unit: Unit): number {
  return unit === "h" ? 3600 : 60;
}

function clockFromSeconds(total: number, seconds: boolean): string {
  const wrapped = ((total % DAY) + DAY) % DAY;
  const h = Math.floor(wrapped / 3600);
  const m = Math.floor((wrapped % 3600) / 60);
  const s = wrapped % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return seconds ? `${two(h)}:${two(m)}:${two(s)}` : `${two(h)}:${two(m)}`;
}

function exactSeconds(clockMinutes: number, value: Decimal, unit: Unit): number {
  const rounded = roundHalfUp(times(value, BigInt(secondsPerUnit(unit))), 0);
  return clockMinutes * 60 + Number(rounded.int / pow10(rounded.scale));
}

export function clockText(clockMinutes: number, value: number, unit: Unit): string {
  const total = exactSeconds(clockMinutes, toDecimal(value), unit);
  return clockFromSeconds(total, total % 60 !== 0);
}

export function movingClockText(clockMinutes: number, value: number, unit: Unit): string {
  const total = clockMinutes * 60 + Math.floor(value * secondsPerUnit(unit) + 0.5 + 1e-9);
  return clockFromSeconds(total, total % 60 !== 0);
}

export function tickTexts(ticks: readonly Decimal[], unit: Unit, clockMinutes: number | null): string[] {
  if (clockMinutes !== null) {
    const totals = ticks.map((tick) => exactSeconds(clockMinutes, tick, unit));
    const seconds = totals.some((total) => total % 60 !== 0);
    return totals.map((total) => clockFromSeconds(total, seconds));
  }
  const shortest = ticks.map((tick) => {
    const text = decimalText(tick);
    const point = text.indexOf(".");
    return point < 0 ? 0 : text.length - point - 1;
  });
  const fixed = Math.max(0, ...shortest);
  return ticks.map((tick, i) => {
    const text = decimalText(tick, fixed);
    return i === ticks.length - 1 ? `${text} ${unit}` : text;
  });
}

export function nowTabText(value: number, unit: Unit, clockMinutes: number | null, between: readonly [number, number] | null): string {
  if (between === null) return clockMinutes !== null ? clockText(clockMinutes, value, unit) : `${shortText(value)} ${unit}`;
  if (clockMinutes !== null) return movingClockText(clockMinutes, value, unit);
  return `${roundedText(value, Math.max(decimalsOf(between[0]), decimalsOf(between[1])))} ${unit}`;
}

export function timeText(value: number, unit: Unit, clockMinutes: number | null): string {
  return clockMinutes !== null ? clockText(clockMinutes, value, unit) : `${shortText(value)} ${unit}`;
}
