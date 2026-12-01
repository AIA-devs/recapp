import type { Measure, Rect } from "../../core/template.js";
import { badgeWidthFor } from "../../render/facts.js";
import type { ObjectState } from "../../core/state.js";
import { textsAt } from "./facts.js";
import type { Fading, Sample } from "./frame.js";
import { BOX, clamp, placeText, RT, startText, trackCentre, xOfRef, type RulerLayout, type Side } from "./layout.js";
import { toRef, type RulerModel } from "./model.js";
import { keyGap, keyOwn, keyProjected, keyReadout } from "./facts.js";

export type Mix = Pick<Sample, "from" | "to" | "e" | "windows" | "pins">;

export interface Placing {
  model: RulerModel;
  layout: RulerLayout;
  measure: Measure;
}

export function xOf(p: Placing, s: Mix, scale: string, value: number): number {
  if (scale === p.model.reference.id) return xOfRef(p.layout, value);
  const a = xOfRef(p.layout, toRef(p.model.mapping(s.from), value));
  if (s.from === s.to) return a;
  return a + s.e * (xOfRef(p.layout, toRef(p.model.mapping(s.to), value)) - a);
}

export interface BandBox {
  x1: number;
  x2: number;
  left: boolean;
  right: boolean;
}

export function bandBox(p: Placing, s: Mix, id: string): BandBox | null {
  const def = p.model.windowDef(id);
  const pos = s.windows.get(id);
  if (!def || !pos) return null;
  const a = xOf(p, s, def.scale, pos.from);
  const b = xOf(p, s, def.scale, pos.to);
  return { x1: clamp(p.layout, a), x2: clamp(p.layout, b), left: a < p.layout.x0 - 0.5, right: b > p.layout.right + 0.5 };
}

export interface PinBox {
  x: number;
  beyond: "left" | "right" | null;
}

export function pinBox(p: Placing, s: Mix, id: string): PinBox | null {
  const def = p.model.pinDef(id);
  const at = s.pins.get(id);
  if (!def || at === undefined) return null;
  const x = xOf(p, s, def.scale, at);
  return { x: clamp(p.layout, x), beyond: x < p.layout.x0 - 0.5 ? "left" : x > p.layout.right + 0.5 ? "right" : null };
}

export function dominant(entries: readonly Fading[]): string {
  let best: Fading | undefined;
  for (const entry of entries) if (!best || entry.opacity > best.opacity) best = entry;
  return best?.text ?? "";
}

export function textsOf(sample: Sample, key: string): Fading[] {
  return sample.texts.get(key) ?? [];
}

export function ownWidth(p: Placing, object: Pick<ObjectState, "label" | "badge" | "mark">, marked: boolean, measureText: string): number {
  const label = object.label === null ? 0 : p.measure.width(object.label, RT.label);
  const badge = object.badge === null ? 0 : BOX.badgeGap + badgeWidthFor(object.badge, p.measure);
  return (marked ? BOX.glyph + BOX.glyphGap : 0) + label + p.layout.sep + p.measure.width(measureText, RT.measure) + badge;
}

export function pinLabelWidth(p: Placing, object: Pick<ObjectState, "label" | "badge">): number {
  return (object.label === null ? 0 : p.measure.width(object.label, RT.label)) + (object.badge === null ? 0 : BOX.badgeGap + badgeWidthFor(object.badge, p.measure));
}

export function sideOf(p: Placing, scale: string): Side {
  return scale === p.model.reference.id ? "top" : "bottom";
}

export function other(side: Side): Side {
  return side === "top" ? "bottom" : "top";
}

export function lineRect(p: Placing, key: string, left: number, width: number): Rect {
  const box = p.layout.texts.get(key);
  return { x: left, y: (box?.y ?? 0) - BOX.line / 2, width, height: BOX.line };
}

export function ownLeft(p: Placing, band: BandBox, width: number): number {
  return placeText(p.layout, (band.x1 + band.x2) / 2, width);
}

export function bandRect(p: Placing, band: BandBox, side: Side, id: string): Rect {
  const height = BOX.track - 3;
  return { x: band.x1, y: trackCentre(p.layout, side, id) - height / 2, width: Math.max(0, band.x2 - band.x1), height };
}

