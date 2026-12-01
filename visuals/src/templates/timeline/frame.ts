import { motionCurve } from "../../core/curve.js";
import { mix, type Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, type StepTimeline } from "../../core/timeline.js";
import type { SpanTime, TimelineLasting, TimelineModel, TimelineObject } from "./model.js";
import { durationText, nowTabText } from "./numbers.js";
import { NOW_ACTION, NOW_OFF_ACTION, timeAction } from "./state.js";
import type { TimelineStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export interface SpanCopy {
  start: number;
  end: number;
  opacity: number;
}

export interface Fading {
  text: string;
  opacity: number;
}

export interface SpanFrame {
  copies: SpanCopy[];
  durations: Fading[];
}

export interface EventCopy {
  time: number;
  opacity: number;
}

export interface EventFrame {
  copies: EventCopy[];
}

export interface NowLine {
  time: number;
  opacity: number;
  tab: string;
}

export interface TimelineFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  spans: Map<string, SpanFrame>;
  events: Map<string, EventFrame>;
  now: NowLine[];
  busyPhase: number;
}

export type TimelineMachine = StepMachine<TimelineObject, TimelineStep, TimelineLasting, null>;

function sameSpan(a: SpanTime, b: SpanTime): boolean {
  return a.start === b.start && a.end === b.end;
}

function fade<T>(from: T, to: T, u: number, same: boolean): { value: T; opacity: number }[] {
  if (same || u >= 1) return [{ value: to, opacity: 1 }];
  if (u <= 0) return [{ value: from, opacity: 1 }];
  return [
    { value: from, opacity: 1 - u },
    { value: to, opacity: u },
  ];
}

function spanFrame(model: TimelineModel, from: SpanTime, to: SpanTime, u: number, motion: Motion): SpanFrame {
  const same = sameSpan(from, to);
  const durations = fade(durationText(from.start, from.end, model.unit), durationText(to.start, to.end, model.unit), u, false).map(({ value, opacity }) => ({ text: value, opacity }));
  const merged = durations.length === 2 && durations[0]?.text === durations[1]?.text ? [{ text: durations[1]?.text ?? "", opacity: 1 }] : durations;
  if (same || u >= 1) return { copies: [{ ...to, opacity: 1 }], durations: merged };
  if (motion === "reduced") return { copies: fade(from, to, u, false).map(({ value, opacity }) => ({ ...value, opacity })), durations: merged };
  const e = motionCurve(u);
  return { copies: [{ start: mix(from.start, to.start, e), end: mix(from.end, to.end, e), opacity: 1 }], durations: merged };
}

function eventFrame(from: number, to: number, u: number, motion: Motion): EventFrame {
  if (from === to || u >= 1) return { copies: [{ time: to, opacity: 1 }] };
  if (motion === "reduced") return { copies: fade(from, to, u, false).map(({ value, opacity }) => ({ time: value, opacity })) };
  return { copies: [{ time: mix(from, to, motionCurve(u)), opacity: 1 }] };
}

function nowLines(model: TimelineModel, previous: number | null, next: number | null, timeline: StepTimeline, t: number, motion: Motion): NowLine[] {
  const rest = (value: number) => nowTabText(value, model.unit, model.clock, null);
  if (next === null) {
    if (previous === null) return [];
    const u = actionProgress(timeline.byId.get(NOW_OFF_ACTION), t);
    return u >= 1 ? [] : [{ time: previous, opacity: 1 - u, tab: rest(previous) }];
  }
  if (previous === next) return [{ time: next, opacity: 1, tab: rest(next) }];
  const u = actionProgress(timeline.byId.get(NOW_ACTION), t);
  if (previous === null) return u <= 0 ? [] : [{ time: next, opacity: u, tab: rest(next) }];
  if (u >= 1) return [{ time: next, opacity: 1, tab: rest(next) }];
  if (u <= 0) return [{ time: previous, opacity: 1, tab: rest(previous) }];
  if (motion === "reduced") {
    return [
      { time: previous, opacity: 1 - u, tab: rest(previous) },
      { time: next, opacity: u, tab: rest(next) },
    ];
  }
  const time = mix(previous, next, motionCurve(u));
  return [{ time, opacity: 1, tab: nowTabText(time, model.unit, model.clock, [previous, next]) }];
}

function looping(model: TimelineModel, machine: TimelineMachine, step: number, motion: Motion): boolean {
  if (motion !== "full") return false;
  const state = machine.state(step);
  if (state.pulse.length > 0) return true;
  return model.spans.some((id) => state.drawn.has(id) && state.objects.get(id)?.status === "busy");
}

export function computeTimelineFrame(model: TimelineModel, machine: TimelineMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): TimelineFrame {
  const t = Math.max(0, rawT);
  const prev = model.lasting(step - 1);
  const cur = model.lasting(step);
  const spans = new Map<string, SpanFrame>();
  for (const [id, to] of cur.spans) {
    const from = prev.spans.get(id) ?? to;
    spans.set(id, spanFrame(model, from, to, actionProgress(timeline.byId.get(timeAction(id)), t), motion));
  }
  const events = new Map<string, EventFrame>();
  for (const [id, to] of cur.events) {
    const from = prev.events.get(id) ?? to;
    events.set(id, eventFrame(from, to, actionProgress(timeline.byId.get(timeAction(id)), t), motion));
  }
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: looping(model, machine, step, motion),
    step,
    t,
    motion,
    objects: machine.objectFrames(step, t, timeline, motion, () => 1),
    spans,
    events,
    now: nowLines(model, prev.now, cur.now, timeline, t, motion),
    busyPhase: loopPhase(t, motion),
  };
}

export function settledTimelineFrame(model: TimelineModel, machine: TimelineMachine, step: number, t: number, motion: Motion, momentary: boolean): TimelineFrame {
  const lasting = model.lasting(step);
  const settled = machine.settled(step, t, motion, momentary);
  const spans = new Map<string, SpanFrame>();
  for (const [id, time] of lasting.spans) spans.set(id, { copies: [{ ...time, opacity: 1 }], durations: [{ text: durationText(time.start, time.end, model.unit), opacity: 1 }] });
  const events = new Map<string, EventFrame>();
  for (const [id, time] of lasting.events) events.set(id, { copies: [{ time, opacity: 1 }] });
  const now = lasting.now === null ? [] : [{ time: lasting.now, opacity: 1, tab: nowTabText(lasting.now, model.unit, model.clock, null) }];
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, spans, events, now, busyPhase: 0 };
}
