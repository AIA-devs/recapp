import { segmentHitsRect } from "../../layout/geometry.js";
import type { Measure, Rect } from "../../core/template.js";
import { BADGE, badgeWidthFor } from "../../render/facts.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { prefetch, wrap } from "../../render/measure.js";
import { withUnit } from "../chart/numbers.js";
import { assignLines } from "../timeline/lines.js";
import { LABEL_PX } from "./limits.js";
import { sizing } from "./sizing.js";
import type { TrModel } from "./model.js";
import { axisOf, railText, valueText, type Axis } from "./numbers.js";

export { LABEL_PX };
const L = LABEL_PX;

export const TR_TEXT = {
  tick: { size: 11.5, weight: 400, family: "mono", line: 15 },
  value: { size: 12, weight: 500, family: "mono", line: 16 },
  axisLabel: { size: 13, weight: 500, family: "sans", line: 17 },
  standing: { size: 12, weight: 500, family: "sans", line: 16 },
  standingWord: { size: 12, weight: 400, family: "sans", line: 16 },
  rail: { size: 13, weight: 500, family: "sans", line: 16 },
  yLabel: { size: 13, weight: 500, family: "sans", line: 17 },
  xLabel: { size: 13, weight: 400, family: "sans", line: 17 },
  error: { size: 12, weight: 400, family: "sans", line: 16 },
  carried: { size: 11.5, weight: 400, family: "sans", line: 15 },
  ghost: { size: 13, weight: 400, family: "sans", line: 16, italic: true },
  ghostWord: { size: 11.5, weight: 400, family: "sans", line: 14 },
} as const satisfies Record<string, TextStyle>;

export const BOX = {
  pad: 1.2 * L,
  yRow: 1.3 * L,
  badgeRow: 1.6 * L,
  area: 24 * L,
  areaWidth: 40 * L,
  bandGap: 1.2 * L,
  band: 2.4 * L,
  labelRow: 1.3 * L,
  cursorRow: 1.1 * L,
  xRow: 1.3 * L,
  textLine: 1.3 * L,
  ghostPad: 2.4 * L,
  ghostGap: 1.2 * L,
  callout: 16.6 * L,
  column: 4 * L,
  railGap: 1.2 * L,
  tickGap: 7,
  tickLength: 4,
  valueGap: 9,
  glyph: 16,
  disc: 8,
  segmentInset: 1.5,
  cursor: { half: 5, height: 8 },
  badgeGap: 6,
} as const;

export const WIDE_COLUMN = 8.9;
export const MIN_SPAN = 4;

export interface ColumnBox {
  id: string;
  index: number;
  x: number;
  width: number;
  centre: number;
  rect: Rect;
  point: { x: number; y: number } | null;
  value: { text: string; place: Side; rect: Rect } | null;
  failed: { glyphY: number; errorTop: number; lines: string[]; carriedTop: number; rect: Rect } | null;
  band: Rect;
  labelRow: Rect;
  labelY: number;
  badgeY: number;
}

export interface RailBox {
  id: string;
  y: number;
  labelY: number;
  labelX: number;
  text: string;
  width: number;
}

export interface GhostBox {
  id: string;
  rect: Rect;
  line: number;
  sub: boolean;
  centre: number;
}

export interface TrLayout {
  bounds: Rect;
  axis: Axis;
  area: Rect;
  columnWidth: number;
  columns: Map<string, ColumnBox>;
  rails: Map<string, RailBox>;
  ghosts: Map<string, GhostBox>;
  yLabel: { x: number; y: number };
  xLabel: { x: number; y: number } | null;
  standingWord: { x: number; y: number };
  bandTop: number;
  labelTop: number;
  cursor: { y: number; startX: number };
  ticks: { y: number; text: string; rect: Rect }[];
  tickRects: Rect[];
  badgeRow: boolean;
  head: Rect;
}

export function valueY(area: Rect, axis: Axis, value: number): number {
  return area.y + area.height * ((axis.hi - value) / (axis.hi - axis.lo));
}

