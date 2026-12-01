import type { FontSpec, Measure, Rect } from "../../core/template.js";
import { badgeWidthFor } from "../../render/facts.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { prefetch } from "../../render/measure.js";
import { assignLines, lineCount, type Extent } from "../timeline/lines.js";
import { keyGap, keyOwn, keyProjected, keyReadout, refOf, textsAt } from "./facts.js";
import type { RulerLasting, RulerModel } from "./model.js";
import { monoUnits, textUnits } from "./numbers.js";

export const U = 13;

export const RT = {
  scale: TEXT.label,
  unit: TEXT.sublabel,
  label: { size: 13, weight: 500, family: "sans", line: 17 },
  measure: { size: 12, weight: 400, family: "mono", line: 15 },
  tick: { size: 12, weight: 400, family: "mono", line: 15 },
  pill: { size: 13, weight: 500, family: "sans", line: 17 },
} as const satisfies Record<string, TextStyle>;

export const BOX = {
  pad: 1.2 * U,
  line: 1.3 * U,
  track: 0.8 * U,
  head: 1.1 * U,
  headWidth: 1.5 * U,
  headGap: 0.3 * U,
  axis: 0.8 * U,
  tickRow: 1.3 * U,
  gapRow: 2.1 * U,
  middleMin: 3.8 * U,
  gapPad: 1.2 * U,
  length: 60 * U,
  columnPad: 2.4 * U,
  gap: 1.2 * U,
  chevron: 2.4 * U,
  glyph: 13.5,
  glyphGap: 4,
  badgeGap: 6,
  markX: 0.5 * U,
  labelX: 1.4 * U,
  cell: 1.5 * U,
  pillH: 1.9 * U,
  pillPad: 2.4 * U,
  pillX: 0.4 * U,
  textGap: 1.2 * U,
  sep: 0.6 * U,
  tick: 4,
} as const;

export const SPEC_MEASURE: Measure = {
  width: (text, font) => (font.family === "mono" ? monoUnits(text) : textUnits(text, font.weight >= 600)) * U,
};

export type Side = "top" | "bottom";

export interface TextBox {
  key: string;
  side: Side;
  line: number;
  y: number;
  width: number;
  extent: Extent;
}

export interface SideBox {
  side: Side;
  scale: string;
  textTop: number;
  lines: number;
  rowTop: number;
  rowHeight: number;
  tracks: number;
  headTop: number;
  headLines: number;
  axisY: number;
  tickY: number;
}

export interface GapBox {
  top: number;
  textY: number;
  lineY: number;
}

export interface Horizontal {
  x0: number;
  length: number;
  from: number;
  to: number;
}

export interface RulerLayout extends Horizontal {
  bounds: Rect;
  right: number;
  pad: number;
  column: number;
  labelX: number;
  markX: number;
  sep: number;
  top: SideBox;
  bottom: SideBox;
  middle: { top: number; height: number };
  texts: Map<string, TextBox>;
  gaps: Map<string, GapBox>;
  pill: Rect;
  cells: Map<string, Rect>;
  heads: Map<string, number>;
  tracks: Map<string, { top: number; bottom: number }>;
}

export function xOfRef(h: Horizontal, r: number): number {
  return h.x0 + ((r - h.from) / (h.to - h.from)) * h.length;
}

export function clamp(h: Horizontal, x: number): number {
  return Math.min(h.x0 + h.length, Math.max(h.x0, x));
}

export function placeText(h: Horizontal, centre: number, width: number): number {
  return Math.max(h.x0, Math.min(h.x0 + h.length - width, centre - width / 2));
}

export function startText(h: Horizontal, x: number, width: number): number {
  return Math.max(h.x0, Math.min(x, h.x0 + h.length - width));
}

interface Snapshot {
  rate: string;
  lasting: RulerLasting;
}

function snapshots(model: RulerModel): Snapshot[] {
  const out: Snapshot[] = [];
  for (let s = -1; s < model.scene.steps.length; s++) {
    const cur = model.lasting(s);
    out.push({ rate: cur.rate, lasting: cur });
    if (s < 0) continue;
    const prev = model.lasting(s - 1);
    out.push({ rate: prev.rate, lasting: cur }, { rate: cur.rate, lasting: prev });
  }
  return out;
}

