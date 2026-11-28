import { motionCurve } from "./curve.js";
import type { PatchKey, StepState } from "./fold.js";
import { clamp01, mix, tween, type CalloutFrame, type CameraFrame, type CommonFrame, type Motion, type TitleFrame, type Tween } from "./frame.js";
import type { Mark, Status } from "./schema.js";
import { visibilityCarrier, type CarrierContext } from "./seeds.js";
import { actionProgress, leaveOpacity, TIMING, type StepTimeline } from "./timeline.js";

export interface PulseFrame {
  phase: number;
  opacity: number;
  still: boolean;
}

export interface ObjectFrame {
  id: string;
  visible: number;
  entering: "appear" | "disappear" | null;
  dim: number;
  status: Tween<Status>;
  badge: Tween<string | null>;
  label: Tween<string | null>;
  sublabel: Tween<string | null>;
  mark: Tween<Mark | null>;
  pulses: PulseFrame[];
}

export interface FrameContext<L, M> extends CarrierContext<L, M> {
  timeline: StepTimeline;
  t: number;
  motion: Motion;
  carried(id: string, appearing: boolean): number;
  carries?(id: string, key: PatchKey | "mark"): string | undefined;
}

function dimValue<L, M>(state: StepState<L, M>, id: string): number {
  return state.emphasis.get(id) === "dimmed" ? 1 : 0;
}

export function pulseRing(start: number, t: number, motion: Motion): PulseFrame | null {
  if (t < start) return null;
  if (motion === "reduced") return { phase: 1, opacity: clamp01((t - start) / TIMING.reduced), still: true };
  const elapsed = t - start;
  const phase = (elapsed % TIMING.loop) / TIMING.loop;
  const fadeIn = elapsed < TIMING.loop ? clamp01(elapsed / TIMING.short) : 1;
  return { phase, opacity: fadeIn, still: false };
}

export function objectFrames<L, M>(ctx: FrameContext<L, M>): Map<string, ObjectFrame> {
  const { index, prev, cur, timeline, motion } = ctx;
  const t = Math.max(0, ctx.t);
  const at = (id: string) => actionProgress(timeline.byId.get(id), t);
  const leave = leaveOpacity(t, motion);
  const focusP = timeline.byId.has("focus") ? at("focus") : 1;
  const out = new Map<string, ObjectFrame>();
  for (const object of index.objects.values()) {
    const id = object.id;
    const before = prev.objects.get(id);
    const after = cur.objects.get(id);
    if (!before || !after) continue;
    const wasDrawn = prev.drawn.has(id);
    const isDrawn = cur.drawn.has(id);
    let visible = isDrawn ? 1 : 0;
    let entering: ObjectFrame["entering"] = null;
    if (wasDrawn !== isDrawn) {
      entering = isDrawn ? "appear" : "disappear";
      const carrier = visibilityCarrier(ctx, id);
      const p = carrier.kind === "template" ? ctx.carried(id, isDrawn) : at(`${isDrawn ? "appear" : "disappear"}:${carrier.id}`);
      visible = isDrawn ? p : 1 - p;
    }
    const progress = (key: PatchKey | "mark", changed: boolean): number => {
      const own = timeline.byId.get(key === "mark" ? `mark:${id}` : `set:${id}`);
      const named = key === "mark" || prev.set.get(id)?.[key] !== cur.set.get(id)?.[key];
      if (own && (named || !changed)) return actionProgress(own, t);
      if (!changed) return 1;
      const carrier = ctx.carries?.(id, key);
      if (carrier) return actionProgress(timeline.byId.get(carrier), t);
      return own ? actionProgress(own, t) : 1;
    };
    const pulses: PulseFrame[] = [];
    if (prev.pulse.includes(id) && leave > 0) pulses.push({ phase: 0.35, opacity: leave, still: true });
    const pulseAction = timeline.byId.get(`pulse:${id}`);
    if (pulseAction) {
      const ring = pulseRing(pulseAction.start, t, motion);
      if (ring) pulses.push(ring);
    }
    const dim = !wasDrawn && isDrawn ? dimValue(cur, id) : mix(dimValue(prev, id), dimValue(cur, id), focusP);
    out.set(id, {
      id,
      visible,
      entering: visible > 0 && visible < 1 ? entering : null,
      dim,
      status: tween(before.status, after.status, progress("status", before.status !== after.status)),
      badge: tween(before.badge, after.badge, progress("badge", before.badge !== after.badge)),
      label: tween(before.label, after.label, progress("label", before.label !== after.label)),
      sublabel: tween(before.sublabel, after.sublabel, progress("sublabel", before.sublabel !== after.sublabel)),
      mark: tween(before.mark, after.mark, progress("mark", before.mark !== after.mark)),
      pulses,
    });
  }
  return out;
}

