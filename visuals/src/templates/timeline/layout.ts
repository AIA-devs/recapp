import { PICTURE } from "../../core/picture.js";
import type { FontSpec, Measure, Rect } from "../../core/template.js";
import { badgeWidthFor } from "../../render/facts.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { titleInset } from "../../render/hud-layout.js";
import { prefetch } from "../../render/measure.js";
import { EST } from "./budget.js";
import { assignLines, lineCount, type Extent } from "./lines.js";
import type { TimelineModel } from "./model.js";
import { durationText } from "./numbers.js";

export const U = 13;

export const TL_TEXT = {
  lane: TEXT.label,
  sub: TEXT.sublabel,
  span: { size: 13, weight: 500, family: "sans", line: 17 },
  duration: { size: 12, weight: 400, family: "mono", line: 15 },
  tick: { size: 12, weight: 400, family: "mono", line: 15 },
  tab: { size: 12, weight: 600, family: "mono", line: 15 },
  group: TEXT.groupLabel,
} as const satisfies Record<string, TextStyle>;

export const BOX = {
  pad: EST.pad * U,
  gap: EST.pad * U,
  line: EST.line * U,
  band: EST.bar * U,
  lanePad: (EST.pad / 2) * U,
  header: EST.header * U,
  tab: EST.tab * U,
  tickRow: EST.line * U,
  axis: EST.axis * U,
  bar: 14,
  barMin: 4,
  diamond: 14,
  textGap: 8,
  sep: 8,
  glyph: 13.5,
  glyphGap: 4,
  badgeGap: 6,
  markX: 0.5 * U,
  labelX: 1.4 * U,
  labelEnd: 1.0 * U,
  frameInset: 0.5 * EST.pad * U,
  frameGap: 2,
  frameRadius: 12,
  titleX: 14,
  tabHeight: 16,
  tabPadX: 6,
  tabLift: 4.8,
  tabClear: 15,
  overhang: 6,
  minAxis: 24 * 13,
  under: 13,
  subGap: 8,
} as const;

export const PORTRAIT = { pad: 0.6 * 13, frameInset: 0.3 * 13, markX: 7.5, x0: 22, textReach: 4 } as const;

export const REFERENCE_ASPECT = 16 / 9;
const ASPECT_STEP = 1.25;
const MAX_STRETCH = 4;

export function layoutAspect(aspect: number): number {
  const k = Math.round(Math.log(Math.max(0.05, aspect) / REFERENCE_ASPECT) / Math.log(ASPECT_STEP));
  return REFERENCE_ASPECT * ASPECT_STEP ** Math.max(-8, Math.min(8, k));
}

export interface LaneBox {
  id: string;
  group: string | null;
  top: number;
  height: number;
  lines: number;
  barY: number;
  bandTop: number;
  labelY: number;
  subY: number;
  row: Rect;
}

export interface GroupBox {
  id: string;
  rect: Rect;
  titleY: number;
}

export interface TextBox {
  id: string;
  lane: string | null;
  line: number;
  y: number;
  width: number;
  extent: Extent;
}

export interface TickBox {
  x: number;
  label: string;
  value: number;
  labelX: number;
  anchor: "start" | "middle" | "end";
}

export interface Block {
  top: number;
  bottom: number;
  group: string | null;
}

export interface TimelineLayout {
  bounds: Rect;
  portrait: boolean;
  x0: number;
  length: number;
  end: number;
  axisY: number;
  tickY: number;
  tabY: number;
  tabBottom: number;
  hasNow: boolean;
  markX: number;
  labelX: number;
  labelWidth: number;
  frameLeft: number;
  frameRight: number;
  textLeft: number;
  textRight: number;
  bottom: number;
  groups: Map<string, GroupBox>;
  lanes: Map<string, LaneBox>;
  texts: Map<string, TextBox>;
  ticks: TickBox[];
  blocks: Block[];
}

export function xAt(layout: Pick<TimelineLayout, "x0" | "length" | "end">, t: number): number {
  return layout.x0 + (t / layout.end) * layout.length;
}

export interface SpanTextParts {
  label: string | null;
  duration: string;
  badge: string | null;
  marked: boolean;
}

