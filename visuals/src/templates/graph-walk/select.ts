import { clamp01, type Motion } from "../../core/frame.js";
import type { ObjectIndex, SceneObject } from "../../core/objects.js";
import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource, ViewOpening } from "../../core/selection.js";
import type { Rect, Shape, Spot, ViewAt } from "../../core/template.js";
import type { StepTimeline } from "../../core/timeline.js";
import { restate } from "../../core/view-state.js";
import { numberText, plural, quote } from "../../core/words.js";
import { sampleCubics } from "../../layout/geometry.js";
import { anatomyFacts, anatomyLabel, anatomyOrder, anatomyRegion, anatomyShapes } from "../anatomy/select.js";
import type { GwEngine } from "./engine.js";
import { computeGwFrame, openFrame, settledGwFrame, type GwFrame, type GwMachine } from "./frame.js";
import type { GwLayout, OpenGeo } from "./layout.js";
import type { GwModel } from "./model.js";
import { fillOf, slotOf, type GwState } from "./state.js";
import type { Walk } from "./walk.js";

const NODE_RADIUS = 9;
const FRAME_RADIUS = 14;
const LINE_SAMPLES = 10;

export function labelOf(model: GwModel, id: string, state: AnyState, depth = 0): string {
  const own = state.objects.get(id)?.label ?? null;
  if (own !== null) return own;
  const edge = model.edge(id);
  if (edge && depth < 2) return `${labelOf(model, edge.from, state, depth + 1)} ${model.directed ? "→" : "–"} ${labelOf(model, edge.to, state, depth + 1)}`;
  return id;
}

function withStates(machine: GwMachine, states: ReadonlyMap<number, GwState>): GwMachine {
  const view = Object.create(machine) as GwMachine;
  view.state = (step: number): GwState => states.get(step) ?? machine.state(step);
  return view;
}

export function orderOf(model: GwModel): string[] {
  const out: string[] = [];
  for (const layer of model.layers().layers) out.push(...layer);
  out.push(...model.edges, ...model.ghosts, model.queueId);
  return out;
}

export class GwViewer {
  private readonly cache = new Map<string, GwState>();
  private readonly plain = new Map<string, GwState>();
  private readonly openSets = new WeakMap<ReadonlySet<string>, string>();

  constructor(private readonly engine: GwEngine) {}

  private clamp(step: number): number {
    return Math.max(-1, Math.min(this.engine.stepCount - 1, step));
  }

  augment(state: GwState): GwState {
    const open = state.lasting.open;
    const edge = open === null ? undefined : this.engine.model.edge(open);
    const key = `a|${String(state.index)}|${open ?? ""}`;
    let known = this.plain.get(key);
    if (!known) {
      const model = this.engine.model;
      const drawn = new Set([...state.drawn].filter((id) => model.kindOf(id) !== "inner" || model.anatomyOwning(id) !== undefined));
      if (edge) {
        drawn.add(edge.from);
        drawn.add(edge.to);
      }
      if (open !== null) this.openSets.set(drawn, open);
      known = { ...state, drawn };
      this.plain.set(key, known);
    }
    return known;
  }

  openOf(drawn: ReadonlySet<string>): string | null {
    return this.openSets.get(drawn) ?? null;
  }

  selectionState(step: number): GwState {
    return this.augment(this.engine.state(this.clamp(step)));
  }

  viewed(step: number, open: string | null): GwState {
    const state = this.engine.state(this.clamp(step));
    if (state.lasting.open === open) return state;
    const key = `${String(state.index)}|${open ?? ""}`;
    let known = this.cache.get(key);
    if (!known) {
      known = restate(this.engine.model.index as ObjectIndex<SceneObject>, this.engine.machine.hooks, state, { walk: state.lasting.walk, open });
      this.cache.set(key, known);
    }
    return known;
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion, view: ViewOpening): GwFrame {
    const model = this.engine.model;
    const machine = this.engine.machine;
    const to = this.viewed(step, view.to);
    const frame =
      step < 0
        ? settledGwFrame(model, withStates(machine, new Map([[-1, to]])), -1, 0, motion, false)
        : computeGwFrame(model, withStates(machine, new Map([[step - 1, this.viewed(step - 1, view.to)], [step, to]])), step, t, timeline, motion);
    const p = motion === "reduced" ? 1 : clamp01(view.p);
    const moving = view.from !== view.to && p < 1;
    if (moving) {
      const from = this.viewed(step, view.from);
      const fadeOut = 1 - clamp01(2 * p);
      const fadeIn = clamp01(2 * p - 1);
      for (const [id, f] of frame.objects) {
        const was = from.drawn.has(id);
        const is = to.drawn.has(id);
        if (was === is) continue;
        frame.objects.set(id, { ...f, visible: is ? fadeIn * f.visible : fadeOut, entering: is ? "appear" : "disappear" });
      }
      frame.open = openFrame(model, view.from, view.to, p, motion);
    } else if (view.to !== (step >= 0 ? this.engine.state(step).lasting.open : null)) {
      frame.open = openFrame(model, view.to, view.to, 1, motion);
    }
    frame.viewState = to;
    return frame;
  }
}

