import type { Rect } from "../../core/template.js";
import type { Measure } from "../../core/template.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { CHART_TEXT } from "../chart/layout.js";
import type { Axis } from "../chart/numbers.js";
import { assignLines, lineCount, type Extent } from "../timeline/lines.js";
import type { RangeModel } from "./model.js";
import { axisTicks, positionText, signedText, tileNumberText, valueAxis, withinText, withUnit, type XTick } from "./numbers.js";
import type { RangeState } from "./state.js";

export const LABEL_PX = 13;
const L = LABEL_PX;

export const RANGE_TEXT = {
  tileLabel: TEXT.label,
  tileSub: TEXT.sublabel,
  big: CHART_TEXT.big,
  title: TEXT.frameTitle,
  body: { size: 13, weight: 500, family: "sans", line: 17 },
  tick: { size: 12.5, weight: 400, family: "mono", line: 17 },
  tab: { size: 13, weight: 600, family: "sans", line: 17 },
  words: { size: 13, weight: 400, family: "sans", line: 17 },
  number: { size: 13, weight: 600, family: "mono", line: 17 },
  row: { size: 13, weight: 500, family: "sans", line: 17 },
  rowRest: { size: 13, weight: 400, family: "sans", line: 17 },
  ghost: { size: 13, weight: 400, family: "sans", line: 15, italic: true },
  ghostWord: { size: 12, weight: 400, family: "sans", line: 14 },
  badge: TEXT.badge,
} as const satisfies Record<string, TextStyle>;

export const BOX = {
  line: 1.3 * L,
  gap: 1.2 * L,
  pad: 2.4 * L,
  titleBar: 2.5 * L,
  tileHeight: 6.3 * L,
  tileSub: 1.3 * L,
  ghostLine: 1.3 * L,
  rowHeight: 1.9 * L,
  rowGlyph: 1.1 * L,
  area: { width: 60 * L, height: 20 * L, heightWithGhost: 16 * L },
  tabRow: 1.6 * L,
  tabHeight: 1.3 * L,
  tabPad: 0.7 * L,
  glyph: 18,
  radius: 10,
  tileRadius: 9,
  ghostRadius: 8,
  rowRadius: 6,
  tickMark: 4,
  tickGap: 8,
  swatch: 12,
  minBar: 4,
  edge: 4,
  readoutGap: 5,
} as const;

export interface Metrics {
  text(value: string, style: TextStyle): number;
  big(value: string): number;
}

function wide(code: number): boolean {
  return (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe30 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x20000 && code <= 0x3fffd)
  );
}

export function specText(value: string): number {
  let sum = 0;
  for (const ch of value) sum += wide(ch.codePointAt(0) ?? 0) ? 1.1 : /[A-Z0-9]/.test(ch) ? 0.7 : 0.55;
  return sum;
}

export function specMono(value: string): number {
  let sum = 0;
  for (const ch of value) sum += wide(ch.codePointAt(0) ?? 0) ? 1.1 : 0.6;
  return sum;
}

export const ESTIMATE: Metrics = {
  text: (value, style) => (style.family === "mono" ? specMono(value) : specText(value)) * L,
  big: (value) => 2 * specText(value) * L,
};

export function realMetrics(measure: Measure): Metrics {
  return { text: (value, style) => measure.width(value, style), big: (value) => measure.width(value, RANGE_TEXT.big) };
}

export interface TileBox {
  id: string;
  rect: Rect;
}

export interface BandBox {
  id: string;
  from: number;
  to: number;
  bar: { x: number; width: number };
  centre: number;
  line: number;
  glyphs: number;
  labelWidth: number;
  extent: Rect | null;
  status: boolean;
  mark: boolean;
}

export interface RowBox {
  id: string;
  rect: Rect;
  textWidth: number;
}

