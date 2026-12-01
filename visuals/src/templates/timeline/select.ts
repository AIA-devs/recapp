import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import type { Shape, ViewAt } from "../../core/template.js";
import type { TimelineEngine } from "./engine.js";
import type { TimelineFrame } from "./frame.js";
import { BOX } from "./layout.js";
import { eventProgress, spanProgress, type SpanTime, type TimelineModel } from "./model.js";
import { clockText, durationNumber, durationText, shortText } from "./numbers.js";
import type { TimelineState } from "./state.js";
import type { TimelineView } from "./view.js";

function definitionOf(model: TimelineModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const scene = model.scene;
  const type = model.typeOf(id);
  const fields = type === "group" ? scene.groups.find((g) => g.id === id) : type === "lane" ? scene.lanes.find((l) => l.id === id) : type === "span" ? scene.spans.find((s) => s.id === id) : scene.events.find((e) => e.id === id);
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function written(model: TimelineModel, value: number): string {
  return model.clock !== null ? clockText(model.clock, value, model.unit) : shortText(value);
}

function range(model: TimelineModel, time: SpanTime): string {
  const unit = model.clock !== null ? "" : ` ${model.unit}`;
  return `from ${written(model, time.start)} to ${written(model, time.end)}${unit}`;
}

function nowText(model: TimelineModel, now: number): string {
  return model.clock !== null ? clockText(model.clock, now, model.unit) : `${shortText(now)} ${model.unit}`;
}

function eventAt(model: TimelineModel, time: number): string {
  return model.clock !== null ? clockText(model.clock, time, model.unit) : `${shortText(time)} ${model.unit}`;
}

function overlaps(a: SpanTime, b: SpanTime): boolean {
  return a.start < b.end && b.start < a.end;
}

function spanFacts(model: TimelineModel, id: string, at: SelectionAt, state: TimelineState): ItemFacts | undefined {
  const lasting = state.lasting;
  const time = lasting.spans.get(id);
  if (!time) return undefined;
  const lane = model.laneOf(id);
  const relations: Relation[] = [];
  if (lane !== null && at.drawn.has(lane)) relations.push({ role: "inside", id: lane, label: at.label(lane) });
  const neighbours = (lane === null ? [] : model.spansOf(lane)).filter((other) => other !== id && at.drawn.has(other));
  let after: { id: string; end: number } | null = null;
  let before: { id: string; start: number } | null = null;
  for (const other of neighbours) {
    const t = lasting.spans.get(other);
    if (!t) continue;
    if (t.end <= time.start && (after === null || t.end > after.end)) after = { id: other, end: t.end };
    if (t.start >= time.end && (before === null || t.start < before.start)) before = { id: other, start: t.start };
  }
  if (after) relations.push({ role: "after", id: after.id, label: at.label(after.id) });
  if (before) relations.push({ role: "before", id: before.id, label: at.label(before.id) });
  for (const other of model.spans) {
    const otherLane = model.laneOf(other);
    const t = lasting.spans.get(other);
    if (other === id || otherLane === lane || otherLane === null || !t || !at.drawn.has(other) || !overlaps(time, t)) continue;
    relations.push({ role: "overlaps", id: other, label: at.label(other), viaLabel: at.label(otherLane) });
  }
  const previous = at.step >= 0 && lasting.named.includes(id) ? model.lasting(at.step - 1).spans.get(id) : undefined;
  const extra: Record<string, unknown> = { lane, start: time.start, end: time.end, duration: durationNumber(time.start, time.end) };
  if (previous) extra["previous"] = { start: previous.start, end: previous.end };
  extra["unit"] = model.unit;
  if (model.clock !== null) extra["clock"] = { start: clockText(model.clock, time.start, model.unit), end: clockText(model.clock, time.end, model.unit) };
  const progress = spanProgress(time, lasting.now);
  extra["progress"] = progress;
  const sentences = [`${range(model, time).replace(/^f/, "F")}, ${durationText(time.start, time.end, model.unit)} long.`];
  if (previous) sentences.push(`Before this step: ${range(model, previous)}.`);
  if (lasting.now !== null) {
    const word = progress === "done" ? "Done" : progress === "running" ? "Running" : "Not started";
    sentences.push(`${word} at the now line (${nowText(model, lasting.now)}).`);
  }
  return { type: "span", noun: "Span", ...definitionOf(model, id), extra, relations, inline: sentences };
}

function eventFacts(model: TimelineModel, id: string, at: SelectionAt, state: TimelineState): ItemFacts | undefined {
  const lasting = state.lasting;
  const time = lasting.events.get(id);
  if (time === undefined) return undefined;
  const lane = model.laneOf(id);
  const relations: Relation[] = [];
  if (lane !== null && at.drawn.has(lane)) relations.push({ role: "inside", id: lane, label: at.label(lane) });
  for (const span of lane === null ? model.spans : model.spansOf(lane)) {
    const t = lasting.spans.get(span);
    const spanLane = model.laneOf(span);
    if (!t || !at.drawn.has(span) || spanLane === null || t.start > time || time > t.end) continue;
    relations.push({ role: "during", id: span, label: at.label(span), viaLabel: at.label(spanLane) });
  }
  const previous = at.step >= 0 && lasting.named.includes(id) ? model.lasting(at.step - 1).events.get(id) : undefined;
  const extra: Record<string, unknown> = { lane, time };
  if (previous !== undefined) extra["previous"] = { time: previous };
  extra["unit"] = model.unit;
  if (model.clock !== null) extra["clock"] = { time: clockText(model.clock, time, model.unit) };
  const progress = eventProgress(time, lasting.now);
  extra["progress"] = progress;
  const sentences = [`At ${eventAt(model, time)}.`];
  if (lasting.now !== null) sentences.push(`${progress === "done" ? "Happened by" : "Not yet at"} the now line (${nowText(model, lasting.now)}).`);
  return { type: "event", noun: "Event", ...definitionOf(model, id), extra, relations, inline: sentences };
}

function laneFacts(model: TimelineModel, id: string, at: SelectionAt): ItemFacts {
  const relations: Relation[] = [];
  const group = model.groupOf(id);
  if (group !== null && at.drawn.has(group)) relations.push({ role: "inside", id: group, label: at.label(group) });
  for (const part of [...model.spansOf(id), ...model.eventsOf(id)]) if (at.drawn.has(part)) relations.push({ role: "contains", id: part, label: at.label(part) });
  return { type: "lane", noun: "Lane", ...definitionOf(model, id), relations };
}

function groupFacts(model: TimelineModel, id: string, at: SelectionAt): ItemFacts {
  const relations = model.lanesOf(id).filter((lane) => at.drawn.has(lane)).map((lane): Relation => ({ role: "contains", id: lane, label: at.label(lane) }));
  return { type: "group", noun: "Group", ...definitionOf(model, id), relations };
}

export function timelineSelection(engine: TimelineEngine): SelectionSource<TimelineFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => [...model.groups, ...model.lanes, ...model.spans, ...model.events].filter((id) => drawn.has(id)),
    label: (id, state) => state.objects.get(id)?.label ?? id,
    facts: (id, at) => {
      const state = at.state as TimelineState;
      switch (model.typeOf(id)) {
        case "group":
          return groupFacts(model, id, at);
        case "lane":
          return laneFacts(model, id, at);
        case "span":
          return spanFacts(model, id, at, state);
        case "event":
          return eventFacts(model, id, at, state);
        default:
          return undefined;
      }
    },
  };
}

export function timelineShapes(view: TimelineView, at: ViewAt<TimelineFrame>): Shape[] {
  const engine = view.engine;
  const model = engine.model;
  const state = engine.state(Math.max(-1, Math.min(engine.stepCount - 1, at.step)));
  const out: Shape[] = [];
  for (const id of model.groups) {
    const box = view.layout.groups.get(id);
    if (box && state.drawn.has(id)) out.push({ id, form: "body", rect: box.rect, radius: BOX.frameRadius });
  }
  for (const id of model.lanes) {
    const box = view.layout.lanes.get(id);
    if (box && state.drawn.has(id)) out.push({ id, form: "inset", rect: box.row });
  }
  for (const id of model.spans) {
    if (!state.drawn.has(id)) continue;
    const shape = view.shapeOfSpan(id, at);
    if (shape) out.push(shape);
  }
  for (const id of model.events) {
    if (!state.drawn.has(id)) continue;
    const shape = view.shapeOfEvent(id, at);
    if (shape) out.push(shape);
  }
  return out;
}
