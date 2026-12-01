import { motionCurve } from "../../core/curve.js";
import { clamp01, mix, type Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, TIMING, type Action, type StepTimeline } from "../../core/timeline.js";
import { axisTicks, computeTexts, textsAt } from "./facts.js";
import type { Pos, RulerLasting, RulerModel, RulerObject } from "./model.js";
import { PILL_MS, placeAction, RATE_ACTION, RATE_MS } from "./state.js";
import type { RulerStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export interface Fading {
  text: string;
  opacity: number;
}

export interface TickDraw {
  value: number;
  key: string;
  opacity: number;
  labels: Fading[];
}

export interface Sample {
  opacity: number;
  from: string;
  to: string;
  e: number;
  windows: Map<string, Pos>;
  pins: Map<string, number>;
  texts: Map<string, Fading[]>;
  ticks: TickDraw[];
}

export interface RulerFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  samples: Sample[];
  hold: boolean;
  busyPhase: number;
}

export type RulerMachine = StepMachine<RulerObject, RulerStep, RulerLasting, null>;

function textsBetween(before: ReadonlyMap<string, string>, after: ReadonlyMap<string, string>, weight: (key: string) => number): Map<string, Fading[]> {
  const out = new Map<string, Fading[]>();
  for (const [key, text] of after) {
    const old = before.get(key);
    if (old === undefined || old === text) {
      out.set(key, [{ text, opacity: 1 }]);
      continue;
    }
    const w = weight(key);
    out.set(key, w >= 1 ? [{ text, opacity: 1 }] : w <= 0 ? [{ text: old, opacity: 1 }] : [{ text: old, opacity: 1 - w }, { text, opacity: w }]);
  }
  return out;
}

const LABEL_FADE = RATE_MS / PILL_MS;

function tickDraws(model: RulerModel, a: string, b: string, u: number): TickDraw[] {
  const first = axisTicks(model, a);
  if (a === b) return first.keys.map((key, i) => ({ value: first.values[i] as number, key, opacity: 1, labels: first.labelled[i] ? [{ text: first.texts[i] as string, opacity: 1 }] : [] }));
  const second = axisTicks(model, b);
  const inFirst = new Map(first.keys.map((key, i) => [key, i]));
  const inSecond = new Map(second.keys.map((key, i) => [key, i]));
  const out: TickDraw[] = [];
  const leave = 1 - clamp01(u * LABEL_FADE);
  const enter = clamp01((u - 1) * LABEL_FADE + 1);
  const label = (set: typeof first, i: number, other: typeof first, j: number | undefined, share: number): Fading[] => {
    if (!set.labelled[i]) return [];
    const same = j !== undefined && other.labelled[j] && other.texts[j] === set.texts[i];
    return [{ text: set.texts[i] as string, opacity: same ? 1 : share }];
  };
  first.keys.forEach((key, i) => {
    const j = inSecond.get(key);
    out.push({ value: first.values[i] as number, key, opacity: j === undefined ? 1 - u : 1, labels: label(first, i, second, j, leave) });
  });
  second.keys.forEach((key, j) => {
    const i = inFirst.get(key);
    if (i === undefined) out.push({ value: second.values[j] as number, key, opacity: u, labels: label(second, j, first, undefined, enter) });
    else {
      const extra = label(second, j, first, i, enter).filter((entry) => !(first.labelled[i] && first.texts[i] === entry.text));
      const tick = out.find((entry) => entry.key === key);
      if (tick) tick.labels.push(...extra);
    }
  });
  return out;
}

function ticksAt(model: RulerModel, a: string, b: string, u: number): TickDraw[] {
  return u >= 1 ? tickDraws(model, b, b, 1) : u <= 0 ? tickDraws(model, a, a, 1) : tickDraws(model, a, b, u);
}

function positions(prev: RulerLasting, cur: RulerLasting, progress: (id: string) => number): { windows: Map<string, Pos>; pins: Map<string, number> } {
  const windows = new Map<string, Pos>();
  const pins = new Map<string, number>();
  for (const [id, to] of cur.windows) {
    const from = prev.windows.get(id) ?? to;
    const e = progress(id);
    windows.set(id, { from: mix(from.from, to.from, e), to: mix(from.to, to.to, e) });
  }
  for (const [id, to] of cur.pins) pins.set(id, mix(prev.pins.get(id) ?? to, to, progress(id)));
  return { windows, pins };
}

function sampleOf(model: RulerModel, lasting: RulerLasting, texts: ReadonlyMap<string, string>): Sample {
  return {
    opacity: 1,
    from: lasting.rate,
    to: lasting.rate,
    e: 1,
    windows: new Map(lasting.windows),
    pins: new Map(lasting.pins),
    texts: textsBetween(texts, texts, () => 1),
    ticks: tickDraws(model, lasting.rate, lasting.rate, 1),
  };
}