export function headRect(p: Placing, x: number, id: string): Rect {
  const def = p.model.pinDef(id);
  const box = def && sideOf(p, def.scale) === "top" ? p.layout.top : p.layout.bottom;
  return { x, y: box.headTop + (p.layout.heads.get(id) ?? 0) * BOX.head + 1, width: BOX.headWidth, height: BOX.head - 2 };
}

export function stemSpan(p: Placing, side: Side): { y1: number; y2: number } {
  const box = side === "top" ? p.layout.top : p.layout.bottom;
  return side === "top" ? { y1: box.rowTop, y2: box.axisY } : { y1: box.axisY, y2: box.rowTop + box.rowHeight };
}

export interface Rects {
  all: Rect[];
}

export function objectRects(p: Placing, step: number, sample: Mix, labels: ReadonlyMap<string, ObjectState>, id: string): Rect[] {
  const model = p.model;
  const out: Rect[] = [];
  const texts = textsAt(model, step);
  const state = labels.get(id);
  switch (model.typeOf(id)) {
    case "window": {
      const def = model.windowDef(id);
      const band = bandBox(p, sample, id);
      if (!def || !band || !state) return out;
      const own = sideOf(p, def.scale);
      out.push(bandRect(p, band, own, id), bandRect(p, band, other(own), id));
      const width = ownWidth(p, state, model.marked(id), texts.get(keyOwn(id)) ?? "");
      out.push(lineRect(p, keyOwn(id), ownLeft(p, band, width), width));
      const projected = p.measure.width(texts.get(keyProjected(id)) ?? "", RT.measure);
      out.push(lineRect(p, keyProjected(id), ownLeft(p, band, projected), projected));
      return out;
    }
    case "pin": {
      const def = model.pinDef(id);
      const at = pinBox(p, sample, id);
      if (!def || !at || !state) return out;
      const side = sideOf(p, def.scale);
      const span = stemSpan(p, side);
      out.push(headRect(p, at.x, id), { x: at.x - 1, y: span.y1, width: 2, height: span.y2 - span.y1 });
      const width = pinLabelWidth(p, state);
      out.push(lineRect(p, `p:${id}`, startText(p.layout, at.x, width), width));
      if (def.readout) {
        const readout = p.measure.width(texts.get(keyReadout(id)) ?? "", RT.measure);
        out.push(lineRect(p, keyReadout(id), startText(p.layout, at.x, readout), readout));
      }
      return out;
    }
    case "gap": {
      const rect = gapTextRect(p, step, sample, id, state);
      const box = p.layout.gaps.get(id);
      const def = model.gapDef(id);
      const a = def ? pinBox(p, sample, def.from) : null;
      const b = def ? pinBox(p, sample, def.to) : null;
      if (!rect || !box || !a || !b) return out;
      out.push({ x: Math.min(a.x, b.x), y: box.lineY - BOX.tick, width: Math.abs(a.x - b.x), height: 2 * BOX.tick }, rect);
      return out;
    }
    default:
      return out;
  }
}

export function gapTextRect(p: Placing, step: number, sample: Mix, id: string, state: Pick<ObjectState, "label"> | undefined): Rect | null {
  const def = p.model.gapDef(id);
  const a = def ? pinBox(p, sample, def.from) : null;
  const b = def ? pinBox(p, sample, def.to) : null;
  const box = p.layout.gaps.get(id);
  if (!a || !b || !box || !state) return null;
  const marked = p.model.marked(id);
  const label = state.label === null ? 0 : p.measure.width(state.label, RT.label) + p.layout.sep;
  const width = (marked ? BOX.glyph + BOX.glyphGap : 0) + label + p.measure.width(textsAt(p.model, step).get(keyGap(id)) ?? "", RT.measure);
  const left = Math.max(p.layout.x0, Math.min(p.layout.right - width, (a.x + b.x) / 2 - width / 2));
  return { x: left, y: box.textY - BOX.line / 2, width, height: BOX.line };
}