export function spanTextWidth(parts: SpanTextParts, measure: Measure): number {
  const label = parts.label === null ? 0 : measure.width(parts.label, TL_TEXT.span);
  const duration = measure.width(parts.duration, TL_TEXT.duration);
  const badge = parts.badge === null ? 0 : BOX.badgeGap + badgeWidthFor(parts.badge, measure);
  return (parts.marked ? BOX.glyph + BOX.glyphGap : 0) + label + BOX.sep + duration + badge;
}

export function barRange(layout: Pick<TimelineLayout, "x0" | "length" | "end">, start: number, end: number): { left: number; right: number } {
  const left = xAt(layout, start);
  return { left, right: Math.max(xAt(layout, end), left + BOX.barMin) };
}

export function placeText(centre: number, width: number, left: number, right: number): number {
  return Math.max(left, Math.min(right - width, centre - width / 2));
}

function maxWidth(texts: readonly string[], font: FontSpec, measure: Measure): number {
  return Math.max(0, ...texts.map((text) => measure.width(text, font)));
}

interface Texts {
  span: Map<string, number>;
  event: Map<string, number>;
}

function textWidths(model: TimelineModel, measure: Measure): Texts {
  const span = new Map<string, number>();
  const event = new Map<string, number>();
  for (const id of model.spans) {
    const durations = model.spanTimes(id).map((time) => durationText(time.start, time.end, model.unit));
    const badges = model.variants(id, "badge");
    const labels = model.variants(id, "label");
    const width = (model.marked(id) ? BOX.glyph + BOX.glyphGap : 0) + maxWidth(labels, TL_TEXT.span, measure) + BOX.sep + maxWidth(durations, TL_TEXT.duration, measure) + (badges.length > 0 ? BOX.badgeGap + Math.max(...badges.map((badge) => badgeWidthFor(badge, measure))) : 0);
    span.set(id, width);
  }
  for (const id of model.events) event.set(id, maxWidth(model.variants(id, "label"), TL_TEXT.span, measure));
  return { span, event };
}

function labelColumn(model: TimelineModel, measure: Measure): number {
  let widest = 0;
  for (const lane of model.lanes) {
    const label = maxWidth(model.variants(lane, "label"), TL_TEXT.lane, measure);
    const badges = model.variants(lane, "badge");
    const badge = badges.length > 0 ? BOX.badgeGap + Math.max(...badges.map((b) => badgeWidthFor(b, measure))) : 0;
    widest = Math.max(widest, label + badge, maxWidth(model.variants(lane, "sublabel"), TL_TEXT.sub, measure));
  }
  return BOX.labelX + widest + BOX.labelEnd;
}

export function tabRow(hasNow: boolean, global: boolean): { height: number; lift: number } {
  if (!hasNow) return { height: 0, lift: 0 };
  return global ? { height: Math.max(BOX.tab, BOX.tabHeight + BOX.tabClear), lift: BOX.tabClear } : { height: BOX.tab, lift: BOX.tabLift };
}

interface Frame {
  model: TimelineModel;
  measure: Measure;
  texts: Texts;
  portrait: boolean;
  labelWidth: number;
  labelLine: number;
  lastHalf: number;
  tickOverhang: number;
  minLength: number;
  hasNow: boolean;
  under: number;
  end: number;
}

type Horizontal = Pick<TimelineLayout, "x0" | "length" | "end" | "textLeft" | "textRight">;

function placesOf(frame: Frame, layout: Horizontal, id: string, width: number): Extent {
  const model = frame.model;
  const centres: number[] = [];
  if (model.typeOf(id) === "span") {
    for (const time of model.spanTimes(id)) {
      const bar = barRange(layout, time.start, time.end);
      centres.push((bar.left + bar.right) / 2);
    }
  } else {
    for (const time of model.eventTimes(id)) centres.push(xAt(layout, time));
  }
  let left = Infinity;
  let right = -Infinity;
  for (const centre of centres) {
    const x = placeText(centre, width, layout.textLeft, layout.textRight);
    left = Math.min(left, x);
    right = Math.max(right, x + width);
  }
  return centres.length > 0 ? { left, right } : { left: 0, right: 0 };
}