function stepsAfter(engine: GwEngine, at: SelectionAt): { prev: Walk | null; walk: Walk } {
  const walk = (at.state as GwState).lasting.walk;
  const prev = at.step >= 0 ? engine.state(at.step - 1).lasting.walk : null;
  return { prev, walk };
}

function hopSentence(state: GwState, id: string, at: SelectionAt): string[] {
  const hop = state.moment.hops.find((entry) => entry.edge === id);
  if (!hop) return [];
  const from = at.label(hop.from);
  if (hop.kind === "fail") return [`A hop runs along it at this step from ${from} and fails.`];
  const to = at.label(hop.to ?? "");
  const parts: string[] = [];
  if (hop.carries.includes("tab")) parts.push("its place in the queue");
  if (hop.value !== null) parts.push(`the value ${hop.value}`);
  const carries = parts.length > 0 ? `, carrying ${parts.join(" and ")}` : "";
  const out = [`A hop runs along it at this step, from ${from} to ${to}${carries}.`];
  return out;
}

function innerRelations(engine: GwEngine, id: string, at: SelectionAt): Relation[] {
  const instance = engine.model.anatomies.get(id);
  const whole = instance?.model.wholeId;
  return whole !== undefined && at.openPath.includes(id) && at.drawn.has(whole) ? [{ role: "contains", id: whole, label: at.label(whole) }] : [];
}

function nodeFacts(engine: GwEngine, id: string, at: SelectionAt): ItemFacts | undefined {
  const model = engine.model;
  const def = model.node(id);
  if (!def) return undefined;
  const state = at.state as GwState;
  const { prev, walk } = stepsAfter(engine, at);
  const relations: Relation[] = [];
  for (const edge of model.edgesAt(id)) {
    if (!at.drawn.has(edge)) continue;
    const other = model.other(edge, id);
    if (other === null || !at.drawn.has(other)) continue;
    const e = model.edge(edge);
    const via = state.objects.get(edge)?.label ?? null;
    if (!model.directed) relations.push({ role: "linked-to", id: other, label: at.label(other), via: edge, viaLabel: via });
    else if (e?.from === id) relations.push({ role: "leads-to", id: other, label: at.label(other), via: edge, viaLabel: via });
    else relations.push({ role: "reached-from", id: other, label: at.label(other), via: edge, viaLabel: via });
  }
  const queued = walk.queue.indexOf(id);
  if (queued >= 0 && at.drawn.has(model.queueId)) relations.push({ role: "queued-in", id: model.queueId, label: at.label(model.queueId) });
  const ghost = model.ghostOf(id);
  if (ghost !== null && at.drawn.has(ghost)) relations.push({ role: "has-ghost", id: ghost, label: at.label(ghost) });
  relations.push(...innerRelations(engine, id, at));
  const current = walk.current.includes(id);
  const visitOrder = walk.visited.indexOf(id);
  const value = walk.values.get(id) ?? null;
  const taintedBy = walk.taint.get(id) ?? null;
  const inline: string[] = [];
  if (def.seed === true) inline.push("Seed: the walk starts here");
  if (current) inline.push(walk.current.length > 1 ? `One of ${String(walk.current.length)} current nodes of the walk` : "The current node of the walk");
  if (queued >= 0) inline.push(`In the queue, position ${String(queued + 1)} of ${String(walk.queue.length)}`);
  if (visitOrder >= 0) inline.push(current ? `Visited as number ${String(visitOrder + 1)}` : `Visited as number ${String(visitOrder + 1)} of ${String(walk.visited.length)} so far`);
  if (value !== null) inline.push(`Value: ${value}`);
  const extra: Record<string, unknown> = {
    seed: def.seed === true,
    current,
    queuePosition: queued >= 0 ? queued + 1 : null,
    visitOrder: visitOrder >= 0 ? visitOrder + 1 : null,
    value,
    tainted: taintedBy,
  };
  if (prev !== null) {
    const before = prev.values.get(id) ?? null;
    if (before !== value) {
      extra["previousValue"] = before;
      inline.push(before === null ? "It had no value before this step" : `Value before this step: ${before}`);
    }
  }
  if (taintedBy !== null) {
    const word = model.scene.taintLabel;
    inline.push(taintedBy === "rule" ? `Marked ${word}: every path from a seed to it runs through a failed edge` : `Marked ${word}`);
  }
  const sentences: string[] = [];
  if (queued >= 0 && at.drawn.has(model.queueId)) sentences.push(`In the queue ${quote(at.label(model.queueId))}`);
  if (ghost !== null && at.drawn.has(ghost)) sentences.push(`Ghost: ${quote(at.label(ghost))}`);
  if (model.isHolder(id)) {
    const open = at.openPath.includes(id);
    sentences.push(open ? "It is open: the picture shows what is inside it" : "It holds another picture, drawn when it is opened");
  }
  return {
    type: "node",
    noun: "Node",
    ...(def.note !== undefined ? { note: def.note } : {}),
    ...(def.ref !== undefined ? { ref: def.ref } : {}),
    ...(def.data !== undefined ? { data: def.data } : {}),
    extra,
    inline,
    sentences,
    told: ["queued-in", "has-ghost"],
    relations,
  };
}

