import { motionCurve } from "../../core/curve.js";
import { clamp01, type Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, TIMING, type StepTimeline } from "../../core/timeline.js";
import { weight } from "../../render/facts.js";
import { ROW } from "./layout.js";
import type { TreeModel, TreeObject } from "./model.js";
import { rowsAt, staticPlaces, type Place } from "./places.js";
import { carrierOf, collapseAction, expandAction, ROWS_ACTION, type TreeLasting, type TreeMoment, type TreeState } from "./state.js";
import type { TreeStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export interface TreeFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  places: Map<string, Place> | null;
  ease: number;
  twists: Map<string, number>;
  via: Map<string, number>;
  busyPhase: number;
}

export type TreeMachine = StepMachine<TreeObject, TreeStep, TreeLasting, TreeMoment>;

function looping(model: TreeModel, state: TreeState, motion: Motion): boolean {
  if (motion !== "full") return false;
  if (state.pulse.length > 0) return true;
  return model.ids.some((id) => state.drawn.has(id) && state.objects.get(id)?.status === "busy");
}

function removedVia(model: TreeModel, objects: ReadonlyMap<string, ObjectFrame>): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of model.ids) {
    const parent = model.parentOf(id);
    if (parent === null) {
      out.set(id, 0);
      continue;
    }
    const mark = objects.get(parent)?.mark;
    out.set(id, Math.max(out.get(parent) ?? 0, mark ? weight(mark, "removed") : 0));
  }
  return out;
}

function settledTwists(model: TreeModel, lasting: TreeLasting): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of model.ids) if (model.hasChildren(id)) out.set(id, lasting.expanded.get(id) === true ? 1 : 0);
  return out;
}

function twistsAt(model: TreeModel, prev: TreeLasting, cur: TreeLasting, timeline: StepTimeline, t: number, motion: Motion): Map<string, number> {
  const out = settledTwists(model, cur);
  for (const id of out.keys()) {
    const was = prev.expanded.get(id) === true;
    const is = cur.expanded.get(id) === true;
    if (was === is) continue;
    const action = timeline.byId.get(is ? expandAction(id) : collapseAction(id));
    if (!action) continue;
    const elapsed = t - action.start;
    const turn = motion === "full";
    const q = turn ? (is ? clamp01(elapsed / TIMING.short) : clamp01((elapsed - (action.duration - TIMING.short)) / TIMING.short)) : clamp01(elapsed / action.duration);
    out.set(id, is ? q : 1 - q);
  }
  return out;
}

function clipShare(place: Place | undefined): number {
  if (!place) return 1;
  const visible = place.clip === null ? 1 : clamp01((place.y + ROW.height - place.clip) / ROW.height);
  return visible * place.fade;
}

export function computeTreeFrame(model: TreeModel, machine: TreeMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): TreeFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const carried = (id: string): number => {
    const carrier = carrierOf(model, prev.lasting, cur.lasting, id);
    if (carrier === null) return 1;
    return actionProgress(timeline.byId.get(cur.lasting.expanded.get(carrier) === true ? expandAction(carrier) : collapseAction(carrier)), t);
  };
  const objects = machine.objectFrames(step, t, timeline, motion, carried);
  const common = machine.commonFrame(step, t, timeline, motion);
  const list = model.scene.look === "list";
  const rows = timeline.byId.get(ROWS_ACTION);
  const u = actionProgress(rows, t);
  const reduced = motion === "reduced";
  const p = reduced ? u : motionCurve(u);
  const places = list ? (rows ? rowsAt(model, prev.lasting, cur.lasting, p, reduced, ROW.height) : staticPlaces(model, cur.lasting, ROW.height)) : null;
  if (reduced && rows && !timeline.byId.has("camera")) common.camera.fade = u;
  if (places) common.callouts = common.callouts.map((callout) => ({ ...callout, opacity: callout.opacity * clipShare(places.get(callout.at)) }));
  return {
    common,
    loops: looping(model, cur, motion),
    step,
    t,
    motion,
    objects,
    places,
    ease: rows && !reduced ? p : 1,
    twists: twistsAt(model, prev.lasting, cur.lasting, timeline, t, motion),
    via: removedVia(model, objects),
    busyPhase: loopPhase(t, motion),
  };
}

export function settledTreeFrame(model: TreeModel, machine: TreeMachine, step: number, t: number, motion: Motion, momentary: boolean): TreeFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  return {
    common: settled.common,
    step,
    t: 0,
    motion,
    objects: settled.objects,
    places: model.scene.look === "list" ? staticPlaces(model, state.lasting, ROW.height) : null,
    ease: 1,
    twists: settledTwists(model, state.lasting),
    via: removedVia(model, settled.objects),
    busyPhase: 0,
  };
}
