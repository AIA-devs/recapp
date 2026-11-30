import type { CameraRegion } from "../../core/frame.js";
import type { CalloutSide, CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { badgeWidthFor } from "../../render/facts.js";
import { HUD } from "../../render/hud-layout.js";
import { make, round, setAttr } from "../../render/svg.js";
import { PlotFrameView, TileView } from "../chart/parts.js";
import { arrowRoute } from "./arrow.js";
import type { RangeEngine } from "./engine.js";
import { settledRangeFrame, type RangeFrame } from "./frame.js";
import { baselineOf, barHeight, BOX, computeRangeLayout, RANGE_TEXT, realMetrics, type RangeLayout } from "./layout.js";
import type { RangeModel } from "./model.js";
import { withinText } from "./numbers.js";
import { ArrowView, BandView, CursorView, drawAxes, GhostView, RowView } from "./parts.js";
import { SIDE_LIST, type RangeState } from "./state.js";

const DASH = "—";

function quietOf(number: { from: string; to: string; p: number }): number {
  if (number.from === number.to) return number.from === DASH ? 1 : 0;
  if (number.from === DASH) return 1 - number.p;
  return number.to === DASH ? number.p : 0;
}

const CAMERA_ROOM = 8;
const ANCHOR_ROOM = HUD.textAnchorRoom;

export class RangeView implements SceneView<RangeFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: RangeLayout;
  private readonly model: RangeModel;
  private readonly frameView: PlotFrameView;
  private readonly tiles = new Map<string, TileView>();
  private readonly bands = new Map<string, BandView>();
  private readonly rows = new Map<string, RowView>();
  private readonly ghosts = new Map<string, GhostView>();
  private readonly arrows = new Map<string, ArrowView>();
  readonly cursor: CursorView;
  private readonly settledCache = new Map<number, RangeFrame>();
  private readonly obstacleCache = new Map<number, Obstacles>();
  private readonly titled: boolean;
  private readonly patterns: SVGPatternElement[] = [];
  private zoom = NaN;

  constructor(
    readonly engine: RangeEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    const model = engine.model;
    this.model = model;
    this.titled = model.scene.steps.some((step) => step.title !== undefined);
    this.layout = computeRangeLayout(model, engine.states, realMetrics(env.measure));
    const layout = this.layout;
    this.element = make(doc, "g", { class: "rv-scene rv-range-scene" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-range-hatch`;
    const tileHatch = `${env.idPrefix}-range-tile-hatch`;
    for (const [id, cls] of [[hatchId, "rv-chart-hatch-line"], [tileHatch, "rv-hatch-line"]] as const) {
      const pattern = make(doc, "pattern", { id, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
      make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: cls }, pattern);
      this.patterns.push(pattern);
    }
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const layer = () => make(doc, "g", {}, this.content);
    const frameBack = layer();
    const axisLayer = layer();
    const body = layer();
    const cursorLine = layer();
    const arrowLayer = layer();
    const labels = layer();
    const cursorText = layer();
    const tileLayer = layer();
    const rowLayer = layer();
    const ghostLayer = layer();
    const frameFront = layer();
    for (const tile of model.tiles) {
      const box = layout.tiles.get(tile.id);
      if (box) this.tiles.set(tile.id, new TileView(doc, tileLayer, tile.id, box.rect, layout.tileRows, tile, null, env, `url(#${tileHatch})`));
    }
    for (const row of model.comparisons) {
      const box = layout.rows.get(row.id);
      if (box) this.rows.set(row.id, new RowView(doc, rowLayer, row.id, box, env));
    }
    for (const ghost of model.ghosts) {
      const box = layout.ghosts.get(ghost.id);
      if (box) this.ghosts.set(ghost.id, new GhostView(doc, ghostLayer, ghost.id, box, env));
    }
    const plot = layout.plot;
    this.frameView = new PlotFrameView(doc, frameBack, frameFront, model.plot.id, plot.frame, env);
    drawAxes(doc, axisLayer, model, plot);
    for (const band of model.bands) {
      const box = plot.bands.get(band.id);
      if (box) this.bands.set(band.id, new BandView(doc, { body, labels }, band.id, box, plot, band.value, env, `url(#${hatchId})`));
    }
    this.cursor = new CursorView(doc, cursorLine, cursorText, model, plot, env);
    for (const side of SIDE_LIST) this.arrows.set(side, new ArrowView(doc, arrowLayer, side));
  }

  fits(): boolean {
    return true;
  }

  calloutSide(id: string): CalloutSide | null {
    return this.model.typeOf(id) === "comparison" ? "right" : null;
  }

  private state(step: number): RangeState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private settled(step: number): RangeFrame {
    const clamped = Math.min(this.engine.stepCount - 1, Math.max(-1, step));
    let frame = this.settledCache.get(clamped);
    if (!frame) {
      frame = settledRangeFrame(this.model, this.engine.machine, clamped, 0, "full", clamped >= 0);
      this.settledCache.set(clamped, frame);
    }
    return frame;
  }

  private titleRects(state: RangeState): Rect[] {
    const f = this.layout.plot.frame;
    const own = state.objects.get(this.model.plot.id);
    const title = this.env.measure.width(own?.label ?? "", RANGE_TEXT.title);
    const out: Rect[] = [{ x: f.x + 11 - 2, y: f.y + 6, width: title + 4 + 13.5, height: BOX.titleBar - 12 }];
    const badge = own?.badge ?? null;
    if (badge !== null) {
      const width = badgeWidthFor(badge, this.env.measure);
      out.push({ x: f.x + f.width - 18 + 8 - width, y: f.y + BOX.titleBar / 2 - 10, width, height: 20 });
    }
    return out;
  }

  private barRect(id: string): Rect | undefined {
    const box = this.layout.plot.bands.get(id);
    const band = this.model.bandOf(id);
    if (!box || !band) return undefined;
    const height = barHeight(this.layout.plot, band.value);
    return { x: box.bar.x, y: baselineOf(this.layout.plot) - height, width: box.bar.width, height };
  }

  private bandRegion(id: string): Rect | undefined {
    const box = this.layout.plot.bands.get(id);
    const plot = this.layout.plot;
    if (!box) return undefined;
    const column: Rect = { x: box.bar.x, y: plot.area.y, width: box.bar.width, height: plot.area.height };
    const strip: Rect = { x: box.bar.x, y: baselineOf(plot), width: box.bar.width, height: BOX.line };
    return union([column, strip, ...(box.extent ? [box.extent] : [])]);
  }

  private cursorRects(state: RangeState, frame: RangeFrame): Rect[] {
    return this.cursor.rects(frame.cursor).length > 0 ? this.cursor.rects(frame.cursor) : this.cursorPlaced(state);
  }

  private cursorPlaced(state: RangeState): Rect[] {
    const at = state.lasting.cursor;
    if (at === null) return [];
    const out: Rect[] = [];
    const tab = this.cursor.placeTab(at, String(at));
    if (tab) out.push(tab);
    const readout = this.cursor.placeReadout(at, String(this.model.activeValue(at)));
    if (readout) out.push(readout);
    return out;
  }

  private headRects(state: RangeState, frame: RangeFrame): Rect[] {
    const out: Rect[] = [];
    for (const [id, box] of this.layout.tiles) if (state.drawn.has(id)) out.push(box.rect);
    for (const [id, rect] of this.layout.ghosts) if (state.drawn.has(id)) out.push(rect);
    for (const [id, box] of this.layout.rows) if (state.drawn.has(id)) out.push(box.rect);
    const plot = this.layout.plot;
    out.push(...this.titleRects(state), plot.quantity, ...this.cursorRects(state, frame));
    for (const [id, box] of plot.bands) if (box.extent && state.drawn.has(id)) out.push(box.extent);
    return out;
  }

  private lift(rect: Rect, state: RangeState, frame: RangeFrame): Rect {
    if (!this.titled) return rect;
    const above = this.headRects(state, frame).filter((head) => head.y < rect.y);
    return above.length === 0 ? rect : union([rect, ...above]);
  }

  private regionOf(id: string): Rect | undefined {
    switch (this.model.typeOf(id)) {
      case "tile":
        return this.layout.tiles.get(id)?.rect;
      case "comparison":
        return this.layout.rows.get(id)?.rect;
      case "ghost":
        return this.layout.ghosts.get(id);
      case "plot":
        return this.layout.plot.frame;
      case "band":
        return this.bandRegion(id);
      default:
        return undefined;
    }
  }

  bounds(region: CameraRegion, at: ViewAt<RangeFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const frame = at.frame ?? this.settled(at.step);
    const state = this.state(at.step);
    const rects = region.ids.flatMap((id) => {
      const rect = this.regionOf(id);
      return rect ? [rect] : [];
    });
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: this.lift(inflate(union(rects), CAMERA_ROOM), state, frame), scale: 1 };
  }

  anchor(id: string): Rect | undefined {
    switch (this.model.typeOf(id)) {
      case "tile":
        return this.layout.tiles.get(id)?.rect;
      case "comparison":
        return this.layout.rows.get(id)?.rect;
      case "ghost":
        return this.layout.ghosts.get(id);
      case "plot": {
        const title = this.frameView.titleRect();
        return { x: title.x - ANCHOR_ROOM, y: title.y + 4, width: title.width + 2 * ANCHOR_ROOM, height: title.height - 8 };
      }
      case "band": {
        const bar = this.barRect(id);
        const box = this.layout.plot.bands.get(id);
        if (!bar || !box) return undefined;
        return union([bar, ...(box.extent ? [box.extent] : [])]);
      }
      default:
        return undefined;
    }
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const frame = this.settled(step);
    const plot = this.layout.plot;
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const [id, view] of this.tiles) {
      if (!state.drawn.has(id)) continue;
      rects.push(...view.textRects());
      const badge = state.objects.get(id)?.badge ?? null;
      if (badge !== null) rects.push({ x: view.rect.x + view.rect.width + 8 - badgeWidthFor(badge, this.env.measure), y: view.rect.y - 10, width: badgeWidthFor(badge, this.env.measure), height: 20 });
    }
    for (const [id, box] of this.layout.rows) if (state.drawn.has(id)) rects.push(box.rect);
    for (const [id, rect] of this.layout.ghosts) if (state.drawn.has(id)) rects.push(rect);
    const f = plot.frame;
    lines.push([{ x: f.x, y: f.y }, { x: f.x + f.width, y: f.y }, { x: f.x + f.width, y: f.y + f.height }, { x: f.x, y: f.y + f.height }, { x: f.x, y: f.y }]);
    rects.push(...this.titleRects(state), ...plot.statics, ...this.cursorRects(state, frame));
    lines.push([{ x: plot.area.x, y: plot.area.y }, { x: plot.area.x, y: baselineOf(plot) }], [{ x: plot.area.x, y: baselineOf(plot) }, { x: plot.area.x + plot.area.width, y: baselineOf(plot) }]);
    for (const [id, box] of plot.bands) {
      if (!state.drawn.has(id)) continue;
      const bar = this.barRect(id);
      if (bar) rects.push(bar);
      if (box.extent) rects.push(inflate(box.extent, 2));
    }
    const at = state.lasting.cursor;
    if (at !== null && this.model.plot.cursor) {
      const x = plot.area.x + ((at - plot.from) / (plot.to - plot.from)) * plot.area.width;
      lines.push([{ x, y: plot.area.y }, { x, y: baselineOf(plot) }]);
    }
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: RangeFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      for (const pattern of this.patterns) setAttr(pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    for (const [id, view] of this.tiles) {
      const tile = frame.tiles.get(id);
      view.draw(frame.objects.get(id), tile, frame.busyPhase, tile ? quietOf(tile.number) : 0);
    }
    this.frameView.draw(frame.objects.get(this.model.plot.id));
    for (const [id, view] of this.bands) view.draw(frame.bands.get(id), frame.objects.get(id), frame.motion, frame.busyPhase);
    this.cursor.draw(frame.cursor);
    const state = this.state(frame.step);
    for (const [side, view] of this.arrows) {
      const arrow = frame.arrows.find((entry) => entry.side === side);
      const cursor = frame.cursor?.at;
      const badge = state.objects.get(this.model.plot.id)?.badge ?? "";
      view.draw(arrow, arrow ? `${String(frame.step)}|${side}|${arrow.tile}|${String(cursor)}|${badge}` : "", () => {
        if (!arrow || cursor === undefined) return null;
        const extra = this.cursor.rects(frame.cursor);
        return arrowRoute(this.layout, this.model, arrow.side, cursor, arrow.tile, extra, this.titleRects(state), state.drawn);
      });
    }
    for (const [id, view] of this.rows) view.draw(frame.rows.get(id), frame.objects.get(id), this.restOf(id, frame));
    for (const [id, view] of this.ghosts) view.draw(frame.objects.get(id));
  }

  private restOf(id: string, frame: RangeFrame): string {
    const row = this.model.comparisonOf(id);
    if (!row) return "";
    const label = (tile: string) => frame.objects.get(tile)?.label.to ?? this.model.index.get(tile)?.label ?? tile;
    return `: ${label(row.a)} ≈ ${label(row.b)} ${withinText(row.within, row.relative, this.model.tileOf(row.b)?.unit ?? null)}`;
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.tiles.values()) out.push(...view.covers());
    out.push(...this.frameView.covers());
    for (const view of this.bands.values()) out.push(...view.covers());
    for (const view of this.rows.values()) out.push(...view.covers());
    return out;
  }

  shapes(at: ViewAt<RangeFrame>): Shape[] {
    const state = this.state(at.step);
    const out: Shape[] = [];
    if (state.drawn.has(this.model.plot.id)) out.push({ id: this.model.plot.id, form: "body", rect: this.layout.plot.frame, radius: BOX.radius });
    for (const [id, box] of this.layout.tiles) if (state.drawn.has(id)) out.push({ id, form: "body", rect: box.rect, radius: BOX.tileRadius });
    for (const [id, box] of this.layout.rows) if (state.drawn.has(id)) out.push({ id, form: "body", rect: box.rect, radius: BOX.rowRadius });
    for (const [id, rect] of this.layout.ghosts) if (state.drawn.has(id)) out.push({ id, form: "body", rect, radius: BOX.ghostRadius });
    for (const id of this.bands.keys()) {
      if (!state.drawn.has(id)) continue;
      const bar = this.barRect(id);
      if (!bar) continue;
      if (bar.width < 12) out.push({ id, form: "body", rect: inflate(bar, 2), radius: 2 });
      else out.push({ id, form: "inset", rect: bar, halo: true });
    }
    return out;
  }

  destroy(): void {
    this.element.remove();
  }
}
