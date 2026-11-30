import type { Measure, Rect } from "../../core/template.js";
import { numberText } from "../../core/words.js";
import { badgeWidthFor } from "../../render/facts.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { prefetch } from "../../render/measure.js";
import { drawnMark, pillLook, type PillLook } from "./frame.js";
import type { ChartModel } from "./model.js";
import { sumOf, withUnit, type Axis } from "./numbers.js";
import { numberAt, type ChartState } from "./state.js";

export const CHART_TEXT = {
  tileLabel: TEXT.label,
  tileSub: TEXT.sublabel,
  big: { size: 24, weight: 600, family: "mono", line: 32 },
  unit: { size: 24, weight: 400, family: "mono", line: 32 },
  from: { size: 12, weight: 400, family: "sans", line: 16 },
  pill: { size: 12, weight: 600, family: "mono", line: 16 },
  title: TEXT.frameTitle,
  legend: { size: 12.5, weight: 500, family: "sans", line: 17 },
  category: { size: 12.5, weight: 500, family: "sans", line: 17 },
  tick: { size: 11.5, weight: 400, family: "mono", line: 15 },
  value: { size: 12, weight: 500, family: "mono", line: 16 },
  threshold: { size: 12, weight: 500, family: "sans", line: 16 },
} as const satisfies Record<string, TextStyle>;

const L = 13;

export const BOX = {
  pad: 1.2 * L,
  line: 17,
  titleBar: 34,
  titlePadX: 11,
  legendGap: 10,
  legendRow: 18,
  areaGap: 16,
  swatch: 16,
  swatchGap: 6,
  entryGap: 18,
  glyph: 18,
  gap: 6,
  pillHeight: 18,
  pillPad: 7,
  arrow: 10,
  slot: 1.6 * L,
  bandGap: 1.2 * L,
  areaHeight: 30 * L,
  areaWidth: 50 * L,
  ticks: 4.5 * L,
  callout: 16.6 * L,
  calloutRow: 2.6 * L,
  point: 3 * L,
  rowHeight: 22,
  markBar: 5,
  markGap: 4,
  markSize: 13.5,
  badgeGap: 6,
  badgeInset: 18,
  titleRight: 10,
  radius: 10,
  tileRadius: 9,
  bigGap: 8,
  fromGap: 8,
  pointSize: 8,
} as const;

export const REFERENCE_ASPECT = 16 / 9;
const ASPECT_STEP = 1.25;

export function layoutAspect(aspect: number): number {
  const k = Math.round(Math.log(Math.max(0.05, aspect) / REFERENCE_ASPECT) / Math.log(ASPECT_STEP));
  return REFERENCE_ASPECT * ASPECT_STEP ** Math.max(-8, Math.min(8, k));
}

export function pillWidth(look: PillLook, measure: Measure): number {
  return measure.width(look.text, CHART_TEXT.pill) + 2 * BOX.pillPad + (look.sign === 0 ? 0 : BOX.arrow + 2);
}

export interface TileBox {
  id: string;
  rect: Rect;
}

export interface LegendBox {
  id: string;
  cell: Rect;
  swatchX: number;
  labelX: number;
  y: number;
  markX: number | null;
}

export interface CategoryBox {
  id: string;
  index: number;
  band: Rect;
  cell: Rect;
  centre: number;
}

export interface ThresholdBox {
  id: string;
  pos: number;
  label: { x: number; y: number; anchor: "start" | "end" };
}

export interface Places {
  status: boolean;
  mark: boolean;
}

export interface PlotBox {
  frame: Rect;
  area: Rect;
  horizontal: boolean;
  axisFrom: number;
  axisTo: number;
  thick: number;
  slotWidth: number;
  legend: Map<string, LegendBox>;
  categories: Map<string, CategoryBox>;
  thresholds: Map<string, ThresholdBox>;
  labelRow: Rect;
  markedCategories: boolean;
}

export interface ChartLayout {
  key: string;
  bounds: Rect;
  tiles: Map<string, TileBox>;
  tileSize: { width: number; height: number };
  tileRows: { sub: boolean; before: boolean };
  plot: PlotBox | null;
  axis: Axis | null;
  places: Map<string, Places>;
  sumPlaces: Places;
}