export function settledObjectFrames<L, M>(ctx: Pick<CarrierContext<L, M>, "index">, state: StepState<L, M>, momentary: number): Map<string, ObjectFrame> {
  const out = new Map<string, ObjectFrame>();
  for (const object of ctx.index.objects.values()) {
    const s = state.objects.get(object.id);
    if (!s) continue;
    out.set(object.id, {
      id: object.id,
      visible: state.drawn.has(object.id) ? 1 : 0,
      entering: null,
      dim: dimValue(state, object.id),
      status: tween(s.status, s.status, 1),
      badge: tween(s.badge, s.badge, 1),
      label: tween(s.label, s.label, 1),
      sublabel: tween(s.sublabel, s.sublabel, 1),
      mark: tween(s.mark, s.mark, 1),
      pulses: state.pulse.includes(object.id) && momentary > 0 ? [{ phase: 0.35, opacity: momentary, still: true }] : [],
    });
  }
  return out;
}

export function commonFrame<L, M>(prev: StepState<L, M>, cur: StepState<L, M>, timeline: StepTimeline, t: number, motion: Motion): CommonFrame {
  const at = (id: string) => actionProgress(timeline.byId.get(id), t);
  const leave = leaveOpacity(t, motion);
  const titles: TitleFrame[] = [];
  if (prev.title !== null && leave > 0) titles.push({ key: `title:${String(prev.index)}`, step: prev.index, text: prev.title, opacity: leave });
  if (cur.title !== null) {
    const p = at("title");
    if (p > 0) titles.push({ key: `title:${String(cur.index)}`, step: cur.index, text: cur.title, opacity: p });
  }
  const callouts: CalloutFrame[] = [];
  if (leave > 0) prev.callouts.forEach((c, i) => callouts.push({ key: `callout:${String(prev.index)}:${String(i)}`, step: prev.index, at: c.at, text: c.text, opacity: leave }));
  cur.callouts.forEach((c, i) => {
    const action = timeline.byId.get(`callout:${String(i)}`);
    if (action && t < action.start) return;
    callouts.push({ key: `callout:${String(cur.index)}:${String(i)}`, step: cur.index, at: c.at, text: c.text, opacity: actionProgress(action, t) });
  });
  const cameraAction = timeline.byId.get("camera");
  const u = actionProgress(cameraAction, t);
  const camera: CameraFrame =
    motion === "reduced"
      ? { from: prev.region, to: cur.region, p: 1, fade: cameraAction ? u : 1 }
      : { from: prev.region, to: cur.region, p: cameraAction ? motionCurve(u) : 1, fade: 1 };
  return { titles, callouts, camera, sceneFade: 1 };
}

export function settledCommonFrame<L, M>(state: StepState<L, M>, momentary: number): CommonFrame {
  return {
    titles: state.title !== null && momentary > 0 ? [{ key: `title:${String(state.index)}`, step: state.index, text: state.title, opacity: momentary }] : [],
    callouts: momentary > 0 ? state.callouts.map((c, i) => ({ key: `callout:${String(state.index)}:${String(i)}`, step: state.index, at: c.at, text: c.text, opacity: momentary })) : [],
    camera: { from: state.region, to: state.region, p: 1, fade: 1 },
    sceneFade: 1,
  };
}

export function loopPhase(t: number, motion: Motion): number {
  return motion === "reduced" ? 0 : (Math.max(0, t) % TIMING.loop) / TIMING.loop;
}