function laneTexts(frame: Frame, lane: string | null): string[] {
  return [...(lane === null ? [] : frame.model.spansOf(lane)), ...frame.model.eventsOf(lane)];
}

function assign(frame: Frame, layout: Horizontal, lane: string | null): { ids: string[]; extents: Extent[]; lines: number[] } {
  const ids = laneTexts(frame, lane);
  const extents = ids.map((id) => placesOf(frame, layout, id, (frame.model.typeOf(id) === "span" ? frame.texts.span.get(id) : frame.texts.event.get(id)) ?? 0));
  return { ids, extents, lines: assignLines(extents, BOX.textGap) };
}

function axisStart(frame: Frame): number {
  return frame.portrait ? PORTRAIT.x0 : BOX.pad + frame.labelWidth + BOX.gap;
}

export function shrunk(length: number): boolean {
  return length < BOX.axis - 0.5;
}

function rightRoom(frame: Frame, length: number): number {
  const pad = frame.portrait ? PORTRAIT.pad : BOX.pad;
  return Math.max(pad, (shrunk(length) ? frame.lastHalf : frame.tickOverhang) + BOX.overhang);
}

function widthFor(frame: Frame, length: number): number {
  const x0 = axisStart(frame);
  return Math.max(x0 + length + rightRoom(frame, length), frame.portrait ? x0 + frame.labelLine + PORTRAIT.pad : 0);
}

function horizontal(frame: Frame, length: number): Horizontal {
  const x0 = axisStart(frame);
  const textLeft = frame.portrait ? x0 - PORTRAIT.textReach : x0 - BOX.gap / 2;
  return { x0, length, end: frame.end, textLeft, textRight: x0 + length + rightRoom(frame, length) - BOX.overhang };
}

function laneHeight(frame: Frame, lines: number): number {
  return BOX.lanePad * 2 + BOX.line * (lines + (frame.portrait ? 1 : 0)) + BOX.band;
}

function heightFor(frame: Frame, length: number): number {
  const h = horizontal(frame, length);
  let height = 2 * BOX.pad + BOX.tickRow + tabRow(frame.hasNow, frame.model.eventsOf(null).length > 0).height + BOX.line * lineCount(assign(frame, h, null).lines) + frame.under;
  for (const lane of frame.model.lanes) height += laneHeight(frame, lineCount(assign(frame, h, lane).lines));
  return height + BOX.header * frame.model.groups.length;
}

function chooseLength(frame: Frame, aspect: number): number {
  const top = titleInset(frame.model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), PICTURE.height * aspect, frame.measure);
  const target = (PICTURE.height * aspect - 2 * PICTURE.pad) / Math.max(1, PICTURE.height - 2 * PICTURE.pad - top);
  const ratio = (length: number) => widthFor(frame, length) / heightFor(frame, length);
  const base = ratio(BOX.axis);
  if (base > target) {
    const availW = PICTURE.height * aspect - 2 * PICTURE.pad;
    const zoom = (length: number) => Math.min(availW / widthFor(frame, length), (availW / target) / heightFor(frame, length), PICTURE.maxScale);
    let lo = Math.min(BOX.axis, frame.minLength);
    let hi = BOX.axis;
    if (ratio(lo) < target) {
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (ratio(mid) < target) lo = mid;
        else hi = mid;
      }
    }
    const best = ratio(lo) >= target || Math.abs(ratio(lo) - target) <= Math.abs(ratio(hi) - target) ? lo : hi;
    const cap = zoom(best);
    if (cap < PICTURE.maxScale) return best;
    let short = best;
    let long = BOX.axis;
    for (let i = 0; i < 24; i++) {
      const mid = (short + long) / 2;
      if (zoom(mid) >= cap * 0.999) short = mid;
      else long = mid;
    }
    return short;
  }
  let length = BOX.axis;
  const fixed = widthFor(frame, BOX.axis) - BOX.axis;
  if (base >= target) return length;
  for (let i = 0; i < 4; i++) length = Math.min(BOX.axis * MAX_STRETCH, Math.max(BOX.axis, target * heightFor(frame, length) - fixed));
  return length;
}