function edgeFacts(engine: GwEngine, id: string, at: SelectionAt): ItemFacts | undefined {
  const model = engine.model;
  const def = model.edge(id);
  if (!def) return undefined;
  const state = at.state as GwState;
  const walk = state.lasting.walk;
  const relations: Relation[] = [];
  if (at.drawn.has(def.from)) relations.push({ role: "from", id: def.from, label: at.label(def.from) });
  if (at.drawn.has(def.to)) relations.push({ role: "to", id: def.to, label: at.label(def.to) });
  const ghost = model.ghostOf(id);
  if (ghost !== null && at.drawn.has(ghost)) relations.push({ role: "has-ghost", id: ghost, label: at.label(ghost) });
  relations.push(...innerRelations(engine, id, at));
  const between = model.directed ? `from ${at.label(def.from)} to ${at.label(def.to)}` : `between ${at.label(def.from)} and ${at.label(def.to)}`;
  const weight = def.weight === undefined ? null : typeof def.weight === "number" ? numberText(def.weight) : def.weight;
  const links = def.count === 1 ? "1 link" : `${String(def.count)} links`;
  const failure = walk.failures.get(id) ?? null;
  const hop = state.moment.hops.find((entry) => entry.edge === id) ?? null;
  const race = state.moment.hops.find((entry) => entry.edge === id && (entry.kind === "winner" || entry.kind === "loser"));
  const inline: string[] = [];
  if (failure !== null) inline.push(`Failed: ${quote(failure)}`);
  inline.push(...hopSentence(state, id, at));
  if (race) {
    const toLabel = at.label(race.to ?? "");
    inline.push(race.kind === "winner" ? `Won the race to ${toLabel} at this step` : `Lost the race to ${toLabel} at this step: its value ${race.value ?? ""} came second and was not written`);
  }
  const sentences: string[] = [];
  if (ghost !== null && at.drawn.has(ghost)) sentences.push(`Ghost: ${quote(at.label(ghost))}`);
  if (model.isHolder(id)) sentences.push(at.openPath.includes(id) ? "It is open: the picture shows what is inside it, between its two ends" : "It holds another picture, drawn when it is opened");
  return {
    type: "edge",
    noun: "Edge",
    ...(def.note !== undefined ? { note: def.note } : {}),
    ...(def.ref !== undefined ? { ref: def.ref } : {}),
    ...(def.data !== undefined ? { data: def.data } : {}),
    extra: {
      from: def.from,
      to: def.to,
      directed: model.directed,
      count: def.count,
      weight,
      failure,
      hop: hop ? { from: hop.from, to: hop.to, carries: [...hop.carries] } : null,
      race: race ? race.kind : null,
    },
    where: [between, links, ...(weight !== null ? [weight] : [])],
    inline,
    sentences,
    told: ["from", "to", "has-ghost"],
    relations,
  };
}