export function scaleAxis(model: TrModel): Axis | null {
  return axisOf([0, ...model.iterations.flatMap((iteration) => (iteration.value === undefined ? [] : [iteration.value])), ...model.rails.map((rail) => rail.value)]);
}

function widest(texts: Iterable<string>, font: TextStyle, measure: Measure): number {
  let out = 0;
  for (const text of texts) out = Math.max(out, measure.width(text, font));
  return out;
}

function tickTexts(axis: Axis, unit: string | null): string[] {
  return axis.ticks.map((tick, i) => (i === axis.ticks.length - 1 ? withUnit(tick.text, unit) : tick.text));
}

function nearLine(rect: Rect, y: number): boolean {
  return y > rect.y - 3 && y < rect.y + rect.height + 3;
}

interface Place {
  x: number;
  y: number;
  value: number | null;
}

export type Side = "above" | "below" | "right" | "left" | "upper-left" | "upper-right" | "lower-left" | "lower-right";

function overlapping(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function labelSide(area: Rect, lines: readonly number[], points: readonly Place[], i: number, width: number, placed: readonly Rect[]): { place: Side; rect: Rect } {
  const here = points[i] as Place;
  const height = TR_TEXT.value.line;
  const spots: [Side, Rect][] = [];
  for (const far of [0, 8, 16, 24]) {
    const near = BOX.valueGap + far;
    const slant = 6 + far;
    spots.push(
      ["above", { x: here.x - width / 2, y: here.y - near - height, width, height }],
      ["below", { x: here.x - width / 2, y: here.y + near, width, height }],
      ["right", { x: here.x + near, y: here.y - height / 2, width, height }],
      ["left", { x: here.x - near - width, y: here.y - height / 2, width, height }],
      ["upper-left", { x: here.x - 3 - far - width, y: here.y - slant - height, width, height }],
      ["upper-right", { x: here.x + 3 + far, y: here.y - slant - height, width, height }],
      ["lower-left", { x: here.x - 3 - far - width, y: here.y + slant, width, height }],
      ["lower-right", { x: here.x + 3 + far, y: here.y + slant, width, height }],
    );
  }
  const markers = points.flatMap((point, k) => (k === i || point.value === null ? [] : [{ x: point.x - 7, y: point.y - 7, width: 14, height: 14 }]));
  const penalty = (rect: Rect): number => {
    let sum = 0;
    if (rect.y < area.y || rect.y + rect.height > area.y + area.height) sum += 100;
    if (rect.x < area.x || rect.x + rect.width > area.x + area.width) sum += 100;
    sum += 100 * placed.filter((other) => overlapping(other, rect)).length;
    sum += 20 * markers.filter((marker) => overlapping(marker, rect)).length;
    sum += 40 * lines.filter((y) => nearLine(rect, y)).length;
    const guard = { x: rect.x - 5, y: rect.y - 5, width: rect.width + 10, height: rect.height + 10 };
    for (let k = 0; k + 1 < points.length; k++) {
      const a = points[k] as Place;
      const b = points[k + 1] as Place;
      if (a.value !== null && b.value !== null && segmentHitsRect(a.x, a.y, b.x, b.y, guard)) sum += 10;
    }
    return sum;
  };
  let best = spots[0] as [Side, Rect];
  let least = penalty(best[1]);
  for (const spot of spots.slice(1)) {
    const cost = penalty(spot[1]);
    if (cost < least) {
      best = spot;
      least = cost;
    }
  }
  return { place: best[0], rect: best[1] };
}

function failedPlace(area: Rect, lines: readonly number[], count: number): { glyphY: number; errorTop: number; carriedTop: number; rect: Rect } {
  const height = BOX.glyph + 4 + count * TR_TEXT.error.line + 3 + TR_TEXT.carried.line;
  const barriers = [...new Set([area.y, area.y + area.height, ...lines.filter((y) => y > area.y && y < area.y + area.height)])].sort((a, b) => a - b);
  const bands: { top: number; bottom: number }[] = [];
  for (let k = 0; k + 1 < barriers.length; k++) bands.push({ top: (barriers[k] as number) + 4, bottom: (barriers[k + 1] as number) - 4 });
  const middle = area.y + area.height / 2;
  const fitting = bands.filter((band) => band.bottom - band.top >= height);
  const pick = fitting.length > 0 ? fitting.reduce((best, band) => (Math.abs((band.top + band.bottom) / 2 - middle) < Math.abs((best.top + best.bottom) / 2 - middle) ? band : best)) : bands.reduce((best, band) => (band.bottom - band.top > best.bottom - best.top ? band : best));
  const top = Math.max(area.y, Math.min(area.y + area.height - height, (pick.top + pick.bottom) / 2 - height / 2));
  return { glyphY: top + BOX.glyph / 2, errorTop: top + BOX.glyph + 4, carriedTop: top + BOX.glyph + 4 + count * TR_TEXT.error.line + 3, rect: { x: 0, y: top, width: 0, height } };
}

export function computeTrLayout(model: TrModel, measure: Measure, axis: Axis): TrLayout {
  const scene = model.scene;
  const unit = model.unit;
  const n = model.iterations.length;
  const better = scene.better;
  const valueTexts = model.iterations.map((iteration) => (iteration.value === undefined ? null : valueText(iteration.value, unit)));
  const railTexts = model.rails.flatMap((rail) => model.variants(rail.id, "label").map((label) => railText(label, better, rail.value, unit)));
  const badges = model.iterations.flatMap((iteration) => model.variants(iteration.id, "badge"));
  const labels = model.iterations.flatMap((iteration) => model.variants(iteration.id, "label"));
  const failing = model.failing;
  prefetch(measure, [...valueTexts.flatMap((text) => (text === null ? [] : [[text, TR_TEXT.value] as const])), ...labels.map((text) => [text, TR_TEXT.axisLabel] as const), ...railTexts.map((text) => [text, TR_TEXT.rail] as const)]);
  const pad = BOX.pad;
  const fixed = sizing(measure);
  const badgeNeed = Math.max(0, ...badges.map((text) => Math.max(fixed.width(text, TEXT.badge) + pad, badgeWidthFor(text, fixed) + 4)));
  const need = [
    BOX.column,
    widest(valueTexts.flatMap((text) => (text === null ? [] : [text])), TR_TEXT.value, fixed) + pad,
    widest(labels, TR_TEXT.axisLabel, fixed) + pad,
    badgeNeed,
    widest([scene.standing.in, scene.standing.out], TR_TEXT.standing, fixed) + pad,
    failing ? fixed.width("standing reset", TR_TEXT.carried) + pad : 0,
  ];
  const natural = Math.max(...need);
  const areaWidth = Math.max(n * natural, BOX.areaWidth);
  const columnWidth = areaWidth / n;
  const tickColumn = Math.max(widest(tickTexts(axis, unit), TR_TEXT.tick, fixed) + pad, fixed.width("standing", TR_TEXT.standingWord) + pad);
  const railBadge = new Map(model.rails.map((rail) => [rail.id, Math.max(0, ...model.variants(rail.id, "badge").map((text) => badgeWidthFor(text, fixed)))] as const));
  const railWidth = new Map(model.rails.map((rail) => [rail.id, widest(model.variants(rail.id, "label").map((label) => railText(label, better, rail.value, unit)), TR_TEXT.rail, measure)] as const));
  const railNeed = Math.max(0, ...model.rails.map((rail) => widest(model.variants(rail.id, "label").map((label) => railText(label, better, rail.value, unit)), TR_TEXT.rail, fixed) + ((railBadge.get(rail.id) as number) > 0 ? BOX.badgeGap + (railBadge.get(rail.id) as number) : 0)));
  const railColumn = BOX.railGap + railNeed + pad;
  const areaX = pad + tickColumn;
  const wrapWidth = columnWidth - pad;
  const errorLines = model.iterations.map((iteration) => (iteration.failed === undefined ? [] : wrap(iteration.failed, TR_TEXT.error, wrapWidth, measure)));
  const holds = Math.floor(BOX.area / BOX.textLine);
  const extra = Math.max(0, ...errorLines.map((lines) => lines.length - holds)) * BOX.textLine;
  const areaHeight = BOX.area + extra;
  const ghostSub = model.ghosts.map((ghost) => model.variants(ghost.id, "sublabel").length > 0);
  const ghostWidth = model.ghosts.map((ghost) => BOX.ghostPad + Math.max(widest(model.variants(ghost.id, "label"), TR_TEXT.ghost, fixed), widest(model.variants(ghost.id, "sublabel"), TR_TEXT.ghost, fixed), fixed.width("otherwise", TR_TEXT.ghostWord)));
  const centreOf = (index: number) => areaX + (index + 0.5) * columnWidth;
  const ghostIndex = model.ghosts.map((ghost) => Math.max(0, model.positionOf(ghost.of)));
  const baseWidth = pad + tickColumn + areaWidth + railColumn + pad;
  const ghostX = model.ghosts.map((_, k) => Math.max(pad, Math.min(baseWidth - pad - (ghostWidth[k] as number), centreOf(ghostIndex[k] as number) - (ghostWidth[k] as number) / 2)));
  const ghostLines = assignLines(model.ghosts.map((_, k) => ({ left: ghostX[k] as number, right: (ghostX[k] as number) + (ghostWidth[k] as number) })));
  const lineCount = ghostLines.length === 0 ? 0 : Math.max(...ghostLines) + 1;
  const ghostHeight = (k: number) => BOX.textLine * (ghostSub[k] ? 3 : 2) + BOX.ghostPad;
  const lineHeights = Array.from({ length: lineCount }, (_, line) => Math.max(...model.ghosts.flatMap((_, k) => (ghostLines[k] === line ? [ghostHeight(k)] : []))));
  const badgeRow = badges.length > 0;
  let y = pad;
  const yLabel = { x: areaX, y: y + BOX.yRow / 2 };
  y += BOX.yRow;
  const lineTops: number[] = [];
  for (const height of lineHeights) {
    lineTops.push(y);
    y += height + BOX.ghostGap;
  }
  const badgeTop = y;
  if (badgeRow) y += BOX.badgeRow;
  const area: Rect = { x: areaX, y, width: areaWidth, height: areaHeight };
  y += areaHeight + BOX.bandGap;
  const bandTop = y;
  y += BOX.band;
  const labelTop = y;
  y += BOX.labelRow;
  const cursorTop = y;
  y += BOX.cursorRow;
  const xLabel = scene.x ? { x: areaX + areaWidth / 2, y: y + BOX.xRow / 2 } : null;
  if (scene.x) y += BOX.xRow;
  y += pad;
  const railY = new Map(model.rails.map((rail) => [rail.id, valueY(area, axis, rail.value)] as const));
  const lines = [...railY.values(), valueY(area, axis, 0)];
  const places: Place[] = model.iterations.map((iteration, i) => ({ x: centreOf(i), y: iteration.value === undefined ? 0 : valueY(area, axis, iteration.value), value: iteration.value ?? null }));
  const columns = new Map<string, ColumnBox>();
  const failedPlaces = model.iterations.map((iteration, i) => (iteration.failed === undefined ? null : failedPlace(area, lines, (errorLines[i] as string[]).length)));
  const placedLabels: Rect[] = failedPlaces.flatMap((place, i) => {
    if (!place) return [];
    const wide = Math.max(BOX.glyph, widest(errorLines[i] as string[], TR_TEXT.error, measure), measure.width("standing reset", TR_TEXT.carried)) + 12;
    return [{ x: centreOf(i) - wide / 2, y: place.rect.y, width: wide, height: place.rect.height }];
  });
  const top = badgeRow ? badgeTop : area.y;
  model.iterations.forEach((iteration, i) => {
    const x = areaX + i * columnWidth;
    const here = places[i] as Place;
    const text = valueTexts[i] ?? null;
    let value: ColumnBox["value"] = null;
    if (text !== null) {
      const side = labelSide(area, lines, places, i, measure.width(text, TR_TEXT.value) + 4, placedLabels);
      placedLabels.push(side.rect);
      value = { text, place: side.place, rect: side.rect };
    }
    let failed: ColumnBox["failed"] = null;
    const place = failedPlaces[i];
    if (place) {
      failed = { glyphY: place.glyphY, errorTop: place.errorTop, lines: errorLines[i] as string[], carriedTop: place.carriedTop, rect: { x: x + 2, y: place.rect.y, width: columnWidth - 4, height: place.rect.height } };
    }
    columns.set(iteration.id, {
      id: iteration.id,
      index: i,
      x,
      width: columnWidth,
      centre: here.x,
      rect: { x, y: top, width: columnWidth, height: labelTop + BOX.labelRow - top },
      point: text === null ? null : { x: here.x, y: here.y },
      value,
      failed,
      band: { x, y: bandTop, width: columnWidth, height: BOX.band },
      labelRow: { x, y: labelTop, width: columnWidth, height: BOX.labelRow },
      labelY: labelTop + 7.5,
      badgeY: badgeTop + BOX.badgeRow / 2,
    });
  });
  const labelX = areaX + areaWidth + BOX.railGap;
  const sorted = [...model.rails].sort((a, b) => (railY.get(a.id) as number) - (railY.get(b.id) as number));
  const rails = new Map<string, RailBox>();
  let last = -Infinity;
  for (const rail of sorted) {
    const at = railY.get(rail.id) as number;
    const labelY = Math.max(at, last + Math.max(TR_TEXT.rail.line, (railBadge.get(rail.id) as number) > 0 ? BADGE.height + 2 : 0));
    last = labelY;
    const width = railWidth.get(rail.id) as number;
    rails.set(rail.id, { id: rail.id, y: at, labelY, labelX, text: railText(rail.label, better, rail.value, unit), width });
  }
  const ghosts = new Map<string, GhostBox>();
  let farRight = baseWidth;
  model.ghosts.forEach((ghost, k) => {
    const width = ghostWidth[k] as number;
    const x = ghostX[k] as number;
    farRight = Math.max(farRight, x + width + pad);
    ghosts.set(ghost.id, { id: ghost.id, rect: { x, y: lineTops[ghostLines[k] as number] as number, width, height: ghostHeight(k) }, line: ghostLines[k] as number, sub: ghostSub[k] as boolean, centre: centreOf(ghostIndex[k] as number) });
  });
  const ticks = axis.ticks.map((tick, i) => {
    const text = i === axis.ticks.length - 1 ? withUnit(tick.text, unit) : tick.text;
    const ty = valueY(area, axis, tick.value);
    const w = measure.width(text, TR_TEXT.tick);
    return { y: ty, text, rect: { x: areaX - BOX.tickGap - 2 - w, y: ty - TR_TEXT.tick.line / 2, width: w + 4, height: TR_TEXT.tick.line } };
  });
  const width = Math.max(baseWidth, farRight) + (model.hasCallouts() ? BOX.callout : 0);
  return {
    bounds: { x: 0, y: 0, width, height: y },
    axis,
    area,
    columnWidth,
    columns,
    rails,
    ghosts,
    yLabel,
    xLabel,
    standingWord: { x: areaX - BOX.tickGap - 1, y: bandTop + BOX.band / 2 },
    bandTop,
    labelTop,
    cursor: { y: cursorTop + BOX.cursorRow / 2, startX: areaX - 2 * BOX.cursor.half },
    ticks,
    tickRects: ticks.map((tick) => tick.rect),
    badgeRow,
    head: { x: 0, y: 0, width, height: area.y },
  };
}