export function scaleX(model: RulerModel, h: Horizontal, rate: string, scale: string, value: number): number {
  return xOfRef(h, refOf(model, model.mapping(rate), scale, value));
}

function widest(texts: readonly string[], font: FontSpec, measure: Measure): number {
  return Math.max(0, ...texts.map((text) => measure.width(text, font)));
}

function badgeRoom(model: RulerModel, id: string, measure: Measure): number {
  const badges = model.variants(id, "badge");
  return badges.length > 0 ? BOX.badgeGap + Math.max(...badges.map((badge) => badgeWidthFor(badge, measure))) : 0;
}

function* allTexts(model: RulerModel): Generator<readonly [string, FontSpec]> {
  for (const id of model.index.ids()) for (const text of model.variants(id, "label")) yield [text, model.typeOf(id) === "scale" ? RT.scale : model.typeOf(id) === "rate" ? RT.pill : RT.label];
  for (let s = -1; s < model.scene.steps.length; s++) for (const text of textsAt(model, s).values()) yield [text, RT.measure];
}

function column(model: RulerModel, measure: Measure): number {
  let most = 0;
  for (const id of model.scales) {
    most = Math.max(most, widest(model.variants(id, "label"), RT.scale, measure) + badgeRoom(model, id, measure), measure.width(model.scaleDef(id)?.unit ?? "", RT.unit));
  }
  for (const id of model.rates) most = Math.max(most, widest(model.variants(id, "label"), RT.pill, measure) + BOX.pillPad + badgeRoom(model, id, measure));
  return BOX.columnPad + most;
}

function measureWidth(model: RulerModel, key: string, measure: Measure): number {
  let most = 0;
  for (let s = -1; s < model.scene.steps.length; s++) {
    const text = textsAt(model, s).get(key);
    if (text !== undefined) most = Math.max(most, measure.width(text, RT.measure));
  }
  return most;
}

interface Item {
  key: string;
  side: Side;
  width: number;
  places(h: Horizontal, model: RulerModel, snapshot: Snapshot): Extent | null;
}

function items(model: RulerModel, measure: Measure, sep: number): Item[] {
  const out: Item[] = [];
  const reference = model.reference.id;
  const sideOf = (scale: string): Side => (scale === reference ? "top" : "bottom");
  const flip = (side: Side): Side => (side === "top" ? "bottom" : "top");
  const labelRoom = (id: string) => (model.marked(id) ? BOX.glyph + BOX.glyphGap : 0) + widest(model.variants(id, "label"), RT.label, measure) + badgeRoom(model, id, measure);
  for (const id of model.windows) {
    const def = model.windowDef(id);
    if (!def || !model.isScale(def.scale)) continue;
    const band = (h: Horizontal, snapshot: Snapshot) => {
      const pos = snapshot.lasting.windows.get(id);
      if (!pos) return null;
      const a = clamp(h, scaleX(model, h, snapshot.rate, def.scale, pos.from));
      const b = clamp(h, scaleX(model, h, snapshot.rate, def.scale, pos.to));
      return (a + b) / 2;
    };
    const centred = (width: number) => (h: Horizontal, _m: RulerModel, snapshot: Snapshot): Extent | null => {
      const centre = band(h, snapshot);
      if (centre === null) return null;
      const left = placeText(h, centre, width);
      return { left, right: left + width };
    };
    const own = labelRoom(id) + sep + measureWidth(model, keyOwn(id), measure);
    const projected = measureWidth(model, keyProjected(id), measure);
    out.push({ key: keyOwn(id), side: sideOf(def.scale), width: own, places: centred(own) });
    out.push({ key: keyProjected(id), side: flip(sideOf(def.scale)), width: projected, places: centred(projected) });
  }
  for (const id of model.pins) {
    const def = model.pinDef(id);
    if (!def || !model.isScale(def.scale)) continue;
    const started = (width: number) => (h: Horizontal, _m: RulerModel, snapshot: Snapshot): Extent | null => {
      const at = snapshot.lasting.pins.get(id);
      if (at === undefined) return null;
      const left = startText(h, clamp(h, scaleX(model, h, snapshot.rate, def.scale, at)), width);
      return { left, right: left + width };
    };
    const label = widest(model.variants(id, "label"), RT.label, measure) + badgeRoom(model, id, measure);
    out.push({ key: `p:${id}`, side: sideOf(def.scale), width: label, places: started(label) });
    if (def.readout) {
      const readout = measureWidth(model, keyReadout(id), measure);
      out.push({ key: keyReadout(id), side: flip(sideOf(def.scale)), width: readout, places: started(readout) });
    }
  }
  return out;
}