function* allTexts(model: TimelineModel): Generator<readonly [string, FontSpec]> {
  for (const id of model.lanes) {
    for (const text of model.variants(id, "label")) yield [text, TL_TEXT.lane];
    for (const text of model.variants(id, "sublabel")) yield [text, TL_TEXT.sub];
  }
  for (const id of [...model.spans, ...model.events]) for (const text of model.variants(id, "label")) yield [text, TL_TEXT.span];
  for (const id of model.spans) for (const time of model.spanTimes(id)) yield [durationText(time.start, time.end, model.unit), TL_TEXT.duration];
  for (const label of model.axis.labels) yield [label, TL_TEXT.tick];
  for (const id of model.groups) for (const text of model.variants(id, "label")) yield [text, TL_TEXT.group];
}

function labelLine(model: TimelineModel, measure: Measure): number {
  let widest = 0;
  for (const lane of model.lanes) {
    const badges = model.variants(lane, "badge");
    const badge = badges.length > 0 ? BOX.badgeGap + Math.max(...badges.map((b) => badgeWidthFor(b, measure))) : 0;
    const sub = maxWidth(model.variants(lane, "sublabel"), TL_TEXT.sub, measure);
    widest = Math.max(widest, maxWidth(model.variants(lane, "label"), TL_TEXT.lane, measure) + badge + (sub > 0 ? BOX.subGap + sub : 0));
  }
  return widest;
}

function tickNumber(model: TimelineModel, label: string, last: boolean): string {
  return last && model.clock === null ? (label.split(" ")[0] ?? "") : label;
}

function frameFor(model: TimelineModel, measure: Measure, portrait: boolean): Frame {
  const axis = model.axis;
  const labels = axis.labels;
  const lastLabel = labels[labels.length - 1] ?? "";
  const lastNumber = tickNumber(model, lastLabel, true);
  const numbers = labels.map((label, i) => measure.width(tickNumber(model, label, i === labels.length - 1), TL_TEXT.tick));
  const intervals = Math.max(1, labels.length - 1);
  return {
    model,
    measure,
    texts: textWidths(model, measure),
    portrait,
    labelWidth: portrait ? 0 : labelColumn(model, measure),
    labelLine: portrait ? labelLine(model, measure) : 0,
    lastHalf: measure.width(lastNumber, TL_TEXT.tick) / 2,
    tickOverhang: measure.width(lastLabel, TL_TEXT.tick) - measure.width(lastNumber, TL_TEXT.tick) / 2,
    minLength: Math.max(BOX.minAxis, intervals * (Math.max(0, ...numbers) + U)),
    hasNow: model.everNow(),
    under: model.eventsOf(null).length > 0 ? BOX.under : 0,
    end: axis.end,
  };
}

function tickBoxes(frame: Frame, h: Horizontal): TickBox[] {
  const axis = frame.model.axis;
  const short = shrunk(h.length);
  return axis.ticks.map((value, i): TickBox => {
    const x = xAt(h, value);
    const label = axis.labels[i] ?? "";
    const last = i === axis.ticks.length - 1;
    if (!last || frame.model.clock !== null) return { value, x, label, labelX: x, anchor: "middle" };
    const half = frame.measure.width(tickNumber(frame.model, label, true), TL_TEXT.tick) / 2;
    return short ? { value, x, label, labelX: x + half, anchor: "end" } : { value, x, label, labelX: x - half, anchor: "start" };
  });
}