interface Texts {
  values: Map<string, { labels: Set<string>; struck: Set<string> }>;
  sums: { labels: Set<string>; struck: Set<string> };
  pills: PillLook[];
}

function collectTexts(model: ChartModel, states: readonly ChartState[]): Texts {
  const values = new Map<string, { labels: Set<string>; struck: Set<string> }>();
  const sums = { labels: new Set<string>(), struck: new Set<string>() };
  const pills: PillLook[] = [];
  for (const value of model.values) values.set(value.id, { labels: new Set(), struck: new Set() });
  const pair = model.delta;
  for (const state of states) {
    for (const value of model.values) {
      const number = numberAt(state.lasting, value.id);
      const entry = values.get(value.id);
      if (!entry || number === null) continue;
      entry.labels.add(numberText(number));
      const change = state.moment.changed.get(value.id);
      if (change) entry.struck.add(numberText(change.previous));
    }
    if (model.stacked) {
      for (const category of model.categories) {
        const addends = model.valuesOfCategory(category.id).flatMap((value) => {
          const number = numberAt(state.lasting, value.id);
          return number === null ? [] : [number];
        });
        if (addends.length > 0) sums.labels.add(numberText(sumOf(addends)));
        for (let i = 1; i <= addends.length; i++) sums.labels.add(numberText(sumOf(addends.slice(0, i))));
        const change = state.moment.sums.get(category.id);
        if (change) sums.struck.add(numberText(change.previous));
      }
    }
    if (pair) {
      for (const category of model.categories) {
        const b = numberAt(state.lasting, `${pair.before}.${category.id}`);
        const a = numberAt(state.lasting, `${pair.after}.${category.id}`);
        if (a !== null && b !== null) pills.push(pillLook(b, a, model.unit, null));
      }
    }
  }
  return { values, sums, pills };
}

function placesOf(model: ChartModel, states: readonly ChartState[]): Map<string, Places> {
  const out = new Map<string, Places>();
  for (const value of model.values) {
    let status = false;
    let mark = false;
    for (const state of states) {
      if ((state.objects.get(value.id)?.status ?? "idle") !== "idle") status = true;
      if (drawnMark(model, state, value.id) !== null) mark = true;
    }
    out.set(value.id, { status, mark });
  }
  return out;
}

function placesWidth(places: Places | undefined): number {
  return places ? (places.status ? BOX.glyph : 0) + (places.mark ? BOX.glyph : 0) : 0;
}

function maxWidth(texts: Iterable<string>, font: TextStyle, measure: Measure): number {
  let out = 0;
  for (const text of texts) out = Math.max(out, measure.width(text, font));
  return out;
}

function labelRoom(entry: { labels: Set<string>; struck: Set<string> }, measure: Measure): number {
  const label = maxWidth(entry.labels, CHART_TEXT.value, measure);
  const struck = maxWidth(entry.struck, CHART_TEXT.value, measure);
  return label + (struck > 0 ? struck + BOX.gap : 0);
}

function markedEver(model: ChartModel, id: string): boolean {
  return model.index.get(id)?.change !== null || model.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
}

function tileTexts(model: ChartModel, states: readonly ChartState[]): Generator<readonly [string, TextStyle]> {
  return (function* () {
    for (const tile of model.tiles) {
      for (const label of model.variants(tile.id, "label")) yield [label, CHART_TEXT.tileLabel] as const;
      for (const sub of model.variants(tile.id, "sublabel")) yield [sub, CHART_TEXT.tileSub] as const;
      for (const state of states) yield [numberText(numberAt(state.lasting, tile.id) ?? tile.value), CHART_TEXT.big] as const;
    }
  })();
}