export function settledSample(model: RulerModel, step: number): Sample {
  return sampleOf(model, model.lasting(step), textsAt(model, step));
}

function movedSample(model: RulerModel, step: number): Sample {
  const lasting = { ...model.lasting(step), rate: model.lasting(step - 1).rate };
  return sampleOf(model, lasting, computeTexts(model, lasting));
}

function crossfade(a: Sample, b: Sample, w: number): Sample[] {
  return w >= 1 ? [b] : w <= 0 ? [a] : [{ ...a, opacity: 1 - w }, { ...b, opacity: w }];
}

function span(actions: readonly Action[]): { start: number; end: number } {
  return { start: Math.min(...actions.map((a) => a.start)), end: Math.max(...actions.map((a) => a.start + a.duration)) };
}

function looping(model: RulerModel, machine: RulerMachine, step: number, motion: Motion): boolean {
  if (motion !== "full") return false;
  const state = machine.state(step);
  return state.pulse.length > 0 || model.windows.some((id) => state.drawn.has(id) && state.objects.get(id)?.status === "busy");
}

export function computeRulerFrame(model: RulerModel, machine: RulerMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): RulerFrame {
  const t = Math.max(0, rawT);
  const prev = model.lasting(step - 1);
  const cur = model.lasting(step);
  const rateAction = timeline.byId.get(RATE_ACTION);
  const placeOf = (id: string) => timeline.byId.get(placeAction(id));
  const moving = [rateAction, ...[...model.windows, ...model.pins].map(placeOf)].filter((a): a is Action => a !== undefined);
  const pillClock = rateAction ? (motion === "reduced" ? actionProgress(rateAction, t) : clamp01((t - rateAction.start) / PILL_MS)) : 1;
  const objects = machine.objectFrames(step, t, timeline, motion, () => pillClock);
  const weightOf = (key: string) => {
    const [kind, id = "", part] = key.split(":");
    const gap = kind === "g" ? model.gapDef(id) : undefined;
    const ids = gap ? [gap.from, gap.to] : [id];
    const own = [...(rateAction && !(kind === "w" && part === "own") ? [rateAction] : []), ...ids.map(placeOf).filter((a): a is Action => a !== undefined)];
    if (own.length === 0) return 1;
    const { start, end } = span(own);
    return clamp01((t - start) / Math.max(1, end - start));
  };
  let samples: Sample[];
  if (motion === "reduced") {
    const places = [...model.windows, ...model.pins].map(placeOf).filter((a): a is Action => a !== undefined);
    const first = places.length > 0 ? span(places).start : rateAction?.start ?? 0;
    const fade = (start: number) => clamp01((t - start) / TIMING.reduced);
    const old = settledSample(model, step - 1);
    const next = settledSample(model, step);
    if (rateAction && places.length > 0 && rateAction.start > first) {
      const moved = movedSample(model, step);
      samples = fade(rateAction.start) > 0 ? crossfade(moved, next, fade(rateAction.start)) : crossfade(old, moved, fade(first));
    } else samples = crossfade(old, next, moving.length === 0 ? 1 : fade(span(moving).start));
  } else {
    const e = rateAction ? motionCurve(actionProgress(rateAction, t)) : 1;
    const { windows, pins } = positions(prev, cur, (id) => motionCurve(actionProgress(placeOf(id), t)));
    samples = [
      {
        opacity: 1,
        from: prev.rate,
        to: cur.rate,
        e,
        windows,
        pins,
        texts: textsBetween(textsAt(model, step - 1), textsAt(model, step), weightOf),
        ticks: ticksAt(model, prev.rate, cur.rate, actionProgress(rateAction, t)),
      },
    ];
  }
  const common = machine.commonFrame(step, t, timeline, motion);
  const state = machine.state(step);
  const cameraAction = timeline.byId.get("camera");
  let hold = false;
  if (moving.length > 0 && state.region.kind === "ids") {
    const { start, end } = span(moving);
    const u = clamp01((t - start) / Math.max(1, end - start));
    if (motion === "reduced") common.camera = { ...common.camera, p: 1 };
    else if (!cameraAction) common.camera = { from: machine.state(step - 1).region, to: state.region, p: motionCurve(u), fade: 1 };
    else if (t >= cameraAction.start + cameraAction.duration) common.camera = { from: state.region, to: state.region, p: motionCurve(u), fade: 1 };
    else hold = true;
  }
  return { common, loops: looping(model, machine, step, motion), step, t, motion, objects, samples, hold, busyPhase: loopPhase(t, motion) };
}

export function settledRulerFrame(model: RulerModel, machine: RulerMachine, step: number, t: number, motion: Motion, momentary: boolean): RulerFrame {
  const settled = machine.settled(step, t, motion, momentary);
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, samples: [settledSample(model, step)], hold: false, busyPhase: 0 };
}