function ghostFacts(engine: GwEngine, id: string, at: SelectionAt): ItemFacts | undefined {
  const model = engine.model;
  const def = model.ghost(id);
  if (!def) return undefined;
  const kind = model.kindOf(def.of) === "edge" ? "edge" : "node";
  const relations: Relation[] = at.drawn.has(def.of) ? [{ role: "beside", id: def.of, label: at.label(def.of) }] : [];
  return {
    type: "ghost",
    noun: "Ghost",
    ...(def.note !== undefined ? { note: def.note } : {}),
    ...(def.data !== undefined ? { data: def.data } : {}),
    extra: { of: def.of },
    where: [`beside ${kind} ${quote(at.label(def.of))}: what would have happened otherwise, not what happened`],
    told: ["beside"],
    relations,
  };
}

function queueFacts(engine: GwEngine, at: SelectionAt): ItemFacts {
  const model = engine.model;
  const walk = (at.state as GwState).lasting.walk;
  const scene = model.scene.queue;
  const names = (ids: readonly string[]) => ids.map((id) => at.label(id)).join(", ");
  const inline: string[] = [walk.queue.length > 0 ? `Holds ${plural(walk.queue.length, "node")}, next first: ${names(walk.queue)}` : "Empty"];
  if (scene.visited !== false && walk.visited.length > 0) inline.push(`Visited so far, in order: ${names(walk.visited)}`);
  if (walk.current.length > 0) inline.push(`Current: ${names(walk.current)}`);
  return {
    type: "queue",
    noun: "Queue",
    ...(scene.note !== undefined ? { note: scene.note } : {}),
    ...(scene.ref !== undefined ? { ref: scene.ref } : {}),
    ...(scene.data !== undefined ? { data: scene.data } : {}),
    extra: { order: scene.order, queue: [...walk.queue], visited: [...walk.visited], current: [...walk.current] },
    where: [scene.order === "lifo" ? "last in, first out" : "first in, first out"],
    inline,
    told: ["holds"],
    relations: walk.queue.filter((id) => at.drawn.has(id)).map((id) => ({ role: "holds", id, label: at.label(id) })),
  };
}

function innerFacts(engine: GwEngine, id: string, at: SelectionAt): ItemFacts | undefined {
  const model = engine.model;
  const instance = model.anatomyOwning(id);
  if (!instance) return undefined;
  const prev = at.step >= 0 ? engine.state(at.step - 1) : null;
  const facts = anatomyFacts(instance.model, instance, id, { step: at.step, objects: at.state.objects, drawn: at.drawn, prevDrawn: prev?.drawn ?? null }, at.label);
  if (!facts) return undefined;
  const holder = model.get(id)?.holder ?? null;
  const inside: Relation[] = id === instance.model.wholeId && holder !== null && at.drawn.has(holder) ? [{ role: "inside", id: holder, label: at.label(holder) }] : [];
  return { ...facts, extra: { ...facts.extra, template: "anatomy" }, relations: [...facts.relations, ...inside] };
}

export function gwSelection(engine: GwEngine): SelectionSource<GwFrame> {
  const model = engine.model;
  const viewer = new GwViewer(engine);
  const order = orderOf(model);
  return {
    state: (step) => viewer.selectionState(step) as AnyState,
    order: (drawn) => {
      const open = viewer.openOf(drawn);
      if (open !== null) {
        const edge = model.edge(open);
        const instance = model.anatomies.get(open);
        return [open, ...(instance ? anatomyOrder(instance.model, drawn) : []), ...(edge ? [edge.from, edge.to] : [])].filter((id, i, all) => drawn.has(id) && all.indexOf(id) === i);
      }
      return order.filter((id) => drawn.has(id));
    },
    label: (id, state) => {
      const instance = model.anatomyOwning(id);
      return instance ? anatomyLabel(instance.model, instance, state, id) : labelOf(model, id, state);
    },
    facts: (id, at) => {
      switch (model.kindOf(id)) {
        case "node":
          return nodeFacts(engine, id, at);
        case "edge":
          return edgeFacts(engine, id, at);
        case "ghost":
          return ghostFacts(engine, id, at);
        case "queue":
          return queueFacts(engine, at);
        default:
          return innerFacts(engine, id, at);
      }
    },
    drill: {
      openable: (id) => model.isHolder(id),
      holders: (id) => {
        const holder = model.get(id)?.holder;
        return holder ? [holder] : [];
      },
      open: (step) => (step < 0 ? null : engine.state(step).lasting.open),
      drawn: (step, open) => viewer.augment(viewer.viewed(step, open)).drawn,
      frame: (step, t, timeline, motion, view) => viewer.frame(step, t, timeline, motion, view),
    },
  };
}

function stateAt(engine: GwEngine, at: ViewAt<GwFrame>): GwState {
  return at.frame?.viewState ?? engine.state(Math.max(-1, Math.min(engine.stepCount - 1, at.step)));
}

