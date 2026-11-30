import { PICTURE } from "../../core/picture.js";
import type { FontSpec, Measure, Rect } from "../../core/template.js";
import { badgeWidthFor } from "../../render/facts.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { titleInset } from "../../render/hud-layout.js";
import { prefetch } from "../../render/measure.js";
import { EST } from "./budget.js";
import { assignLines, lineCount, type Extent } from "./lines.js";
import type { TimelineModel } from "./model.js";
import { durationText, nowTabText } from "./numbers.js";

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
} as const;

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
}

export interface TimelineLayout {
  bounds: Rect;
  x0: number;
  length: number;
  end: number;
  axisY: number;
  tickY: number;
  tabY: number;
  tabBottom: number;
  hasNow: boolean;
  labelLeft: number;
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

export function tabTexts(model: TimelineModel): string[] {
  const out = new Set<string>();
  const nows = model.lastings.map((lasting) => lasting.now);
  for (let i = 1; i < nows.length; i++) {
    const a = nows[i - 1];
    const b = nows[i];
    if (b === null || b === undefined) continue;
    out.add(nowTabText(b, model.unit, model.clock, null));
    if (a === null || a === undefined || a === b) continue;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    for (let k = 0; k <= 16; k++) out.add(nowTabText(lo + ((hi - lo) * k) / 16, model.unit, model.clock, [a, b]));
  }
  return [...out];
}

export function tabRow(hasNow: boolean, global: boolean): { height: number; lift: number } {
  if (!hasNow) return { height: 0, lift: 0 };
  return global ? { height: Math.max(BOX.tab, BOX.tabHeight + BOX.tabClear), lift: BOX.tabClear } : { height: BOX.tab, lift: BOX.tabLift };
}

interface Frame {
  model: TimelineModel;
  measure: Measure;
  texts: Texts;
  labelWidth: number;
  rightRoom: number;
  hasNow: boolean;
  end: number;
}

function placesOf(frame: Frame, layout: Pick<TimelineLayout, "x0" | "length" | "end" | "textLeft" | "textRight">, id: string, width: number): Extent {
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

function assign(frame: Frame, layout: Pick<TimelineLayout, "x0" | "length" | "end" | "textLeft" | "textRight">, lane: string | null): { ids: string[]; extents: Extent[]; lines: number[] } {
  const ids = laneTexts(frame, lane);
  const extents = ids.map((id) => placesOf(frame, layout, id, (frame.model.typeOf(id) === "span" ? frame.texts.span.get(id) : frame.texts.event.get(id)) ?? 0));
  return { ids, extents, lines: assignLines(extents, BOX.textGap) };
}

function horizontal(frame: Frame, length: number): Pick<TimelineLayout, "x0" | "length" | "end" | "textLeft" | "textRight"> {
  const x0 = BOX.pad + frame.labelWidth + BOX.gap;
  return { x0, length, end: frame.end, textLeft: x0 - BOX.gap / 2, textRight: x0 + length + frame.rightRoom - BOX.overhang };
}

function heightFor(frame: Frame, length: number): number {
  const h = horizontal(frame, length);
  let height = 2 * BOX.pad + BOX.tickRow + tabRow(frame.hasNow, frame.model.eventsOf(null).length > 0).height + BOX.line * lineCount(assign(frame, h, null).lines);
  for (const lane of frame.model.lanes) height += BOX.line * lineCount(assign(frame, h, lane).lines) + BOX.band + 2 * BOX.lanePad;
  return height + BOX.header * frame.model.groups.length;
}

function chooseLength(frame: Frame, aspect: number): number {
  const top = titleInset(frame.model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), PICTURE.height * aspect, frame.measure);
  const target = (PICTURE.height * aspect - 2 * PICTURE.pad) / Math.max(1, PICTURE.height - 2 * PICTURE.pad - top);
  const fixed = BOX.pad + frame.labelWidth + BOX.gap + frame.rightRoom;
  let length = BOX.axis;
  if ((fixed + length) / heightFor(frame, length) >= target) return length;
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

export function computeTimelineLayout(model: TimelineModel, measure: Measure, aspect: number): TimelineLayout {
  prefetch(measure, allTexts(model));
  const axis = model.axis;
  const hasNow = model.everNow();
  const lastLabel = axis.labels[axis.labels.length - 1] ?? "";
  const lastNumber = model.clock !== null ? lastLabel : lastLabel.split(" ")[0] ?? "";
  const tickOverhang = measure.width(lastLabel, TL_TEXT.tick) - measure.width(lastNumber, TL_TEXT.tick) / 2;
  const tabHalf = hasNow ? maxWidth(tabTexts(model), TL_TEXT.tab, measure) / 2 + BOX.tabPadX : 0;
  const frame: Frame = {
    model,
    measure,
    texts: textWidths(model, measure),
    labelWidth: labelColumn(model, measure),
    rightRoom: Math.max(BOX.pad, tickOverhang + BOX.overhang, tabHalf + BOX.overhang),
    hasNow,
    end: axis.end,
  };
  const length = chooseLength(frame, layoutAspect(aspect));
  const h = horizontal(frame, length);
  const width = h.x0 + length + frame.rightRoom;
  const frameLeft = BOX.frameInset;
  const frameRight = width - BOX.frameInset;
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
  let y = axisY;
  let open: { id: string; top: number } | null = null;
  const close = (bottom: number) => {
    if (!open) return;
    const top = open.top + BOX.frameGap;
    groups.set(open.id, { id: open.id, rect: { x: frameLeft, y: top, width: frameRight - frameLeft, height: bottom - BOX.frameGap - top }, titleY: top + (BOX.header - BOX.frameGap) / 2 });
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
    const height = BOX.lanePad * 2 + BOX.line * lines + BOX.band;
    const bandTop = y + BOX.lanePad + BOX.line * lines;
    const barY = bandTop + BOX.band / 2;
    placed.ids.forEach((text, i) => {
      const line = placed.lines[i] ?? 0;
      const width = (model.typeOf(text) === "span" ? frame.texts.span.get(text) : frame.texts.event.get(text)) ?? 0;
      texts.set(text, { id: text, lane: id, line, y: bandTop - (line + 0.5) * BOX.line, width, extent: placed.extents[i] ?? { left: 0, right: 0 } });
    });
    const hasSub = model.variants(id, "sublabel").length > 0;
    const block = TL_TEXT.lane.line + (hasSub ? TL_TEXT.sub.line : 0);
    const blockTop = Math.max(y + 3, Math.min(y + height - 3 - block, barY - TL_TEXT.lane.line / 2));
    const inset = group !== null ? 1 : 0;
    lanes.set(id, { id, group, top: y, height, lines, barY, bandTop, labelY: blockTop + TL_TEXT.lane.line / 2, subY: blockTop + TL_TEXT.lane.line + TL_TEXT.sub.line / 2, row: { x: frameLeft + inset, y, width: frameRight - frameLeft - 2 * inset, height } });
    y += height;
  }
  close(y);
  for (const id of model.groups) {
    if (groups.has(id)) continue;
    groups.set(id, { id, rect: { x: frameLeft, y: y + BOX.frameGap, width: frameRight - frameLeft, height: BOX.header - 2 * BOX.frameGap }, titleY: y + BOX.header / 2 });
    y += BOX.header;
  }
  const ticks = axis.ticks.map((value, i) => ({ value, x: xAt(h, value), label: axis.labels[i] ?? "" }));
  const bottom = Math.max(axisY, y);
  return {
    bounds: { x: 0, y: 0, width, height: bottom + BOX.pad },
    ...h,
    axisY,
    tickY,
    tabY,
    tabBottom: axisY - tab.lift,
    hasNow,
    labelLeft: BOX.pad,
    labelWidth: frame.labelWidth,
    frameLeft,
    frameRight,
    bottom,
    groups,
    lanes,
    texts,
    ticks,
  };
}