function tileSize(model: ChartModel, states: readonly ChartState[], measure: Measure): { width: number; height: number; sub: boolean; before: boolean } {
  prefetch(measure, tileTexts(model, states));
  let inner = 0;
  const sub = model.tiles.some((tile) => model.variants(tile.id, "sublabel").length > 0);
  const before = model.tiles.some((tile) => tile.before !== undefined);
  for (const tile of model.tiles) {
    const numbers = new Set<string>();
    const struck = new Set<string>();
    const looks: PillLook[] = [];
    for (const state of states) {
      const number = numberAt(state.lasting, tile.id) ?? tile.value;
      numbers.add(numberText(number));
      const change = state.moment.changed.get(tile.id);
      if (change) struck.add(numberText(change.previous));
      if (tile.before !== undefined) looks.push(pillLook(tile.before, number, tile.unit ?? null, tile.better ?? null));
    }
    const big = maxWidth(numbers, CHART_TEXT.big, measure) + (struck.size > 0 ? maxWidth(struck, CHART_TEXT.big, measure) + BOX.bigGap : 0) + (tile.unit ? measure.width(`0 ${tile.unit}`, CHART_TEXT.unit) - measure.width("0", CHART_TEXT.unit) : 0);
    const from = tile.before !== undefined ? measure.width(`from ${withUnit(numberText(tile.before), tile.unit)}`, CHART_TEXT.from) + BOX.fromGap + Math.max(0, ...looks.map((look) => pillWidth(look, measure))) : 0;
    const label = maxWidth(model.variants(tile.id, "label"), CHART_TEXT.tileLabel, measure);
    const sublabel = maxWidth(model.variants(tile.id, "sublabel"), CHART_TEXT.tileSub, measure);
    inner = Math.max(inner, big, from, label, sublabel);
  }
  const height = BOX.pad + CHART_TEXT.tileLabel.line + (sub ? CHART_TEXT.tileSub.line : 0) + 4 + CHART_TEXT.big.line + (before ? 4 + BOX.pillHeight : 0) + BOX.pad;
  return { width: Math.ceil(inner + 2 * BOX.pad), height: Math.ceil(height), sub, before };
}

interface PlotNeeds {
  catLabel: number;
  beyond: number;
  pointAbove: number;
  rowAbove: number;
  negative: boolean;
  callouts: boolean;
  tickColumn: number;
  thresholdColumn: number;
  titleNeed: number;
  legendWidth: number;
  legendEntries: { id: string; width: number; marked: boolean }[];
  markedCategories: boolean;
  markedLegend: boolean;
}

function plotNeeds(model: ChartModel, states: readonly ChartState[], axis: Axis, measure: Measure, texts: Texts, places: Map<string, Places>): PlotNeeds {
  const plot = model.plot;
  if (!plot) throw new Error("no plot");
  const markedCategories = model.categories.some((category) => markedEver(model, category.id));
  const markedLegend = model.series.some((entry) => markedEver(model, entry.id));
  const catLabel = maxWidth(model.categories.flatMap((category) => model.variants(category.id, "label")), CHART_TEXT.category, measure);
  const pill = model.delta ? Math.max(0, ...texts.pills.map((look) => pillWidth(look, measure))) : 0;
  let beyond = 0;
  if (model.stacked) beyond = labelRoom(texts.sums, measure);
  else {
    for (const value of model.values) {
      const entry = texts.values.get(value.id);
      if (!entry) continue;
      const own = placesWidth(places.get(value.id)) + labelRoom(entry, measure) + (model.delta && model.delta.after === value.series && pill > 0 ? BOX.gap + pill : 0);
      beyond = Math.max(beyond, own);
    }
  }
  const anyGlyph = model.values.some((value) => placesWidth(places.get(value.id)) > 0);
  const changedPoint = model.kind === "line" && model.values.some((value) => (texts.values.get(value.id)?.struck.size ?? 0) > 0);
  const pointAbove = (anyGlyph ? BOX.glyph : 0) + (changedPoint ? BOX.line : 0);
  const callouts = model.scene.steps.some((step) => (step.callout ?? []).some((callout) => model.valueOf.has(callout.at)));
  const negative = states.some((state) => model.values.some((value) => (numberAt(state.lasting, value.id) ?? 0) < 0));
  const tickTexts = axis.ticks.map((tick, i) => (i === axis.ticks.length - 1 ? withUnit(tick.text, model.unit) : tick.text));
  const tickColumn = model.horizontal ? 0 : Math.max(BOX.ticks, maxWidth(tickTexts, CHART_TEXT.tick, measure) + 12);
  const markedThreshold = model.thresholds.some((threshold) => markedEver(model, threshold.id));
  const thresholdLabels = maxWidth(model.thresholds.flatMap((threshold) => model.variants(threshold.id, "label")), CHART_TEXT.threshold, measure);
  const thresholdColumn = model.horizontal ? 0 : model.thresholds.length > 0 ? thresholdLabels + (markedThreshold ? BOX.glyph : 0) + 2 * BOX.gap : 0;
  const titles = maxWidth(model.variants(plot.id, "label"), CHART_TEXT.title, measure);
  const badges = model.variants(plot.id, "badge");
  const badge = Math.max(0, ...badges.map((text) => badgeWidthFor(text, measure)));
  const titleNeed = BOX.titlePadX + titles + (markedEver(model, plot.id) ? BOX.markGap + BOX.markSize : 0) + (badge > 0 ? BOX.badgeGap + badge : 0) + BOX.titleRight;
  const legendEntries = model.series.map((entry) => ({ id: entry.id, width: (markedLegend ? BOX.glyph : 0) + BOX.swatch + BOX.swatchGap + maxWidth(model.variants(entry.id, "label"), CHART_TEXT.legend, measure), marked: markedEver(model, entry.id) }));
  const legendWidth = legendEntries.reduce((sum, entry) => sum + entry.width, 0) + Math.max(0, legendEntries.length - 1) * BOX.entryGap + 2 * BOX.pad;
  return { catLabel, beyond, pointAbove, rowAbove: BOX.rowHeight, negative, callouts, tickColumn, thresholdColumn, titleNeed, legendWidth, legendEntries, markedCategories, markedLegend };
}