export interface PlotBox {
  frame: Rect;
  area: Rect;
  axis: Axis;
  from: number;
  to: number;
  xTicks: (XTick & { x: number; width: number; anchor: number })[];
  valueTicks: { y: number; text: string; width: number }[];
  tickColumn: number;
  quantity: Rect;
  axisLabel: Rect;
  sides: { below: Rect; above: Rect } | null;
  tabRow: Rect | null;
  readoutRow: Rect | null;
  labelLines: number;
  bands: Map<string, BandBox>;
  tabWidth: number;
  readoutWidth: number;
  statics: Rect[];
}

export interface RangeLayout {
  bounds: Rect;
  tileSize: { width: number; height: number };
  tileRows: { sub: boolean; before: boolean };
  tiles: Map<string, TileBox>;
  ghosts: Map<string, Rect>;
  rows: Map<string, RowBox>;
  plot: PlotBox;
  ghostRow: number;
}

function widest(values: Iterable<string>, style: TextStyle, metrics: Metrics): number {
  let out = 0;
  for (const value of values) out = Math.max(out, metrics.text(value, style));
  return out;
}

function tileTexts(model: RangeModel, id: string): string[] {
  const tile = model.tileOf(id);
  if (!tile) return [];
  const out = [withUnit(tileNumberText(tile.value), tile.unit ?? null)];
  if (model.drainTargets.has(id)) out.push(withUnit("—", tile.unit ?? null));
  return out;
}

function ghostSize(model: RangeModel, id: string, metrics: Metrics): { width: number; height: number } {
  const inner = Math.max(widest(model.variants(id, "label"), RANGE_TEXT.ghost, metrics), widest(model.variants(id, "sublabel"), RANGE_TEXT.ghost, metrics), metrics.text("otherwise", RANGE_TEXT.ghostWord));
  const lines = model.variants(id, "sublabel").length > 0 ? 3 : 2;
  return { width: BOX.pad + inner, height: BOX.ghostLine * lines + BOX.pad };
}

function longest(values: readonly string[], style: TextStyle, metrics: Metrics): string {
  let best = "";
  let width = -1;
  for (const value of values) {
    const own = metrics.text(value, style);
    if (own > width) {
      best = value;
      width = own;
    }
  }
  return best;
}

export function rowTexts(model: RangeModel, id: string, metrics: Metrics): { label: string; rest: string } {
  const row = model.comparisonOf(id);
  if (!row) return { label: "", rest: "" };
  const a = longest(model.variants(row.a, "label"), RANGE_TEXT.rowRest, metrics);
  const b = longest(model.variants(row.b, "label"), RANGE_TEXT.rowRest, metrics);
  return { label: longest(model.variants(id, "label"), RANGE_TEXT.row, metrics), rest: `: ${a} ≈ ${b} ${withinText(row.within, row.relative, model.tileOf(row.b)?.unit ?? null)}` };
}

function rowTextOf(model: RangeModel, id: string, metrics: Metrics): number {
  const { label, rest } = rowTexts(model, id, metrics);
  return metrics.text(label, RANGE_TEXT.row) + metrics.text(rest, RANGE_TEXT.rowRest);
}

function placesOf(model: RangeModel, states: readonly RangeState[], id: string): { status: boolean; mark: boolean } {
  let status = false;
  let mark = false;
  for (const state of states) {
    if ((state.objects.get(id)?.status ?? "idle") !== "idle") status = true;
    if ((state.objects.get(id)?.mark ?? null) !== null) mark = true;
  }
  return { status, mark: mark || model.index.get(id)?.change !== null };
}

function cursorTexts(model: RangeModel, states: readonly RangeState[]): string[] {
  const cursor = model.plot.cursor;
  if (!cursor) return [];
  const unit = model.plot.axis.unit ?? null;
  const out = new Set<string>([withUnit(positionText(cursor.at, null), unit)]);
  for (const state of states) if (state.lasting.cursor !== null) out.add(withUnit(positionText(state.lasting.cursor, null), unit));
  return [...out].map((position) => `${cursor.label} ${position}`);
}