export function worldRect(open: OpenGeo, local: Rect): Rect {
  return { x: open.origin.x + local.x * open.scale, y: open.origin.y + local.y * open.scale, width: local.width * open.scale, height: local.height * open.scale };
}

export function innerRect(model: GwModel, open: OpenGeo, id: string): Rect | undefined {
  const instance = model.anatomyOwning(id);
  const local = open.anatomy && instance ? anatomyRegion(open.anatomy, instance.model, id) : undefined;
  return local ? worldRect(open, { x: open.inside.x + local.x, y: open.inside.y + local.y, width: local.width, height: local.height }) : undefined;
}

export function gwShapes(engine: GwEngine, layout: GwLayout, at: ViewAt<GwFrame>): Shape[] {
  const model = engine.model;
  const state = stateAt(engine, at);
  const out: Shape[] = [];
  const openId = state.lasting.open;
  const open = openId !== null ? layout.opens.get(openId) : undefined;
  if (openId !== null && open) {
    const frame = worldRect(open, open.frame);
    out.push({ id: openId, form: "body", rect: frame, radius: FRAME_RADIUS * open.scale });
    const edge = model.edge(openId);
    if (edge && open.ends) {
      for (const [id, local] of [[edge.from, open.ends.from], [edge.to, open.ends.to]] as const) {
        const node = layout.nodes.get(id);
        if (!node) continue;
        const body = { x: local.x + (local.width - node.body.width) / 2, y: local.y, width: node.body.width, height: node.body.height };
        out.push({ id, form: "body", rect: worldRect(open, body), radius: NODE_RADIUS * open.scale });
      }
    }
    const instance = model.anatomies.get(openId);
    if (instance && open.anatomy) {
      const place = (rect: Rect): Rect => worldRect(open, { x: open.inside.x + rect.x, y: open.inside.y + rect.y, width: rect.width, height: rect.height });
      out.push(...anatomyShapes(open.anatomy, instance.model, state.drawn, place, open.scale));
    }
    for (const stub of open.stubs) {
      const a = { x: open.origin.x + stub.line.a.x * open.scale, y: open.origin.y + stub.line.a.y * open.scale };
      const b = { x: open.origin.x + stub.line.b.x * open.scale, y: open.origin.y + stub.line.b.y * open.scale };
      out.push({ id: stub.edge, form: "line", points: [a, b], areas: [worldRect(open, stub.at)] });
    }
    return out;
  }
  const drawn = state.drawn;
  if (layout.panel && drawn.has(model.queueId)) {
    out.push({ id: model.queueId, form: "body", rect: layout.panel.rect, radius: FRAME_RADIUS });
    const walk = state.lasting.walk;
    const hasVisited = model.scene.queue.visited !== false;
    for (const id of model.nodes) {
      const slot = slotOf(walk, id, hasVisited);
      if (!slot) continue;
      const rect = (slot.column === "queue" ? layout.panel.queue : layout.panel.visited)[slot.index];
      if (rect) out.push({ id, form: "body", rect, radius: rect.height / 2 });
    }
  }
  for (const id of model.ghosts) {
    const rect = layout.ghosts.get(id);
    if (drawn.has(id) && rect) out.push({ id, form: "body", rect, radius: 8 });
  }
  for (const id of model.edges) {
    const geo = layout.edges.get(id);
    if (!drawn.has(id) || !geo) continue;
    const label = state.objects.get(id)?.status === "idle" ? geo.label : null;
    out.push({ id, form: "line", points: sampleCubics(geo.segments, LINE_SAMPLES), areas: [...(label ? [label] : []), ...(geo.failure && state.lasting.walk.failures.has(id) ? [geo.failure] : [])] });
  }
  for (const id of model.nodes) {
    const geo = layout.nodes.get(id);
    if (!drawn.has(id) || !geo) continue;
    out.push({ id, form: "body", rect: geo.body, radius: NODE_RADIUS });
  }
  return out;
}

export function gwBack(engine: GwEngine, layout: GwLayout, at: ViewAt<GwFrame>): Spot | null {
  const id = stateAt(engine, at).lasting.open;
  if (id === null) return null;
  const open = layout.opens.get(id);
  if (!open) return null;
  if ((at.frame?.open.holders.get(id)?.inside ?? 1) < 1) return null;
  const frame = worldRect(open, open.frame);
  return { x: frame.x, y: frame.y + (open.title.height * open.scale) / 2 };
}

export { fillOf };