interface Growth {
  width: number;
  height: number;
}

function header(): number {
  return BOX.titleBar + BOX.legendGap + BOX.legendRow + BOX.areaGap;
}

function buildPlot(model: ChartModel, axis: Axis, needs: PlotNeeds, measure: Measure, y0: number, minWidth: number, grow: Growth): PlotBox {
  const horizontal = model.horizontal;
  const n = model.categories.length;
  const slots = model.stacked ? 1 : model.series.length;
  const line = model.kind === "line";
  const legendY = y0 + BOX.titleBar + BOX.legendGap;
  const areaTop = y0 + header();
  let area: Rect;
  let axisFrom: number;
  let axisTo: number;
  let thick: number;
  let slotWidth: number;
  let frameWidth: number;
  let frameHeight: number;
  const categories = new Map<string, CategoryBox>();
  const thresholds = new Map<string, ThresholdBox>();
  let labelRow: Rect;
  if (horizontal) {
    const markPlace = needs.markedCategories ? BOX.glyph : 0;
    const catColumn = needs.catLabel + markPlace + BOX.pad;
    const thresholdRow = model.thresholds.length > 0 ? BOX.line + 6 : 0;
    const negativeRoom = needs.negative ? needs.beyond + BOX.gap : 0;
    const after = needs.beyond + BOX.gap + (needs.callouts ? BOX.callout : 0);
    const naturalSpan = BOX.areaWidth;
    let span = naturalSpan + grow.width;
    const natural = BOX.pad + catColumn + negativeRoom + span + after + BOX.pad;
    if (natural < minWidth) span += minWidth - natural;
    const bandScale = 1 + grow.height;
    slotWidth = BOX.slot * Math.min(1.35, bandScale);
    const bandHeight = slots * slotWidth + BOX.bandGap * bandScale;
    thick = Math.max(10, slotWidth - 5);
    const left = BOX.pad + catColumn;
    area = { x: left, y: areaTop, width: negativeRoom + span + after, height: thresholdRow + n * bandHeight };
    axisFrom = left + negativeRoom;
    axisTo = axisFrom + span;
    model.categories.forEach((category, index) => {
      const band = { x: area.x, y: areaTop + thresholdRow + index * bandHeight, width: area.width, height: bandHeight };
      categories.set(category.id, { id: category.id, index, band, cell: { x: BOX.pad, y: band.y, width: catColumn - 4, height: bandHeight }, centre: band.y + bandHeight / 2 });
    });
    labelRow = { x: area.x, y: area.y + area.height + 4, width: area.width, height: CHART_TEXT.tick.line };
    frameWidth = area.x + area.width + BOX.pad;
    frameHeight = header() + area.height + 4 + CHART_TEXT.tick.line + BOX.pad;
  } else {
    const above = (line ? needs.pointAbove + BOX.gap : needs.rowAbove) + (needs.callouts ? BOX.calloutRow : 0);
    const below = needs.negative ? (line ? needs.pointAbove + BOX.gap : needs.rowAbove) : 0;
    const height = BOX.areaHeight * (1 + grow.height);
    const labelWidth = needs.catLabel + BOX.pad;
    const minimum = line ? Math.max(labelWidth, BOX.point) : Math.max(labelWidth, slots * Math.max(BOX.slot, needs.beyond + BOX.gap));
    let category = minimum * (1 + grow.width);
    const left = BOX.pad + needs.tickColumn;
    const natural = left + n * category + needs.thresholdColumn + BOX.pad;
    if (natural < minWidth) category += (minWidth - natural) / n;
    area = { x: left, y: areaTop, width: n * category, height };
    axisFrom = areaTop + height - below;
    axisTo = areaTop + above;
    slotWidth = (category - BOX.pad) / slots;
    thick = line ? BOX.pointSize : model.stacked ? Math.max(16, Math.min(64, (category - BOX.pad) * 0.5)) : Math.max(10, Math.min(44, slotWidth * 0.62));
    const rowHeight = CHART_TEXT.category.line + 6 + (needs.markedCategories ? BOX.markBar + 2 : 0);
    model.categories.forEach((entry, index) => {
      const band = { x: left + index * category, y: areaTop, width: category, height };
      categories.set(entry.id, { id: entry.id, index, band, cell: { x: band.x, y: areaTop + height + 2, width: category, height: rowHeight }, centre: band.x + category / 2 });
    });
    labelRow = { x: area.x, y: areaTop + height + 2, width: area.width, height: rowHeight };
    frameWidth = left + area.width + needs.thresholdColumn + BOX.pad;
    frameHeight = header() + height + 2 + rowHeight + BOX.pad;
  }
  const lo = axis.lo;
  const hi = axis.hi;
  const pos = (value: number) => axisFrom + ((value - lo) / (hi - lo)) * (axisTo - axisFrom);
  if (horizontal) {
    const placed: { x0: number; x1: number }[] = [];
    const sorted = [...model.thresholds].sort((a, b) => a.value - b.value);
    for (const threshold of sorted) {
      const at = pos(threshold.value);
      const width = maxWidth(model.variants(threshold.id, "label"), CHART_TEXT.threshold, measure) + (markedEver(model, threshold.id) ? BOX.glyph : 0);
      const y = area.y + (BOX.line + 6) / 2;
      let anchor: "start" | "end" = "start";
      let x0 = at + BOX.gap;
      if (x0 + width > area.x + area.width || placed.some((other) => x0 < other.x1 + BOX.gap && x0 + width > other.x0 - BOX.gap)) {
        anchor = "end";
        x0 = at - BOX.gap - width;
      }
      placed.push({ x0, x1: x0 + width });
      thresholds.set(threshold.id, { id: threshold.id, pos: at, label: { x: anchor === "start" ? at + BOX.gap : at - BOX.gap, y, anchor } });
    }
  } else {
    const sorted = [...model.thresholds].sort((a, b) => b.value - a.value);
    let last = -Infinity;
    for (const threshold of sorted) {
      const at = pos(threshold.value);
      const y = Math.max(at, last + CHART_TEXT.threshold.line);
      last = y;
      thresholds.set(threshold.id, { id: threshold.id, pos: at, label: { x: area.x + area.width + BOX.gap, y, anchor: "start" } });
    }
  }
  const legend = new Map<string, LegendBox>();
  let x = BOX.pad;
  for (const entry of needs.legendEntries) {
    const markX = needs.markedLegend ? x + BOX.glyph / 2 : null;
    const swatchX = x + (needs.markedLegend ? BOX.glyph : 0);
    legend.set(entry.id, { id: entry.id, cell: { x: x - 4, y: legendY - 3, width: entry.width + 8, height: BOX.legendRow + 6 }, swatchX, labelX: swatchX + BOX.swatch + BOX.swatchGap, y: legendY + BOX.legendRow / 2, markX });
    x += entry.width + BOX.entryGap;
  }
  const width = Math.max(frameWidth, minWidth, needs.titleNeed, needs.legendWidth);
  return { frame: { x: 0, y: y0, width, height: frameHeight }, area, horizontal, axisFrom, axisTo, thick, slotWidth, legend, categories, thresholds, labelRow, markedCategories: needs.markedCategories };
}