function headItems(model: RulerModel): Item[] {
  const out: Item[] = [];
  for (const id of model.pins) {
    const def = model.pinDef(id);
    if (!def || !model.isScale(def.scale)) continue;
    out.push({
      key: id,
      side: def.scale === model.reference.id ? "top" : "bottom",
      width: BOX.headWidth,
      places: (h, _m, snapshot) => {
        const at = snapshot.lasting.pins.get(id);
        if (at === undefined) return null;
        const left = clamp(h, scaleX(model, h, snapshot.rate, def.scale, at));
        return { left, right: left + BOX.headWidth };
      },
    });
  }
  return out;
}

function extentsOf(own: readonly Item[], snaps: readonly Snapshot[], h: Horizontal, model: RulerModel): Extent[] {
  return own.map((item) => {
    let left = Infinity;
    let end = -Infinity;
    for (const snapshot of snaps) {
      const place = item.places(h, model, snapshot);
      if (!place) continue;
      left = Math.min(left, place.left);
      end = Math.max(end, place.right);
    }
    return left === Infinity ? { left: h.x0, right: h.x0 + item.width } : { left, right: end };
  });
}

export function computeRulerLayout(model: RulerModel, measure: Measure, sep: number = BOX.sep): RulerLayout {
  prefetch(measure, allTexts(model));
  const columnWidth = column(model, measure);
  const x0 = BOX.pad + columnWidth + BOX.gap;
  const h: Horizontal = { x0, length: BOX.length, from: model.reference.from, to: model.reference.to };
  const right = x0 + BOX.length;
  const snaps = snapshots(model);
  const all = items(model, measure, sep);
  const perSide: Record<Side, { items: Item[]; extents: Extent[]; lines: number[] }> = { top: { items: [], extents: [], lines: [] }, bottom: { items: [], extents: [], lines: [] } };
  for (const side of ["top", "bottom"] as const) {
    const own = all.filter((item) => item.side === side);
    const extents = extentsOf(own, snaps, h, model);
    perSide[side] = { items: own, extents, lines: assignLines(extents, BOX.textGap) };
  }
  const windows = model.windows.filter((id) => model.isScale(model.windowDef(id)?.scale ?? ""));
  const onRef = windows.filter((id) => model.windowDef(id)?.scale === model.reference.id);
  const onDer = windows.filter((id) => model.windowDef(id)?.scale !== model.reference.id);
  const tracks = new Map<string, { top: number; bottom: number }>();
  onRef.forEach((id, i) => tracks.set(id, { top: i, bottom: onDer.length + i }));
  onDer.forEach((id, i) => tracks.set(id, { top: onRef.length + i, bottom: i }));
  const heads = new Map<string, number>();
  const headLines: Record<Side, number> = { top: 0, bottom: 0 };
  const headAll = headItems(model);
  for (const side of ["top", "bottom"] as const) {
    const own = headAll.filter((item) => item.side === side);
    const lines = assignLines(extentsOf(own, snaps, h, model), BOX.headGap);
    own.forEach((item, i) => heads.set(item.key, lines[i] ?? 0));
    headLines[side] = lineCount(lines);
  }
  const topLines = lineCount(perSide.top.lines);
  const bottomLines = lineCount(perSide.bottom.lines);
  const middleHeight = Math.max(BOX.middleMin, 2 * BOX.gapPad + BOX.gapRow * model.gaps.length);
  const rowHeight = (side: Side) => BOX.track * windows.length + BOX.head * headLines[side];
  let y = BOX.pad;
  const topBox: SideBox = { side: "top", scale: model.reference.id, textTop: y, lines: topLines, rowTop: y + topLines * BOX.line, rowHeight: rowHeight("top"), tracks: windows.length, headTop: 0, headLines: headLines.top, axisY: 0, tickY: 0 };
  y = topBox.rowTop + topBox.rowHeight;
  topBox.headTop = topBox.rowTop + BOX.track * windows.length;
  topBox.axisY = y + BOX.axis / 2;
  topBox.tickY = y + BOX.axis + BOX.tickRow / 2;
  y += BOX.axis + BOX.tickRow;
  const middle = { top: y, height: middleHeight };
  y += middleHeight;
  const bottomBox: SideBox = { side: "bottom", scale: model.derived.id, textTop: 0, lines: bottomLines, rowTop: 0, rowHeight: rowHeight("bottom"), tracks: windows.length, headTop: 0, headLines: headLines.bottom, axisY: 0, tickY: 0 };
  bottomBox.tickY = y + BOX.tickRow / 2;
  bottomBox.axisY = y + BOX.tickRow + BOX.axis / 2;
  y += BOX.tickRow + BOX.axis;
  bottomBox.rowTop = y;
  bottomBox.headTop = y + BOX.track * windows.length;
  y += bottomBox.rowHeight;
  bottomBox.textTop = y;
  y += bottomLines * BOX.line;
  const height = y + BOX.pad;
  const texts = new Map<string, TextBox>();
  for (const side of ["top", "bottom"] as const) {
    perSide[side].items.forEach((item, i) => {
      const line = perSide[side].lines[i] ?? 0;
      const box = side === "top" ? topBox : bottomBox;
      const textY = side === "top" ? box.rowTop - (line + 0.5) * BOX.line : box.rowTop + box.rowHeight + (line + 0.5) * BOX.line;
      texts.set(item.key, { key: item.key, side, line, y: textY, width: item.width, extent: perSide[side].extents[i] ?? { left: x0, right: x0 } });
    });
  }
  const gaps = new Map<string, GapBox>();
  model.gaps.forEach((id, i) => {
    const top = middle.top + (middleHeight - BOX.gapRow * model.gaps.length) / 2 + i * BOX.gapRow;
    gaps.set(id, { top, textY: top + BOX.line / 2, lineY: top + BOX.line + (BOX.gapRow - BOX.line) / 2 });
  });
  const pillWidth = Math.max(0, ...model.rates.map((id) => widest(model.variants(id, "label"), RT.pill, measure))) + BOX.pillPad;
  const pill: Rect = { x: BOX.pad + BOX.pillX, y: middle.top + (middleHeight - BOX.pillH) / 2, width: pillWidth, height: BOX.pillH };
  const cells = new Map<string, Rect>();
  for (const box of [topBox, bottomBox]) cells.set(box.scale, { x: BOX.pad, y: box.axisY - BOX.cell, width: columnWidth, height: 2 * BOX.cell });
  return {
    bounds: { x: 0, y: 0, width: right + BOX.chevron + BOX.pad, height },
    ...h,
    right,
    pad: BOX.pad,
    column: columnWidth,
    labelX: BOX.pad + BOX.labelX,
    markX: BOX.pad + BOX.markX,
    sep,
    top: topBox,
    bottom: bottomBox,
    middle,
    texts,
    gaps,
    pill,
    cells,
    heads,
    tracks,
  };
}

export function trackCentre(layout: RulerLayout, side: Side, id: string): number {
  const box = side === "top" ? layout.top : layout.bottom;
  const index = layout.tracks.get(id)?.[side] ?? 0;
  return box.rowTop + (index + 0.5) * BOX.track;
}

export function gapKey(id: string): string {
  return keyGap(id);
}
