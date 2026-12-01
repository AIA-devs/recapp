import type { CameraRegion } from "../../core/frame.js";
import type { CalloutSide, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { badgeWidthFor, BADGE } from "../../render/facts.js";
import { HUD } from "../../render/hud-layout.js";
import { make } from "../../render/svg.js";
import type { TrEngine } from "./engine.js";
import type { TrFrame } from "./frame.js";
import { BOX, computeTrLayout, TR_TEXT, valueY, type ColumnBox, type RailBox, type TrLayout } from "./layout.js";
import type { TrModel } from "./model.js";
import { railText } from "./numbers.js";
import { AxesView, ColumnView, CursorView, GhostView, LinkView, RailView } from "./parts.js";
import type { TrState } from "./state.js";

const CAMERA_ROOM = 8;
const ANCHOR_ROOM = HUD.textAnchorRoom;
const POINT_HALF = 4.5;

export class TrView implements SceneView<TrFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: TrLayout;
  private readonly model: TrModel;
  private readonly columns = new Map<string, ColumnView>();
  private readonly links: LinkView[] = [];
  private readonly rails = new Map<string, RailView>();
  private readonly ghosts = new Map<string, GhostView>();
  private readonly cursor: CursorView;
  private readonly obstacleCache = new Map<number, Obstacles>();
  private readonly titled: boolean;

  constructor(
    readonly engine: TrEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    const model = engine.model;
    this.model = model;
    this.titled = model.scene.steps.some((step) => step.title !== undefined);
    this.layout = computeTrLayout(model, env.measure, engine.axis);
    this.element = make(doc, "g", { class: "rv-scene rv-tr-scene" });
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const layer = () => make(doc, "g", {}, this.content);
    const axesLayer = layer();
    const railLayer = layer();
    const linkLayer = layer();
    const columnLayer = layer();
    const ghostLayer = layer();
    const cursorLayer = layer();
    const layout = this.layout;
    new AxesView(doc, axesLayer, layout, model.scene, valueY(layout.area, layout.axis, 0));
    const railLine = { x1: layout.area.x, x2: layout.area.x + layout.area.width };
    for (const rail of model.rails) {
      const box = layout.rails.get(rail.id);
      if (box) this.rails.set(rail.id, new RailView(doc, railLayer, rail.id, box, railLine, env, (label) => railText(label, model.scene.better, rail.value, model.unit)));
    }
    const railIds = model.rails.map((rail) => rail.id);
    model.iterations.forEach((iteration, i) => {
      const box = layout.columns.get(iteration.id) as ColumnBox;
      this.columns.set(iteration.id, new ColumnView(doc, columnLayer, iteration.id, box, layout, railIds, model.scene.standing, iteration.failed ?? null, env));
      const before = model.iterations[i - 1];
      const beforeBox = before ? layout.columns.get(before.id) : undefined;
      if (before && beforeBox && beforeBox.point && box.point) this.links.push(new LinkView(doc, linkLayer, beforeBox, box));
    });
    for (const ghost of model.ghosts) {
      const box = layout.ghosts.get(ghost.id);
      if (box) this.ghosts.set(ghost.id, new GhostView(doc, ghostLayer, ghost.id, box, env));
    }
    this.cursor = new CursorView(doc, cursorLayer, layout, model);
  }

  fits(): boolean {
    return true;
  }

  private state(step: number): TrState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private text(width: number, y: number, x: number, anchor: "start" | "middle" | "end", line: number): Rect {
    const left = anchor === "start" ? x : anchor === "middle" ? x - width / 2 : x - width;
    return { x: left - 2, y: y - line / 2, width: width + 4, height: line };
  }

  private railLabel(box: RailBox, id: string, state: TrState): Rect {
    const rail = this.model.railById(id);
    const label = state.objects.get(id)?.label ?? rail?.label ?? "";
    const text = rail ? railText(label, this.model.scene.better, rail.value, this.model.unit) : label;
    return { x: box.labelX, y: box.labelY - TR_TEXT.rail.line / 2, width: Math.max(1, this.env.measure.width(text, TR_TEXT.rail)), height: TR_TEXT.rail.line };
  }

  private railBadge(box: RailBox, state: TrState, id: string): Rect | null {
    const badge = state.objects.get(id)?.badge ?? null;
    if (badge === null) return null;
    const label = this.railLabel(box, id, state);
    return { x: label.x + label.width + BOX.badgeGap, y: box.labelY - BADGE.height / 2, width: badgeWidthFor(badge, this.env.measure), height: BADGE.height };
  }

  private labelRect(box: ColumnBox, id: string, state: TrState): Rect {
    const width = this.env.measure.width(state.objects.get(id)?.label ?? "", TR_TEXT.axisLabel);
    return this.text(width, box.labelY, box.centre, "middle", TR_TEXT.axisLabel.line);
  }

  private yLabelRect(): Rect {
    return this.text(this.env.measure.width(this.model.scene.y.label, TR_TEXT.yLabel), this.layout.yLabel.y, this.layout.yLabel.x, "start", TR_TEXT.yLabel.line);
  }

  private regionOf(id: string, state: TrState): Rect | undefined {
    const layout = this.layout;
    const type = this.model.typeOf(id);
    if (type === "iteration") return layout.columns.get(id)?.rect;
    if (type === "ghost") return layout.ghosts.get(id)?.rect;
    if (type === "rail") {
      const box = layout.rails.get(id);
      if (!box) return undefined;
      const badge = this.railBadge(box, state, id);
      return union([{ x: layout.area.x, y: box.y - 1, width: layout.area.width, height: 2 }, this.railLabel(box, id, state), ...(badge ? [badge] : [])]);
    }
    return undefined;
  }

  private withAxis(rect: Rect | undefined): Rect | undefined {
    if (!rect) return rect;
    const area = this.layout.area;
    const touches = rect.x < area.x + area.width && rect.x + rect.width > area.x && rect.y < area.y + area.height && rect.y + rect.height > area.y;
    return touches ? union([rect, ...this.layout.tickRects]) : rect;
  }

  private headRects(state: TrState): Rect[] {
    const out: Rect[] = [this.yLabelRect()];
    for (const [id, box] of this.layout.ghosts) if (state.drawn.has(id)) out.push(box.rect);
    for (const [id, box] of this.layout.columns) {
      const badge = state.objects.get(id)?.badge ?? null;
      if (state.drawn.has(id) && badge !== null) out.push(this.columns.get(id)?.badgeRect(badge) ?? box.rect);
    }
    return out;
  }

  private lift(rect: Rect, state: TrState): Rect {
    if (!this.titled) return rect;
    const above = this.headRects(state).filter((head) => head.y < rect.y);
    return above.length === 0 ? rect : union([rect, ...above]);
  }

  bounds(region: CameraRegion, at: ViewAt<TrFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const state = this.state(at.step);
    const rects = region.ids.flatMap((id) => {
      const rect = this.withAxis(this.regionOf(id, state));
      return rect ? [rect] : [];
    });
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: this.lift(inflate(union(rects), CAMERA_ROOM), state), scale: 1 };
  }

  anchor(id: string, at: ViewAt<TrFrame>): Rect | undefined {
    const state = this.state(at.step);
    const type = this.model.typeOf(id);
    if (type === "iteration") {
      const box = this.layout.columns.get(id);
      return box ? { x: box.centre - 8, y: box.rect.y, width: 16, height: 4 } : undefined;
    }
    if (type === "rail") {
      const box = this.layout.rails.get(id);
      return box ? inflate(this.railLabel(box, id, state), ANCHOR_ROOM) : undefined;
    }
    if (type === "ghost") return this.layout.ghosts.get(id)?.rect;
    return undefined;
  }

  calloutSide(id: string): CalloutSide | null {
    return this.model.typeOf(id) === "rail" ? "right" : null;
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const layout = this.layout;
    const model = this.model;
    const rects: Rect[] = [this.yLabelRect(), ...layout.tickRects, this.text(this.env.measure.width("standing", TR_TEXT.standingWord), layout.standingWord.y, layout.standingWord.x, "end", TR_TEXT.standingWord.line)];
    if (layout.xLabel && model.scene.x) rects.push(this.text(this.env.measure.width(model.scene.x.label, TR_TEXT.xLabel), layout.xLabel.y, layout.xLabel.x, "middle", TR_TEXT.xLabel.line));
    const lines: Point[][] = [[{ x: layout.area.x, y: layout.area.y }, { x: layout.area.x, y: layout.area.y + layout.area.height }]];
    let run: Point[] = [];
    for (const iteration of model.iterations) {
      const box = layout.columns.get(iteration.id) as ColumnBox;
      if (!state.drawn.has(iteration.id)) {
        if (run.length > 1) lines.push(run);
        run = [];
        continue;
      }
      rects.push(this.labelRect(box, iteration.id, state), { x: box.band.x, y: box.band.y + 4, width: box.band.width, height: box.band.height - 8 });
      const badge = state.objects.get(iteration.id)?.badge ?? null;
      if (badge !== null) rects.push(this.columns.get(iteration.id)?.badgeRect(badge) ?? box.rect);
      if (box.point && box.value) {
        rects.push(inflate({ x: box.point.x - POINT_HALF, y: box.point.y - POINT_HALF, width: 2 * POINT_HALF, height: 2 * POINT_HALF }, 2), inflate(box.value.rect, 2));
        run.push({ x: box.point.x, y: box.point.y });
      } else {
        if (run.length > 1) lines.push(run);
        run = [];
        if (box.failed) rects.push(box.failed.rect);
      }
    }
    if (run.length > 1) lines.push(run);
    for (const [id, box] of layout.rails) {
      if (!state.drawn.has(id)) continue;
      rects.push(inflate(this.railLabel(box, id, state), 2));
      const badge = this.railBadge(box, state, id);
      if (badge) rects.push(badge);
      lines.push([{ x: layout.area.x, y: box.y }, { x: layout.area.x + layout.area.width, y: box.y }]);
    }
    for (const [id, box] of layout.ghosts) if (state.drawn.has(id)) rects.push(box.rect);
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: TrFrame): void {
    for (const [id, view] of this.rails) view.draw(frame.objects.get(id));
    for (const [id, view] of this.columns) view.draw(frame.objects.get(id), frame.columns.get(id));
    for (const link of this.links) link.draw(frame.objects.get(link.from.id), frame.objects.get(link.to.id));
    for (const [id, view] of this.ghosts) view.draw(frame.objects.get(id));
    this.cursor.draw(frame.cursor);
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.columns.values()) out.push(...view.covers());
    for (const view of this.rails.values()) out.push(...view.covers());
    return out;
  }

  shapes(at: ViewAt<TrFrame>): Shape[] {
    const state = this.state(at.step);
    const layout = this.layout;
    const out: Shape[] = [];
    for (const [id, box] of layout.columns) if (state.drawn.has(id)) out.push({ id, form: "inset", rect: box.rect });
    for (const [id, box] of layout.rails) {
      if (!state.drawn.has(id)) continue;
      const x1 = layout.area.x;
      const x2 = layout.area.x + layout.area.width;
      out.push({ id, form: "line", points: [{ x: x1, y: box.y }, { x: (x1 + x2) / 2, y: box.y }, { x: x2, y: box.y }], areas: [inflate(this.railLabel(box, id, state), 2)] });
    }
    for (const [id, box] of layout.ghosts) if (state.drawn.has(id)) out.push({ id, form: "body", rect: box.rect, radius: 8 });
    return out;
  }

  destroy(): void {
    this.element.remove();
  }
}

