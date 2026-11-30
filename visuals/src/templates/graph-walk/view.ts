import { type CameraRegion } from "../../core/frame.js";
import { loopPhase } from "../../core/object-frames.js";
import type { CalloutSide, CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, Spot, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point, type Polyline } from "../../layout/geometry.js";
import { make } from "../../render/svg.js";
import { EdgeView, GhostView, type EdgePaint } from "./edges.js";
import type { GwEngine } from "./engine.js";
import { tween } from "../../core/frame.js";
import type { ChipDraw, GwFrame, ObjectFrame } from "./frame.js";
import { HopLayer } from "./hops.js";
import { computeGwLayout, S, STYLE, type GwLayout } from "./layout.js";
import { NodeView, type NodePaint } from "./nodes.js";
import { OpenView } from "./opens.js";
import { ChipView, PanelView, chipCentre, slotRect } from "./panel.js";
import { gwBack, gwShapes, innerRect, labelOf, worldRect } from "./select.js";
import type { GwState } from "./state.js";
import type { Fill } from "./state.js";

function bbox(points: readonly Point[]): Rect {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return Number.isFinite(x0) ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : { x: 0, y: 0, width: 0, height: 0 };
}

const CAMERA_ROOM = 10;

export class GwView implements SceneView<GwFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: GwLayout;
  private readonly nodes = new Map<string, NodeView>();
  private readonly edges = new Map<string, EdgeView>();
  private readonly ghosts = new Map<string, GhostView>();
  private readonly chips = new Map<string, ChipView[]>();
  private readonly opens = new Map<string, OpenView>();
  private readonly panel: PanelView | null;
  private readonly hops: HopLayer;
  private readonly polys = new Map<string, Polyline>();
  private readonly obstacleCache = new Map<string, Obstacles>();
  private readonly insideShown = new Map<string, number>();

  constructor(
    readonly engine: GwEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    const model = engine.model;
    this.layout = computeGwLayout(model, engine.machine, env.measure);
    this.element = make(doc, "g", { class: "rv-scene rv-graph-walk" });
    const defs = make(doc, "defs", {}, this.element);
    const prefix = env.idPrefix;
    const patterns = { dots: `url(#${prefix}-gw-dots)`, dotsPaper: `url(#${prefix}-gw-dots-paper)`, hatch: `url(#${prefix}-gw-hatch)` };
    for (const [id, cls] of [[`${prefix}-gw-dots`, "rv-gw-dot"], [`${prefix}-gw-dots-paper`, "rv-gw-dot-paper"]] as const) {
      const pattern = make(doc, "pattern", { id, width: 5, height: 5, patternUnits: "userSpaceOnUse" }, defs);
      make(doc, "circle", { cx: 1.6, cy: 1.6, r: 0.9, class: cls }, pattern);
      make(doc, "circle", { cx: 4.1, cy: 4.1, r: 0.9, class: cls }, pattern);
    }
    const hatch = make(doc, "pattern", { id: `${prefix}-gw-hatch`, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, hatch);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const panelLayer = make(doc, "g", {}, this.content);
    const ghostLayer = make(doc, "g", {}, this.content);
    const edgeLayer = make(doc, "g", {}, this.content);
    const nodeLayer = make(doc, "g", {}, this.content);
    const chipLayer = make(doc, "g", {}, this.content);
    const hopLayer = make(doc, "g", {}, this.content);
    const openLayer = make(doc, "g", {}, this.content);
    const plan = this.layout.plan;
    const state = engine.state(-1);
    const header = typeof model.scene.queue.visited === "string" ? model.scene.queue.visited : null;
    this.panel = this.layout.panel ? new PanelView(doc, panelLayer, this.layout.panel, model.queueId, header, env) : null;
    for (const [id, geo] of this.layout.ghosts) this.ghosts.set(id, new GhostView(doc, ghostLayer, geo, id, env));
    for (const id of model.edges) {
      const geo = this.layout.edges.get(id);
      const def = model.edge(id);
      if (!geo || !def) continue;
      const labelWidth = Math.max(0, ...(plan.edges.get(id)?.labels ?? []).map((text) => env.measure.width(text, STYLE.edge)));
      const weight = def.weight === undefined ? null : typeof def.weight === "number" ? String(def.weight) : def.weight;
      const view = new EdgeView(doc, edgeLayer, geo, model.directed, def.count, weight, labelWidth, model.isHolder(id), env);
      this.edges.set(id, view);
      this.polys.set(id, view.poly);
    }
    for (const id of model.nodes) {
      const geo = this.layout.nodes.get(id);
      if (!geo) continue;
      const valueWidth = geo.size.plate.value > 0 ? (geo.size.plate.value - 1.2) * S : 0;
      this.nodes.set(id, new NodeView(doc, nodeLayer, geo, model.isHolder(id), env, patterns, model.scene.taintLabel, valueWidth));
      const panelGeo = this.layout.panel;
      if (panelGeo) {
        const label = plan.nodes.get(id)?.labels[0] ?? id;
        this.chips.set(id, [0, 1].map(() => new ChipView(doc, chipLayer, id, panelGeo.chip, label, patterns, env)));
      }
    }
    this.hops = new HopLayer(doc, hopLayer, env);
    for (const [id, geo] of this.layout.opens) {
      const instance = model.anatomies.get(id);
      this.opens.set(id, new OpenView(doc, openLayer, geo, model.edge(id) ? labelOf(model, id, state) : model.label(id), env, instance ? { model: instance.model, hatch: patterns.hatch } : null));
    }
  }

  fits(): boolean {
    return true;
  }

  private state(step: number): GwState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private stateAt(at: ViewAt<GwFrame>): GwState {
    return at.frame?.viewState ?? this.state(at.step);
  }

  private rectOf(id: string, state: GwState): Rect | undefined {
    const model = this.engine.model;
    const open = state.lasting.open;
    if (open !== null) {
      const geo = this.layout.opens.get(open);
      if (geo && (id === open || model.get(id)?.holder === open)) return inflate(model.get(id)?.kind === "inner" ? (innerRect(model, geo, id) ?? worldRect(geo, geo.inside)) : worldRect(geo, geo.frame), 4);
      return undefined;
    }
    const node = this.layout.nodes.get(id);
    if (node) return inflate(node.col, CAMERA_ROOM);
    const edge = this.layout.edges.get(id);
    if (edge) return inflate(union([bbox(edge.poly), ...[edge.label, edge.failure, edge.ghost, edge.place].filter((r): r is Rect => r !== null)]), CAMERA_ROOM / 2);
    const ghost = this.layout.ghosts.get(id);
    if (ghost) return inflate(ghost, CAMERA_ROOM);
    if (id === model.queueId && this.layout.panel) return inflate(this.layout.panel.rect, CAMERA_ROOM / 2);
    return undefined;
  }

  bounds(region: CameraRegion, at: ViewAt<GwFrame>): Framing {
    const state = this.stateAt(at);
    if (region.kind === "open") {
      const geo = this.layout.opens.get(region.id);
      return geo ? { rect: inflate(geo.bounds, 4), scale: geo.scale } : { rect: this.layout.bounds, scale: 1 };
    }
    if (region.kind === "all") {
      const open = state.lasting.open;
      const geo = open !== null ? this.layout.opens.get(open) : undefined;
      return geo ? { rect: inflate(geo.bounds, 4), scale: geo.scale } : { rect: this.layout.bounds, scale: 1 };
    }
    const rects: Rect[] = [];
    for (const id of region.ids) {
      const rect = this.rectOf(id, state);
      if (rect) rects.push(rect);
    }
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    const open = state.lasting.open !== null ? this.layout.opens.get(state.lasting.open) : undefined;
    return { rect: union(rects), scale: open ? open.scale : 1 };
  }

  anchor(id: string, at: ViewAt<GwFrame>): Rect | undefined {
    const model = this.engine.model;
    const state = this.stateAt(at);
    const open = state.lasting.open;
    if (open !== null) {
      const geo = this.layout.opens.get(open);
      if (!geo) return undefined;
      if (id === open) return worldRect(geo, geo.title);
      return model.get(id)?.holder === open ? (innerRect(model, geo, id) ?? worldRect(geo, geo.inside)) : undefined;
    }
    const node = this.layout.nodes.get(id);
    if (node) return node.body;
    const edge = this.layout.edges.get(id);
    if (edge) return edge.label ?? { x: edge.mid.x - 1, y: edge.mid.y - 1, width: 2, height: 2 };
    const ghost = this.layout.ghosts.get(id);
    if (ghost) return ghost;
    if (id === model.queueId && this.layout.panel) return this.layout.panel.title;
    return undefined;
  }

  obstacles(step: number): Obstacles {
    const state = this.state(step);
    const key = `${String(step)}|${state.lasting.open ?? ""}`;
    const known = this.obstacleCache.get(key);
    if (known) return known;
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    const open = state.lasting.open;
    if (open !== null) {
      const geo = this.layout.opens.get(open);
      if (geo) {
        rects.push(worldRect(geo, geo.title));
        for (const stub of geo.stubs) rects.push(worldRect(geo, stub.at));
        const instance = this.engine.model.anatomies.get(open);
        if (instance && geo.anatomy) {
          for (const id of state.drawn) {
            const kind = instance.model.kindOf(id);
            if (kind === undefined || kind === "whole" || kind === "figure" || kind === "term") continue;
            const rect = innerRect(this.engine.model, geo, id);
            if (rect) rects.push(inflate(rect, 3));
          }
        }
      }
    } else {
      for (const [id, node] of this.layout.nodes) {
        if (!state.drawn.has(id)) continue;
        rects.push(inflate(node.body, 4));
        if (node.plate) rects.push(node.plate);
        if (node.tab) rects.push(node.tab);
      }
      for (const [id, edge] of this.layout.edges) {
        if (!state.drawn.has(id)) continue;
        for (const r of [edge.label, edge.failure]) if (r) rects.push(inflate(r, 2));
        lines.push(edge.poly);
      }
      for (const [id, rect] of this.layout.ghosts) if (state.drawn.has(id)) rects.push(rect);
      if (this.layout.panel && state.drawn.has(this.engine.model.queueId)) rects.push(this.layout.panel.rect);
    }
    const out = { rects, lines };
    this.obstacleCache.set(key, out);
    return out;
  }

  draw(frame: GwFrame, _camera: CameraState): void {
    const model = this.engine.model;
    const state = this.stateAt({ step: frame.step, frame });
    const phase = loopPhase(frame.t, frame.motion);
    const open = frame.open;
    const ends = new Map<string, { edge: string; side: "from" | "to" }>();
    for (const edgeId of [open.from, open.to]) {
      const edge = edgeId === null ? undefined : model.edge(edgeId);
      if (!edge) continue;
      ends.set(edge.from, { edge: edgeId as string, side: "from" });
      ends.set(edge.to, { edge: edgeId as string, side: "to" });
    }
    const dummy = (id: string): ObjectFrame => ({ id, visible: 1, entering: null, dim: 0, status: tween("idle", "idle", 1), badge: tween(null, null, 1), label: tween(null, null, 1), sublabel: tween(null, null, 1), mark: tween(null, null, 1), pulses: [] });
    for (const [id, view] of this.nodes) {
      const f = frame.objects.get(id) ?? dummy(id);
      let visible = f.visible;
      let transform: NodePaint["transform"] = null;
      let morph = 0;
      const end = ends.get(id);
      if (end) {
        visible = 1;
        const geo = this.layout.opens.get(end.edge);
        const form = open.holders.get(end.edge);
        if (geo?.ends && form && form.morph > 0) {
          const local = end.side === "from" ? geo.ends.from : geo.ends.to;
          const body = view.bodyBox;
          const cx = geo.origin.x + (local.x + local.width / 2) * geo.scale;
          const cy = geo.origin.y + (local.y + view.geo.body.height / 2) * geo.scale;
          const stub = { x: cx - (body.x + body.width / 2) * geo.scale, y: cy - (body.y + body.height / 2) * geo.scale, k: geo.scale };
          const m = form.morph;
          transform = { x: view.origin.x + (stub.x - view.origin.x) * m, y: view.origin.y + (stub.y - view.origin.y) * m, k: 1 + (stub.k - 1) * m };
        }
      }
      const holderForm = open.holders.get(id);
      if (holderForm) morph = holderForm.morph;
      const paint: NodePaint = { frame: f, visible, fill: frame.fills.get(id) ?? tween<Fill>("none", "none", 1), taint: frame.taint.get(id) ?? 0, tabs: frame.tabs.get(id) ?? [], value: frame.values.get(id) ?? tween<string | null>(null, null, 1), transform, morph, busyPhase: phase };
      view.draw(paint);
    }
    for (const [id, view] of this.edges) {
      const f = frame.objects.get(id) ?? dummy(id);
      const label = f.label;
      const form = open.holders.get(id);
      const paint: EdgePaint = { frame: f, visible: f.visible * (1 - Math.min(1, form?.morph ?? 0)), failure: frame.failures.get(id) ?? tween<string | null>(null, null, 1), label };
      view.draw(paint);
    }
    for (const [id, view] of this.ghosts) view.draw(frame.objects.get(id) ?? dummy(id));
    const queueFrame = frame.objects.get(model.queueId) ?? dummy(model.queueId);
    this.panel?.draw({ ...queueFrame, dim: 0 });
    const layoutPanel = this.layout.panel;
    if (layoutPanel) {
      const rests: Rect[] = [];
      for (const draws of frame.chips.values()) for (const d of draws) if (d.from === d.to || (d.from.column === d.to.column && d.from.index === d.to.index)) if (d.opacity > 0.5) rests.push(slotRect(layoutPanel, d.from));
      for (const id of model.nodes) {
        const views = this.chips.get(id);
        const draws: ChipDraw[] = frame.chips.get(id) ?? [];
        views?.forEach((view, i) => {
          const d = draws[i];
          if (!d || queueFrame.visible <= 0) {
            view.draw({ x: 0, y: 0 }, tween<Fill>("none", "none", 1), 0, 0);
            return;
          }
          const moving = !(d.from.column === d.to.column && d.from.index === d.to.index);
          const own = slotRect(layoutPanel, d.from);
          const others = rests.filter((r) => r !== own);
          view.lift(moving);
          view.draw(chipCentre(layoutPanel, d, others), frame.fills.get(id) ?? tween<Fill>("none", "none", 1), frame.taint.get(id) ?? 0, d.opacity * queueFrame.visible);
        });
      }
    }
    const walk = state.lasting.walk;
    this.hops.draw(open.to !== null ? [] : frame.hops, this.polys, (node) => walk.queue.indexOf(node) + 1 || null, open.graph);
    for (const [id, view] of this.opens) {
      const inside = open.holders.get(id)?.inside ?? 0;
      this.insideShown.set(id, inside);
      view.draw(inside, frame);
    }
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.edges.values()) out.push(...view.covers());
    for (const view of this.nodes.values()) out.push(...view.covers());
    if (this.panel) out.push(...this.panel.covers());
    for (const [id, view] of this.opens) out.push(...view.covers(this.insideShown.get(id) ?? 0));
    return out;
  }

  shapes(at: ViewAt<GwFrame>): Shape[] {
    return gwShapes(this.engine, this.layout, at);
  }

  back(at: ViewAt<GwFrame>): Spot | null {
    return gwBack(this.engine, this.layout, at);
  }

  calloutSide(): CalloutSide | null {
    return null;
  }

  destroy(): void {
    this.element.remove();
  }
}