export function computeRangeLayout(model: RangeModel, states: readonly RangeState[], metrics: Metrics): RangeLayout {
  const plotDef = model.plot;
  const hasGhost = model.ghosts.length > 0;
  const tileTextsOf = new Map(model.tiles.map((tile) => [tile.id, tileTexts(model, tile.id)]));
  const ghostSizes = new Map(model.ghosts.map((ghost) => [ghost.id, ghostSize(model, ghost.id, metrics)]));
  const widestGhost = Math.max(0, ...[...ghostSizes.values()].map((size) => size.width));
  let inner = 0;
  for (const tile of model.tiles) {
    inner = Math.max(inner, widest(model.variants(tile.id, "label"), RANGE_TEXT.tileLabel, metrics), widest(model.variants(tile.id, "sublabel"), RANGE_TEXT.tileSub, metrics));
    for (const text of tileTextsOf.get(tile.id) ?? []) inner = Math.max(inner, metrics.big(text));
  }
  const sub = model.tiles.some((tile) => model.variants(tile.id, "sublabel").length > 0);
  const tileWidth = model.tiles.length > 0 ? Math.max(BOX.pad + inner, widestGhost) : 0;
  const tileHeight = model.tiles.length > 0 ? BOX.tileHeight + (sub ? BOX.tileSub : 0) : 0;
  const tiles = new Map<string, TileBox>();
  model.tiles.forEach((tile, i) => tiles.set(tile.id, { id: tile.id, rect: { x: i * (tileWidth + BOX.gap), y: 0, width: tileWidth, height: tileHeight } }));
  const tilesWidth = model.tiles.length > 0 ? model.tiles.length * tileWidth + (model.tiles.length - 1) * BOX.gap : 0;
  let y = model.tiles.length > 0 ? tileHeight + BOX.gap : 0;
  const ghosts = new Map<string, Rect>();
  const ghostRow = Math.max(0, ...[...ghostSizes.values()].map((size) => size.height));
  for (const ghost of model.ghosts) {
    const box = tiles.get(ghost.of);
    const size = ghostSizes.get(ghost.id);
    if (box && size) ghosts.set(ghost.id, { x: box.rect.x, y, width: box.rect.width, height: size.height });
  }
  if (ghostRow > 0) y += ghostRow + BOX.gap;
  const rows = new Map<string, RowBox>();
  let rowsWidth = 0;
  for (const row of model.comparisons) {
    const textWidth = rowTextOf(model, row.id, metrics);
    const width = BOX.pad + textWidth + BOX.rowGlyph;
    rows.set(row.id, { id: row.id, rect: { x: 0, y, width, height: BOX.rowHeight }, textWidth });
    rowsWidth = Math.max(rowsWidth, width);
    y += BOX.rowHeight;
  }
  if (model.comparisons.length > 0) y += BOX.gap;
  const axis = valueAxis(model.bands.map((band) => band.value));
  if (!axis) throw new Error("Every band has the value 0.");
  const unit = plotDef.quantity.unit ?? null;
  const valueTexts = axis.ticks.map((tick, i) => (i === axis.ticks.length - 1 ? withUnit(tick.text, unit) : tick.text));
  const tickColumn = widest(valueTexts, RANGE_TEXT.tick, metrics);
  const areaX = BOX.pad + tickColumn + BOX.gap;
  const places = new Map(model.bands.map((band) => [band.id, placesOf(model, states, band.id)]));
  const span = plotDef.axis.to - plotDef.axis.from;
  const xAt = (value: number) => areaX + ((value - plotDef.axis.from) / span) * BOX.area.width;
  const extents: Extent[] = [];
  const indexed: { band: (typeof model.bands)[number]; glyphs: number; labelWidth: number }[] = [];
  for (const band of model.bands) {
    const place = places.get(band.id);
    const glyphs = ((place?.status ? 1 : 0) + (place?.mark ? 1 : 0)) * BOX.glyph;
    const labelWidth = widest(model.variants(band.id, "label"), RANGE_TEXT.body, metrics);
    if (glyphs + labelWidth <= 0) continue;
    const centre = (xAt(band.from) + xAt(band.to)) / 2;
    const width = glyphs + labelWidth + BOX.gap;
    extents.push({ left: centre - width / 2, right: centre + width / 2 });
    indexed.push({ band, glyphs, labelWidth });
  }
  const lineOf = assignLines(extents);
  const lineCountOf = lineCount(lineOf);
  const lineByBand = new Map(indexed.map((entry, i) => [entry.band.id, lineOf[i] ?? 0]));
  const hasCursor = plotDef.cursor !== undefined;
  const hasActive = hasCursor && plotDef.active !== undefined;
  const hasSides = hasCursor && plotDef.sides !== undefined;
  const areaHeight = hasGhost ? BOX.area.heightWithGhost : BOX.area.height;
  const p0 = y;
  let cy = p0 + BOX.titleBar + BOX.gap;
  const quantity: Rect = { x: BOX.pad, y: cy, width: metrics.text(plotDef.quantity.label, RANGE_TEXT.body), height: BOX.line };
  cy += BOX.line;
  let tabRow: Rect | null = null;
  if (hasCursor) {
    tabRow = { x: 0, y: cy, width: 0, height: BOX.tabRow };
    cy += BOX.tabRow;
  }
  let readoutRow: Rect | null = null;
  if (hasActive) {
    readoutRow = { x: 0, y: cy, width: 0, height: BOX.line };
    cy += BOX.line;
  }
  cy += lineCountOf * BOX.line;
  const areaTop = cy;
  const area: Rect = { x: areaX, y: areaTop, width: BOX.area.width, height: areaHeight };
  cy += areaHeight;
  const tickTop = cy;
  cy += BOX.line;
  const axisLabelTop = cy;
  cy += BOX.line;
  const sidesTop = cy;
  if (hasSides) cy += BOX.line;
  const bottom = cy + BOX.gap;
  const tabTexts = cursorTexts(model, states);
  const tabWidth = Math.max(0, ...tabTexts.map((text) => metrics.text(text, RANGE_TEXT.tab))) + 2 * BOX.tabPad;
  const readoutWords = plotDef.active === undefined ? "" : `${plotDef.active}:`;
  const readoutValues = new Set<string>(["0", ...model.bands.map((band) => signedText(band.value))]);
  const readoutWidth = readoutWords === "" ? 0 : metrics.text(readoutWords, RANGE_TEXT.words) + BOX.readoutGap + widest([...readoutValues].map((value) => withUnit(value, unit)), RANGE_TEXT.number, metrics);
  const axisUnit = plotDef.axis.unit ?? null;
  const rawTicks = axisTicks(plotDef.axis.from, plotDef.axis.to);
  const frameWidthBase = BOX.pad + tickColumn + BOX.gap + BOX.area.width + BOX.pad;
  const titleLabels = model.variants(plotDef.id, "label");
  const badges = model.variants(plotDef.id, "badge");
  const titleNeed = 1.1 * L + widest(titleLabels, RANGE_TEXT.title, metrics) + (badges.length > 0 ? 1.1 * L + widest(badges, RANGE_TEXT.badge, metrics) + 1.2 * L : 0) + BOX.pad;
  const belowWords = plotDef.sides ? metrics.text(plotDef.sides.below, RANGE_TEXT.body) : 0;
  const aboveWords = plotDef.sides ? metrics.text(plotDef.sides.above, RANGE_TEXT.body) : 0;
  const sidesNeed = hasSides ? belowWords + aboveWords + 4.4 * L + 2 * BOX.pad : 0;
  const frameWidth = Math.max(frameWidthBase, titleNeed, sidesNeed);
  const frame: Rect = { x: 0, y: p0, width: frameWidth, height: bottom - p0 };
  if (tabRow) tabRow.width = frameWidth;
  if (readoutRow) readoutRow.width = frameWidth;
  const xTicks = rawTicks.map((tick, i) => {
    const last = i === rawTicks.length - 1;
    const text = last && axisUnit ? withUnit(tick.text, axisUnit) : tick.text;
    const width = metrics.text(text, RANGE_TEXT.tick);
    const own = metrics.text(tick.text, RANGE_TEXT.tick);
    const x = xAt(tick.value);
    const start = Math.max(BOX.edge, Math.min(x - own / 2, frameWidth - BOX.edge - width));
    return { ...tick, text, x, width, anchor: start };
  });
  const valueTicks = axis.ticks.map((tick, i) => ({ y: areaTop + areaHeight - ((tick.value - axis.lo) / (axis.hi - axis.lo)) * areaHeight, text: valueTexts[i] ?? tick.text, width: metrics.text(valueTexts[i] ?? tick.text, RANGE_TEXT.tick) }));
  const axisLabelWidth = metrics.text(plotDef.axis.label, RANGE_TEXT.body);
  const axisLabel: Rect = { x: areaX + (BOX.area.width - axisLabelWidth) / 2, y: axisLabelTop, width: axisLabelWidth, height: BOX.line };
  const sides = hasSides && plotDef.sides
    ? {
        below: { x: BOX.pad, y: sidesTop, width: belowWords + 2.2 * L, height: BOX.line },
        above: { x: frameWidth - BOX.pad - aboveWords - 2.2 * L, y: sidesTop, width: aboveWords + 2.2 * L, height: BOX.line },
      }
    : null;
  const bands = new Map<string, BandBox>();
  const labelBase = areaTop;
  for (const band of model.bands) {
    const x0 = xAt(band.from);
    const x1 = xAt(band.to);
    const place = places.get(band.id) ?? { status: false, mark: false };
    const entry = indexed.find((candidate) => candidate.band.id === band.id);
    const line = lineByBand.get(band.id) ?? 0;
    const glyphs = entry?.glyphs ?? 0;
    const labelWidth = entry?.labelWidth ?? 0;
    const centre = (x0 + x1) / 2;
    const total = glyphs + labelWidth;
    bands.set(band.id, {
      id: band.id,
      from: band.from,
      to: band.to,
      bar: { x: x0, width: Math.max(BOX.minBar, x1 - x0) },
      centre,
      line,
      glyphs,
      labelWidth,
      extent: total > 0 ? { x: centre - total / 2, y: labelBase - (line + 1) * BOX.line, width: total, height: BOX.line } : null,
      status: place.status,
      mark: place.mark,
    });
  }
  const statics: Rect[] = [quantity, axisLabel, ...(sides ? [sides.below, sides.above] : [])];
  for (const tick of xTicks) statics.push({ x: tick.anchor, y: tickTop, width: tick.width, height: BOX.line });
  valueTicks.forEach((tick) => statics.push({ x: areaX - BOX.tickGap - tick.width, y: tick.y - RANGE_TEXT.tick.line / 2, width: tick.width, height: RANGE_TEXT.tick.line }));
  const plot: PlotBox = { frame, area, axis, from: plotDef.axis.from, to: plotDef.axis.to, xTicks, valueTicks, tickColumn, quantity, axisLabel, sides, tabRow, readoutRow, labelLines: lineCountOf, bands, tabWidth, readoutWidth, statics };
  const width = Math.max(tilesWidth, rowsWidth, frameWidth);
  return { bounds: { x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, bottom) }, tileSize: { width: tileWidth, height: tileHeight }, tileRows: { sub, before: false }, tiles, ghosts, rows, plot, ghostRow };
}

export function xOf(plot: PlotBox, value: number): number {
  return plot.area.x + ((value - plot.from) / (plot.to - plot.from)) * plot.area.width;
}

export function barHeight(plot: PlotBox, value: number): number {
  return (value / plot.axis.hi) * plot.area.height;
}

export function baselineOf(plot: PlotBox): number {
  return plot.area.y + plot.area.height;
}