export function computeChartLayout(model: ChartModel, states: readonly ChartState[], axis: Axis | null, measure: Measure, rawAspect: number): ChartLayout {
  const aspect = layoutAspect(rawAspect);
  const perRow = aspect > 1 ? 4 : 3;
  const tiles = new Map<string, TileBox>();
  const size = model.tiles.length > 0 ? tileSize(model, states, measure) : { width: 0, height: 0, sub: false, before: false };
  model.tiles.forEach((tile, i) => {
    const row = Math.floor(i / perRow);
    const column = i % perRow;
    tiles.set(tile.id, { id: tile.id, rect: { x: column * (size.width + BOX.pad), y: row * (size.height + BOX.pad), width: size.width, height: size.height } });
  });
  const rows = Math.ceil(model.tiles.length / perRow);
  const inRow = Math.min(perRow, model.tiles.length);
  const tilesWidth = inRow > 0 ? inRow * size.width + (inRow - 1) * BOX.pad : 0;
  const tilesHeight = rows > 0 ? rows * size.height + (rows - 1) * BOX.pad : 0;
  const places = placesOf(model, states);
  const sumPlaces = { status: false, mark: false };
  let plot: PlotBox | null = null;
  if (model.plot && axis) {
    const texts = collectTexts(model, states);
    prefetch(measure, [...[...texts.values.values()].flatMap((entry) => [...entry.labels, ...entry.struck]), ...texts.sums.labels].map((text) => [text, CHART_TEXT.value] as const));
    const needs = plotNeeds(model, states, axis, measure, texts, places);
    const y0 = tilesHeight > 0 ? tilesHeight + BOX.pad : 0;
    const natural = buildPlot(model, axis, needs, measure, y0, tilesWidth, { width: 0, height: 0 });
    const width = Math.max(tilesWidth, natural.frame.width);
    const height = y0 + natural.frame.height;
    let grow: Growth = { width: 0, height: 0 };
    if (aspect > width / height) grow = { width: Math.min(1.5, (height * aspect - width) / Math.max(1, natural.area.width)), height: 0 };
    else if (aspect < width / height) grow = { width: 0, height: Math.min(model.horizontal ? 0.5 : 0.7, (width / aspect - height) / Math.max(1, natural.area.height)) };
    plot = grow.width > 0 || grow.height > 0 ? buildPlot(model, axis, needs, measure, y0, tilesWidth, grow) : natural;
  }
  const width = Math.max(tilesWidth, plot?.frame.width ?? 0);
  const height = plot ? plot.frame.y + plot.frame.height : tilesHeight;
  return {
    key: String(aspect),
    bounds: { x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, height) },
    tiles,
    tileSize: { width: size.width, height: size.height },
    tileRows: { sub: size.sub, before: size.before },
    plot,
    axis,
    places,
    sumPlaces,
  };
}

export function valuePos(plot: PlotBox, axis: Axis, value: number): number {
  return plot.axisFrom + ((value - axis.lo) / (axis.hi - axis.lo)) * (plot.axisTo - plot.axisFrom);
}

export function slotCentre(model: ChartModel, plot: PlotBox, series: string, category: string): number {
  const box = plot.categories.get(category);
  if (!box) return 0;
  if (model.stacked || model.kind === "line") return box.centre;
  const index = model.series.findIndex((entry) => entry.id === series);
  const slots = model.series.length;
  return box.centre + (index - (slots - 1) / 2) * plot.slotWidth;
}
