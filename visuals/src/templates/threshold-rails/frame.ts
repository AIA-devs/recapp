import { motionCurve } from "../../core/curve.js";
import type { Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, type Action, type StepTimeline } from "../../core/timeline.js";
import type { TrModel, TrObject } from "./model.js";
import type { Judgement } from "./standing.js";
import { plotAction, type TrLasting, type TrMoment } from "./state.js";
import type { TrStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export type TrMachine = StepMachine<TrObject, TrStep, TrLasting, TrMoment>;

export interface ColumnFrame {
  id: string;
  now: Judgement;
  then: Judgement | null;
  p: number;
}

export interface CursorPiece {
  from: number;
  to: number;
  u: number;
  opacity: number;
}

export interface TrFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  columns: Map<string, ColumnFrame>;
  cursor: CursorPiece[];
}

export function cursorFrame(before: number, after: number, action: Action | undefined, t: number, motion: Motion): CursorPiece[] {
  const here = after - 1;
  const old = before - 1;
  if (!action || before === after) return [{ from: here, to: here, u: 0, opacity: 1 }];
  const u = actionProgress(action, t);
  if (motion === "reduced") return [{ from: old, to: old, u: 0, opacity: 1 - u }, { from: here, to: here, u: 0, opacity: u }];
  if (after < before) return [{ from: old, to: old, u: 0, opacity: 1 - Math.min(1, 2 * u) }, { from: here, to: here, u: 0, opacity: Math.max(0, 2 * u - 1) }];
  const k = after - before;
  const along = u * k;
  const j = Math.min(k - 1, Math.floor(along));
  return [{ from: old + j, to: old + j + 1, u: motionCurve(along - j), opacity: 1 }];
}

function loops(machine: TrMachine, step: number, motion: Motion): boolean {
  return motion === "full" && machine.state(step).pulse.length > 0;
}

export function computeTrFrame(model: TrModel, machine: TrMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): TrFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const objects = machine.objectFrames(step, t, timeline, motion, (id, appearing) => (appearing && model.typeOf(id) === "iteration" ? actionProgress(timeline.byId.get(plotAction(id)), t) : 1));
  const judge = timeline.byId.get("judge");
  const p = judge ? actionProgress(judge, t) : 1;
  const columns = new Map<string, ColumnFrame>();
  model.iterations.forEach((iteration, i) => {
    const now = cur.moment.judgements[i] as Judgement;
    const crossing = judge?.targets.includes(iteration.id) === true;
    columns.set(iteration.id, { id: iteration.id, now, then: crossing ? (prev.moment.judgements[i] as Judgement) : null, p: crossing ? p : 1 });
  });
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: loops(machine, step, motion),
    step,
    t,
    motion,
    objects,
    columns,
    cursor: cursorFrame(prev.lasting.plotted, cur.lasting.plotted, timeline.byId.get("cursor"), t, motion),
  };
}

export function settledTrFrame(model: TrModel, machine: TrMachine, step: number, t: number, motion: Motion, momentary: boolean): TrFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  const columns = new Map<string, ColumnFrame>();
  model.iterations.forEach((iteration, i) => columns.set(iteration.id, { id: iteration.id, now: state.moment.judgements[i] as Judgement, then: null, p: 1 }));
  return { common: settled.common, loops: momentary && loops(machine, step, motion), step, t, motion, objects: settled.objects, columns, cursor: [{ from: state.lasting.plotted - 1, to: state.lasting.plotted - 1, u: 0, opacity: 1 }] };
}
