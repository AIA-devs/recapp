import { motionCurve } from "../../core/curve.js";
import { clamp01, mix, type Motion } from "../../core/frame.js";
import type { ObjectIndex, SceneObject } from "../../core/objects.js";
import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource, ViewOpening } from "../../core/selection.js";
import type { Rect, Shape, Spot, ViewAt } from "../../core/template.js";
import type { StepTimeline } from "../../core/timeline.js";
import { restate } from "../../core/view-state.js";
import { plural, quote } from "../../core/words.js";
import { sampleCubics } from "../../layout/geometry.js";
import type { LineRoute } from "../../render/line.js";
import { shiftRoute } from "../../render/line.js";
import type { FlowEngine } from "./engine.js";
import { computeFlowFrame, edgeForms, settledFlowFrame, type FlowFrame, type FlowMachine } from "./frame.js";
import { FRAME, type FlowLayout } from "./layout.js";
import type { FlowModel } from "./model.js";
import type { EdgeStyle, NodeKind } from "./schema.js";
import { innermostOpen, isStub, openChain, type FlowLasting, type FlowState } from "./state.js";

const NOUNS: Readonly<Record<NodeKind, string>> = {
  user: "User",
  client: "Client",
  service: "Service",
  function: "Function",
  worker: "Worker",
  agent: "Agent",
  database: "Database",
  cache: "Cache",
  storage: "Storage",
  queue: "Queue",
  file: "File",
  external: "External system",
  generic: "Node",
};

const STYLE_WORDS: Readonly<Record<EdgeStyle, string>> = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)",
};

const RADIUS = { node: 9, group: 12 } as const;
const LINE_SAMPLES = 10;

function labelOf(model: FlowModel, id: string, state: AnyState, depth = 0): string {
  const own = state.objects.get(id)?.label ?? null;
  if (own !== null) return own;
  const ends = model.get(id)?.ends;
  if (ends && depth < 2) return `${labelOf(model, ends[0], state, depth + 1)} → ${labelOf(model, ends[1], state, depth + 1)}`;
  return id;
}

function levelOrder(model: FlowModel): string[][] {
  const levels = [...model.levels.values()];
  const byDepth = levels.map((level, i) => ({ level, i })).sort((a, b) => a.level.depth - b.level.depth || a.i - b.i);
  return byDepth.map(({ level }) => [...level.groups, ...level.nodes, ...level.edges]);
}

