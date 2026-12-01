import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { textUnits } from "../table/estimate.js";
import { assignLines, chars, lineCount, type Extent } from "./lines.js";
import { TimelineModel } from "./model.js";
import { durationText } from "./numbers.js";
import type { TimelineScene } from "./types.js";

export const EST = {
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  axis: 60,
  labelExtra: 2.4,
  bar: 1.6,
  header: 2.5,
  tab: 1.6,
  under: 1,
  edges: 2.4,
  pictureX: 6.2,
  pictureY: 6.0,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
} as const;

export interface TimelineEstimate {
  labelColumn: number;
  lanes: Map<string, { lines: number; height: number }>;
  globalLines: number;
  above: number;
  groups: number;
  width: number;
  height: number;
  titleRoom: number;
  pictureWidth: number;
  pictureHeight: number;
}

export function spanText(model: TimelineModel, id: string): string {
  const label = model.longest(id, "label") ?? "";
  let duration = "";
  for (const time of model.spanTimes(id)) {
    const text = durationText(time.start, time.end, model.unit);
    if (chars(text) > chars(duration)) duration = text;
  }
  const badge = model.longest(id, "badge");
  return `${label}  ${duration}${badge !== null ? ` ${badge}` : ""}`;
}

function estimatedExtent(centres: readonly number[], text: string, end: number): Extent {
  const width = textUnits(text, "ui") + EST.pad;
  const xs = centres.map((t) => (t / end) * EST.axis);
  return { left: Math.min(...xs) - width / 2, right: Math.max(...xs) + width / 2 };
}

function spanCentres(model: TimelineModel, id: string): number[] {
  return model.spanTimes(id).map((time) => (time.start + time.end) / 2);
}

export function laneLines(model: TimelineModel, lane: string | null, end: number): number {
  const texts: Extent[] = [];
  if (lane !== null) for (const id of model.spansOf(lane)) texts.push(estimatedExtent(spanCentres(model, id), spanText(model, id), end));
  for (const id of model.eventsOf(lane)) texts.push(estimatedExtent(model.eventTimes(id), model.longest(id, "label") ?? "", end));
  return lineCount(assignLines(texts));
}

export function labelColumnUnits(model: TimelineModel): number {
  let most = 0;
  for (const lane of model.lanes) {
    const badge = model.longest(lane, "badge");
    const label = textUnits(model.longest(lane, "label") ?? "", "semibold") + (badge !== null ? textUnits(` ${badge}`, "semibold") : 0);
    most = Math.max(most, label, textUnits(model.longest(lane, "sublabel") ?? "", "ui"));
  }
  return most;
}

export function estimateTimeline(model: TimelineModel): TimelineEstimate {
  const end = model.axis.end;
  const labelColumn = labelColumnUnits(model) + EST.labelExtra;
  const lanes = new Map<string, { lines: number; height: number }>();
  let laneHeights = 0;
  for (const lane of model.lanes) {
    const lines = laneLines(model, lane, end);
    const height = EST.line * lines + EST.bar + EST.pad;
    lanes.set(lane, { lines, height });
    laneHeights += height;
  }
  const globalLines = laneLines(model, null, end);
  const above = EST.line + (model.everNow() ? EST.tab : 0) + EST.line * globalLines + (model.eventsOf(null).length > 0 ? EST.under : 0);
  const groups = EST.header * model.groups.length;
  const width = EST.edges + labelColumn + EST.pad + EST.axis;
  const height = EST.edges + above + laneHeights + groups;
  const titles = model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const titleRoom = titles.length === 0 ? 0 : Math.max(...titles.map(chars)) <= EST.titleChars ? EST.titleShort : EST.titleLong;
  return { labelColumn, lanes, globalLines, above, groups, width, height, titleRoom, pictureWidth: width + EST.pictureX, pictureHeight: height + EST.pictureY + titleRoom };
}

export function timelineSizeInLabels(scene: TimelineScene): TimelineEstimate {
  return estimateTimeline(new TimelineModel(scene));
}

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function longestLaneTexts(model: TimelineModel): string {
  const texts = model.lanes
    .flatMap((id) => [...model.variants(id, "label"), ...model.variants(id, "sublabel")])
    .sort((a, b) => chars(b) - chars(a) || a.localeCompare(b))
    .slice(0, 3);
  return texts.length > 0 ? ` (the longest: ${quoteList(texts)})` : "";
}

function computeEstimate(scene: TimelineScene): SizeEstimate {
  const model = new TimelineModel(scene);
  const size = estimateTimeline(model);
  const cameras = "Steps whose \"camera\" names a few lanes still show those readable.";
  return {
    width: size.pictureWidth,
    height: size.pictureHeight,
    narrower: `Shorten the labels, sublabels and badges of the lanes${longestLaneTexts(model)}: the axis keeps its length, so the label column is what makes the picture wider. ${cameras}`,
    lower: `Use fewer lanes or groups, shorten the labels of spans and events, or put fewer spans in one lane. ${cameras}`,
  };
}

export function estimateTimelineSize(scene: TimelineScene): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const estimate = computeEstimate(scene);
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
