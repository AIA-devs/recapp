import { decimalText } from "../timeline/numbers.js";
import { toDer, toRef, type Mapping, type RulerLasting, type RulerModel } from "./model.js";
import { autoStep, convertedText, decimalValue, exactLength, measureText, referenceTicks, RULER_UNITS, roundedNumber, tickSet, thin } from "./numbers.js";

export function refOf(model: RulerModel, m: Mapping, scale: string, value: number): number {
  return scale === model.reference.id ? value : toRef(m, value);
}

export function onScale(model: RulerModel, m: Mapping, scale: string, ref: number): number {
  return scale === model.reference.id ? ref : toDer(m, ref);
}

export function convert(model: RulerModel, m: Mapping, from: string, to: string, value: number): number {
  return from === to ? value : onScale(model, m, to, refOf(model, m, from, value));
}

export interface WindowFacts {
  scale: string;
  from: number;
  to: number;
  length: number;
  ownText: string;
  other: { scale: string; from: number; to: number; length: number };
  projectedText: string;
}

export function windowFacts(model: RulerModel, id: string, lasting: RulerLasting): WindowFacts | undefined {
  const def = model.windowDef(id);
  const pos = lasting.windows.get(id);
  const own = def ? model.scaleDef(def.scale) : undefined;
  if (!def || !pos || !own) return undefined;
  const m = model.mapping(lasting.rate);
  const otherId = model.otherScale(def.scale);
  const other = model.scaleDef(otherId);
  if (!other) return undefined;
  const exact = exactLength(pos.from, pos.to);
  const length = decimalValue(exact);
  const from = convert(model, m, def.scale, otherId, pos.from);
  const to = convert(model, m, def.scale, otherId, pos.to);
  return {
    scale: def.scale,
    from: pos.from,
    to: pos.to,
    length,
    ownText: measureText(own.unit, own.subunit, length, exact),
    other: { scale: otherId, from, to, length: to - from },
    projectedText: measureText(other.unit, other.subunit, to - from, null),
  };
}

export interface PinFacts {
  scale: string;
  at: number;
  other: { scale: string; at: number };
  readoutText: string;
}

export function pinFacts(model: RulerModel, id: string, lasting: RulerLasting): PinFacts | undefined {
  const def = model.pinDef(id);
  const at = lasting.pins.get(id);
  if (!def || at === undefined) return undefined;
  const otherId = model.otherScale(def.scale);
  const other = model.scaleDef(otherId);
  if (!other) return undefined;
  const projected = convert(model, model.mapping(lasting.rate), def.scale, otherId, at);
  return { scale: def.scale, at, other: { scale: otherId, at: projected }, readoutText: `${convertedText(projected)} ${other.unit}` };
}

export interface GapFacts {
  from: string;
  to: string;
  lengths: Record<string, number>;
  measures: [string, string];
  text: string;
}

export function gapFacts(model: RulerModel, id: string, lasting: RulerLasting): GapFacts | undefined {
  const def = model.gapDef(id);
  const a = def ? model.pinDef(def.from) : undefined;
  const b = def ? model.pinDef(def.to) : undefined;
  const x = a ? lasting.pins.get(a.id) : undefined;
  const y = b ? lasting.pins.get(b.id) : undefined;
  if (!def || !a || !b || x === undefined || y === undefined) return undefined;
  const m = model.mapping(lasting.rate);
  const order = [a.scale, model.otherScale(a.scale)];
  const lengths: Record<string, number> = {};
  const measures = order.map((scaleId) => {
    const scale = model.scaleDef(scaleId);
    if (!scale) return "";
    if (a.scale === b.scale && a.scale === scaleId) {
      const exact = exactLength(x, y);
      lengths[scaleId] = decimalValue(exact);
      return measureText(scale.unit, scale.subunit, lengths[scaleId] as number, exact);
    }
    const length = Math.abs(convert(model, m, b.scale, scaleId, y) - convert(model, m, a.scale, scaleId, x));
    lengths[scaleId] = roundedNumber(length);
    return measureText(scale.unit, scale.subunit, length, null);
  }) as [string, string];
  const joined = `${measures[0]} · ${measures[1]}`;
  return { from: a.id, to: b.id, lengths, measures, text: joined };
}

export const keyOwn = (id: string): string => `w:${id}:own`;
export const keyProjected = (id: string): string => `w:${id}:proj`;
export const keyReadout = (id: string): string => `p:${id}:read`;
export const keyGap = (id: string): string => `g:${id}`;

const TEXTS = new WeakMap<RulerModel, Map<number, ReadonlyMap<string, string>>>();

export function computeTexts(model: RulerModel, lasting: RulerLasting): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const id of model.windows) {
    const facts = windowFacts(model, id, lasting);
    if (!facts) continue;
    out.set(keyOwn(id), facts.ownText);
    out.set(keyProjected(id), facts.projectedText);
  }
  for (const id of model.pins) {
    if (!model.pinDef(id)?.readout) continue;
    const facts = pinFacts(model, id, lasting);
    if (facts) out.set(keyReadout(id), facts.readoutText);
  }
  for (const id of model.gaps) {
    const facts = gapFacts(model, id, lasting);
    if (facts) out.set(keyGap(id), facts.text);
  }
  return out;
}

export function textsAt(model: RulerModel, step: number): ReadonlyMap<string, string> {
  let cache = TEXTS.get(model);
  if (!cache) {
    cache = new Map();
    TEXTS.set(model, cache);
  }
  const known = cache.get(step);
  if (known) return known;
  const out = computeTexts(model, model.lasting(step));
  cache.set(step, out);
  return out;
}

export interface AxisTicks {
  values: number[];
  keys: string[];
  texts: string[];
  units: number[];
  labelled: boolean[];
}

const AXES = new WeakMap<RulerModel, Map<string, AxisTicks>>();

export function axisTicks(model: RulerModel, rate: string | null): AxisTicks {
  let cache = AXES.get(model);
  if (!cache) {
    cache = new Map();
    AXES.set(model, cache);
  }
  const name = rate ?? "";
  const known = cache.get(name);
  if (known) return known;
  const { from, to, tick } = model.reference;
  const set = rate === null ? referenceTicks(from, to, tick) : (() => {
    const m = model.mapping(rate);
    const lo = toDer(m, from);
    const hi = toDer(m, to);
    return tickSet(lo, hi, autoStep(hi - lo));
  })();
  const values = set.values.map(decimalValue);
  const m = rate === null ? null : model.mapping(rate);
  const units = values.map((value) => (((m ? toRef(m, value) : value) - from) / (to - from)) * RULER_UNITS);
  const out: AxisTicks = { values, keys: set.values.map((value) => decimalText(value)), texts: set.texts, units, labelled: thin(units, set.texts, set.indices) };
  cache.set(name, out);
  return out;
}