function definitionOf(model: FlowModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const object = model.get(id);
  const fields = object?.node ?? object?.edge ?? object?.groupDef;
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function nodeFacts(model: FlowModel, id: string, at: SelectionAt, state: FlowState): ItemFacts | undefined {
  const object = model.get(id);
  if (!object || object.kind === null) return undefined;
  const relations: Relation[] = [];
  for (const edge of model.index.linesAt(id)) {
    const ends = model.get(edge)?.ends;
    if (!ends || !at.drawn.has(edge)) continue;
    const other = ends[0] === id ? ends[1] : ends[0];
    if (!at.drawn.has(other)) continue;
    relations.push({ role: ends[0] === id ? "sends-to" : "receives-from", id: other, label: at.label(other), via: edge, viaLabel: state.objects.get(edge)?.label ?? null });
  }
  const where: string[] = [];
  if (object.group !== null && at.drawn.has(object.group)) {
    relations.push({ role: "inside", id: object.group, label: at.label(object.group) });
    where.push(`inside group ${quote(at.label(object.group))}`);
  }
  if (object.level !== null && at.drawn.has(object.level)) {
    relations.push({ role: "inside", id: object.level, label: at.label(object.level) });
    where.push(`inside ${quote(at.label(object.level))}`);
  }
  const sentences: string[] = [];
  if (object.hasInside) {
    const inner = model.level(id)?.nodes ?? [];
    const open = at.openPath.includes(id);
    if (open) for (const node of inner) if (at.drawn.has(node)) relations.push({ role: "contains", id: node, label: at.label(node) });
    sentences.push(open ? `It is open: the picture shows the ${plural(inner.length, "node")} inside it.` : `It holds a smaller flow of ${plural(inner.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: NOUNS[object.kind],
    kind: object.kind,
    ...definitionOf(model, id),
    where,
    told: ["inside"],
    packets: state.moment.packets.filter((packet) => packet.path.includes(id)).map((packet) => ({ label: packet.label, tone: packet.tone })),
    relations,
    sentences,
  };
}

function edgeFacts(model: FlowModel, id: string, at: SelectionAt, state: FlowState): ItemFacts | undefined {
  const object = model.get(id);
  if (!object?.ends) return undefined;
  const [from, to] = object.ends;
  const style = object.style ?? "sync";
  const relations: Relation[] = [];
  if (at.drawn.has(from)) relations.push({ role: "from", id: from, label: at.label(from) });
  if (at.drawn.has(to)) relations.push({ role: "to", id: to, label: at.label(to) });
  const where = [`from ${quote(at.label(from))} to ${quote(at.label(to))}`, STYLE_WORDS[style]];
  if (object.level !== null && at.drawn.has(object.level)) where.push(`inside ${quote(at.label(object.level))}`);
  const inner = innermostOpen(state.lasting);
  const sentences: string[] = [];
  if (inner !== null && isStub(model, id, state.lasting)) sentences.push(`It is drawn as a short stub at the frame of ${quote(at.label(inner))}, because its other end is outside that frame.`);
  return {
    type: "edge",
    noun: "Edge",
    ...definitionOf(model, id),
    extra: { style, from, to },
    where,
    told: ["from", "to"],
    packets: state.moment.packets.filter((packet) => packet.hops.some((hop) => hop.edge === id)).map((packet) => ({ label: packet.label, tone: packet.tone })),
    relations,
    sentences,
  };
}

function groupFacts(model: FlowModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const object = model.get(id);
  if (!object) return undefined;
  const members = (model.level(object.level)?.nodes ?? []).filter((node) => model.get(node)?.group === id && at.drawn.has(node));
  const where: string[] = [];
  if (object.level !== null && at.drawn.has(object.level)) where.push(`inside ${quote(at.label(object.level))}`);
  return {
    type: "group",
    noun: "Group",
    ...definitionOf(model, id),
    where,
    relations: members.map((node) => ({ role: "contains", id: node, label: at.label(node) })),
  };
}

function withStates(machine: FlowMachine, states: ReadonlyMap<number, FlowState>): FlowMachine {
  const view = Object.create(machine) as FlowMachine;
  view.state = (step: number): FlowState => states.get(step) ?? machine.state(step);
  return view;
}

export class FlowViewer {
  private readonly cache = new Map<string, FlowState>();

  constructor(private readonly engine: FlowEngine) {}

  lasting(open: string | null): FlowLasting {
    const openPath = openChain(this.engine.model, open);
    return { open, openPath, openNodes: new Set(openPath) };
  }

  viewed(step: number, open: string | null): FlowState {
    const state = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, step)));
    if (innermostOpen(state.lasting) === open) return state;
    const key = `${String(state.index)}|${open ?? ""}`;
    let known = this.cache.get(key);
    if (!known) {
      known = restate(this.engine.model.index as ObjectIndex<SceneObject>, this.engine.machine.hooks, state, this.lasting(open));
      this.cache.set(key, known);
    }
    return known;
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion, view: ViewOpening): FlowFrame {
    const model = this.engine.model;
    const machine = this.engine.machine;
    const to = this.viewed(step, view.to);
    const frame =
      step < 0
        ? settledFlowFrame(model, withStates(machine, new Map([[-1, to]])), -1, 0, motion, false)
        : computeFlowFrame(model, withStates(machine, new Map([[step - 1, this.viewed(step - 1, view.to)], [step, to]])), step, t, timeline, motion);
    const p = motion === "reduced" ? 1 : clamp01(view.p);
    const own = innermostOpen(this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, step))).lasting);
    const moving = view.from !== view.to && p < 1;
    const from = moving ? this.viewed(step, view.from) : to;
    const fadeOut = moving ? 1 - clamp01(2 * p) : 0;
    const fadeIn = moving ? clamp01(2 * p - 1) : 1;
    if (moving) {
      for (const [id, f] of frame.objects) {
        const was = from.drawn.has(id);
        const is = to.drawn.has(id);
        if (was === is) continue;
        frame.objects.set(id, { ...f, visible: is ? fadeIn * f.visible : fadeOut, entering: is ? "appear" : "disappear" });
      }
      for (const id of frame.open.keys()) {
        const was = from.lasting.openNodes.has(id);
        const is = to.lasting.openNodes.has(id);
        if (was !== is) frame.open.set(id, is ? motionCurve(clamp01(2 * p)) : 1 - motionCurve(clamp01(2 * p - 1)));
      }
      frame.forms = edgeForms(model, from.lasting, to.lasting, fadeOut, fadeIn);
    }
    const shown = (level: string | null): number => {
      const before = innermostOpen(from.lasting) === level;
      const after = innermostOpen(to.lasting) === level;
      if (before === after) return after ? 1 : 0;
      return after ? fadeIn : fadeOut;
    };
    frame.packets = frame.packets.flatMap((packet) => {
      const amount = shown(packet.level);
      return amount > 0 ? [{ ...packet, opacity: packet.opacity * amount }] : [];
    });
    frame.common = {
      ...frame.common,
      callouts: frame.common.callouts.flatMap((callout) => {
        const was = from.drawn.has(callout.at);
        const is = to.drawn.has(callout.at);
        if (!was && !is) return [];
        const before = moving && (!is || (was && p < 0.5));
        const amount = !moving ? 1 : before ? fadeOut : fadeIn;
        if (amount <= 0) return [];
        const state = before ? from : to;
        const open = innermostOpen(state.lasting);
        const inView = open === own ? undefined : { key: `open:${open ?? ""}`, frame: { ...frame, viewState: state } };
        return [{ ...callout, opacity: callout.opacity * amount, ...(inView ? { view: inView } : {}) }];
      }),
    };
    frame.viewState = to;
    return frame;
  }
}

export function flowSelection(engine: FlowEngine): SelectionSource<FlowFrame> {
  const model = engine.model;
  const viewer = new FlowViewer(engine);
  const levels = levelOrder(model);
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => levels.flatMap((ids) => ids.filter((id) => drawn.has(id))),
    label: (id, state) => labelOf(model, id, state),
    facts: (id, at) => {
      const state = at.state as FlowState;
      switch (model.get(id)?.type) {
        case "node":
          return nodeFacts(model, id, at, state);
        case "edge":
          return edgeFacts(model, id, at, state);
        case "group":
          return groupFacts(model, id, at);
        default:
          return undefined;
      }
    },
    drill: {
      openable: (id) => model.get(id)?.hasInside === true,
      holders: (id) => model.ancestors(id),
      open: (step) => innermostOpen(engine.state(step).lasting),
      drawn: (step, open) => viewer.viewed(step, open).drawn,
      frame: (step, t, timeline, motion, view) => viewer.frame(step, t, timeline, motion, view),
    },
  };
}

function stateAt(engine: FlowEngine, at: ViewAt<FlowFrame>): FlowState {
  return at.frame?.viewState ?? engine.state(Math.max(-1, Math.min(engine.stepCount - 1, at.step)));
}

function mixRect(a: Rect, b: Rect, m: number): Rect {
  if (m <= 0) return a;
  if (m >= 1) return b;
  return { x: mix(a.x, b.x, m), y: mix(a.y, b.y, m), width: mix(a.width, b.width, m), height: mix(a.height, b.height, m) };
}

function lineShape(id: string, route: LineRoute, status: string, more: readonly Rect[]): Shape {
  const label = route.label && route.labelAside ? (status === "idle" ? route.label : route.labelAside) : null;
  return { id, form: "line", points: sampleCubics(route.segments, LINE_SAMPLES), areas: [...(label ? [label] : []), ...more] };
}

export function flowShapes(engine: FlowEngine, layout: FlowLayout, at: ViewAt<FlowFrame>): Shape[] {
  const model = engine.model;
  const state = stateAt(engine, at);
  const lasting = state.lasting;
  const inner = innermostOpen(lasting);
  const drawn = state.drawn;
  const out: Shape[] = [];
  for (const [key, info] of model.levels) {
    const placed = layout.levels.get(key);
    for (const id of info.groups) {
      if (!drawn.has(id)) continue;
      const rect = layout.rects.get(id);
      for (const part of layout.parts.get(id) ?? (rect ? [rect] : [])) out.push({ id, form: "body", rect: part, radius: RADIUS.group });
    }
    const stubs: Shape[] = [];
    for (const id of info.edges) {
      if (!drawn.has(id)) continue;
      const status = state.objects.get(id)?.status ?? "idle";
      if (inner !== null && isStub(model, id, lasting)) {
        const stub = layout.stubs.get(id)?.get(inner);
        if (stub) stubs.push(lineShape(id, stub.route, status, [stub.nameRect]));
        continue;
      }
      const route = placed?.layout.edges.get(id);
      if (route && placed) out.push(lineShape(id, shiftRoute(route, placed.x, placed.y), status, []));
    }
    const frames: Shape[] = [];
    for (const id of info.nodes) {
      if (!drawn.has(id)) continue;
      const rect = layout.rects.get(id);
      if (!rect) continue;
      const frame = layout.frames.get(id);
      if (!frame) {
        out.push({ id, form: "body", rect, radius: RADIUS.node });
        continue;
      }
      const m = clamp01(at.frame?.open.get(id) ?? (id === inner ? 1 : 0));
      frames.push({ id, form: "body", rect: mixRect(rect, frame.rect, m), radius: mix(RADIUS.node, FRAME.radius, m) });
    }
    out.push(...frames, ...stubs);
  }
  return out;
}

export function flowBack(engine: FlowEngine, layout: FlowLayout, at: ViewAt<FlowFrame>): Spot | null {
  const inner = innermostOpen(stateAt(engine, at).lasting);
  if (inner === null) return null;
  const frame = layout.frames.get(inner);
  if (!frame || (at.frame?.open.get(inner) ?? 1) < 1) return null;
  return { x: frame.rect.x, y: frame.rect.y + frame.title / 2 };
}