export function computeTimelineLayout(model: TimelineModel, measure: Measure, aspect: number, portrait = aspect < 1): TimelineLayout {
  prefetch(measure, allTexts(model));
  const frame = frameFor(model, measure, portrait);
  const hasNow = frame.hasNow;
  const length = chooseLength(frame, layoutAspect(aspect));
  const h = horizontal(frame, length);
  const width = widthFor(frame, length);
  const frameLeft = portrait ? PORTRAIT.frameInset : BOX.frameInset;
  const frameRight = width - frameLeft;
  const texts = new Map<string, TextBox>();
  const global = assign(frame, h, null);
  const globalLines = lineCount(global.lines);
  const tickY = BOX.pad + BOX.tickRow / 2;
  const tabY = BOX.pad + BOX.tickRow + BOX.line * globalLines;
  const tab = tabRow(hasNow, global.ids.length > 0);
  const axisY = tabY + tab.height;
  global.ids.forEach((id, i) => {
    const line = global.lines[i] ?? 0;
    texts.set(id, { id, lane: null, line, y: tabY - (line + 0.5) * BOX.line, width: frame.texts.event.get(id) ?? 0, extent: global.extents[i] ?? { left: 0, right: 0 } });
  });
  const lanes = new Map<string, LaneBox>();
  const groups = new Map<string, GroupBox>();
  const blocks: Block[] = [];
  const block = (top: number, bottom: number, group: string | null) => {
    if (bottom <= top) return;
    const last = blocks[blocks.length - 1];
    if (last && last.group === null && group === null && Math.abs(last.bottom - top) < 0.01) last.bottom = bottom;
    else blocks.push({ top, bottom, group });
  };
  block(axisY, axisY + frame.under, null);
  let y = axisY + frame.under;
  let open: { id: string; top: number } | null = null;
  const close = (bottom: number) => {
    if (!open) return;
    const top = open.top + BOX.frameGap;
    groups.set(open.id, { id: open.id, rect: { x: frameLeft, y: top, width: frameRight - frameLeft, height: bottom - BOX.frameGap - top }, titleY: top + (BOX.header - BOX.frameGap) / 2 });
    block(open.top, bottom, open.id);
    open = null;
  };
  for (const id of model.lanes) {
    const group = model.groupOf(id);
    if (open && open.id !== group) close(y);
    if (group !== null && !open && !groups.has(group)) {
      open = { id: group, top: y };
      y += BOX.header;
    }
    const placed = assign(frame, h, id);
    const lines = lineCount(placed.lines);
    const height = laneHeight(frame, lines);
    const bandTop = y + height - BOX.lanePad - BOX.band;
    const barY = bandTop + BOX.band / 2;
    placed.ids.forEach((text, i) => {
      const line = placed.lines[i] ?? 0;
      const width = (model.typeOf(text) === "span" ? frame.texts.span.get(text) : frame.texts.event.get(text)) ?? 0;
      texts.set(text, { id: text, lane: id, line, y: bandTop - (line + 0.5) * BOX.line, width, extent: placed.extents[i] ?? { left: 0, right: 0 } });
    });
    let labelY: number;
    let subY: number;
    if (portrait) {
      labelY = y + BOX.lanePad + BOX.line / 2;
      subY = labelY;
    } else {
      const hasSub = model.variants(id, "sublabel").length > 0;
      const stack = TL_TEXT.lane.line + (hasSub ? TL_TEXT.sub.line : 0);
      const stackTop = Math.max(y + 3, Math.min(y + height - 3 - stack, barY - TL_TEXT.lane.line / 2));
      labelY = stackTop + TL_TEXT.lane.line / 2;
      subY = stackTop + TL_TEXT.lane.line + TL_TEXT.sub.line / 2;
    }
    const inset = group !== null ? 1 : 0;
    lanes.set(id, { id, group, top: y, height, lines, barY, bandTop, labelY, subY, row: { x: frameLeft + inset, y, width: frameRight - frameLeft - 2 * inset, height } });
    if (group === null) block(y, y + height, null);
    y += height;
  }
  close(y);
  for (const id of model.groups) {
    if (groups.has(id)) continue;
    groups.set(id, { id, rect: { x: frameLeft, y: y + BOX.frameGap, width: frameRight - frameLeft, height: BOX.header - 2 * BOX.frameGap }, titleY: y + BOX.header / 2 });
    block(y, y + BOX.header, id);
    y += BOX.header;
  }
  const bottom = Math.max(axisY, y);
  return {
    bounds: { x: 0, y: 0, width, height: bottom + BOX.pad },
    portrait,
    ...h,
    axisY,
    tickY,
    tabY,
    tabBottom: axisY - tab.lift,
    hasNow,
    markX: portrait ? frameLeft + PORTRAIT.markX : BOX.pad + BOX.markX,
    labelX: portrait ? h.x0 : BOX.pad + BOX.labelX,
    labelWidth: frame.labelWidth,
    frameLeft,
    frameRight,
    bottom,
    groups,
    lanes,
    texts,
    ticks: tickBoxes(frame, h),
    blocks,
  };
}
