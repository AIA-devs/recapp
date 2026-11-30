import type { CameraRegion } from "../../core/frame.js";
import type { CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { HUD } from "../../render/hud-layout.js";
import { badgeWidthFor } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { make, round, setAttr, setOpacity } from "../../render/svg.js";
import type { ChartEngine } from "./engine.js";
import { settledChartFrame, type ChartFrame, type ValueFrame } from "./frame.js";
import { BOX, CHART_TEXT, computeChartLayout, layoutAspect, slotCentre, valuePos, type ChartLayout, type PlotBox } from "./layout.js";
import type { ChartModel } from "./model.js";
import { signedText, withUnit, type Axis } from "./numbers.js";
import { CategoryView, LegendView, PlotFrameView, ThresholdView, TileView } from "./parts.js";
import type { ChartState } from "./state.js";
import { geometryRect, heldEnd, SeriesLineView, SumView, ValueView, type Placement, type ValueDraw, type ValueMode } from "./values.js";

const CAMERA_ROOM = 8;
const ANCHOR_ROOM = HUD.textAnchorRoom;

export class ChartView implements SceneView<ChartFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: ChartLayout;
  private readonly model: ChartModel;
  private readonly pattern: SVGPatternElement;
  private readonly tiles = new Map<string, TileView>();
  private readonly frameView: PlotFrameView | null = null;
  private readonly axisGroup: SVGGElement | null = null;
  private readonly legend = new Map<string, LegendView>();
  private readonly categories = new Map<string, CategoryView>();
  private readonly thresholds = new Map<string, ThresholdView>();
  private readonly values = new Map<string, ValueView>();
  private readonly sums = new Map<string, SumView>();
  private readonly lines: SeriesLineView[] = [];
  private readonly placements = new Map<string, Placement>();
  private readonly settledCache = new Map<number, ChartFrame>();
  private readonly obstacleCache = new Map<number, Obstacles>();
  private readonly tickRects: Rect[] = [];
  private readonly titled: boolean;
  private zoom = NaN;

  constructor(
    readonly engine: ChartEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    const model = engine.model;
    this.model = model;
    this.titled = model.scene.steps.some((step) => step.title !== undefined);
    this.layout = computeChartLayout(model, engine.states, engine.axis, env.measure, env.aspect);
    this.element = make(doc, "g", { class: "rv-scene rv-chart-scene" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-chart-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-chart-hatch-line" }, this.pattern);
    const tileHatch = `${env.idPrefix}-chart-tile-hatch`;
    const tilePattern = make(doc, "pattern", { id: tileHatch, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, tilePattern);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const layer = () => make(doc, "g", {}, this.content);
    const frameBack = layer();
    const axisLayer = layer();
    const ghostUnder = layer();
    const lineLayer = layer();
    const body = layer();
    const thresholdLayer = layer();
    const ghostOver = layer();
    const labels = layer();
    const legendLayer = layer();
    const categoryLayer = layer();
    const tileLayer = layer();
    const frameFront = layer();
    for (const tile of model.tiles) {
      const box = this.layout.tiles.get(tile.id);
      if (!box) continue;
      const from = tile.before !== undefined ? `from ${withUnit(signedText(tile.before), tile.unit)}` : null;
      this.tiles.set(tile.id, new TileView(doc, tileLayer, tile.id, box.rect, this.layout.tileRows, tile, from, env, `url(#${tileHatch})`));
    }
    const plot = this.layout.plot;
    const axis = this.layout.axis;
    if (model.plot && plot && axis) {
      this.frameView = new PlotFrameView(doc, frameBack, frameFront, model.plot.id, plot.frame, env);
      this.axisGroup = make(doc, "g", { class: "rv-chart-axes" }, axisLayer);
      this.drawAxis(doc, this.axisGroup, plot, axis);
      for (const entry of model.series) {
        const box = plot.legend.get(entry.id);
        if (box) this.legend.set(entry.id, new LegendView(doc, legendLayer, entry.id, box, model.looks.get(entry.id) ?? "dark", model.kind === "line", env));
      }
      for (const entry of model.categories) {
        const box = plot.categories.get(entry.id);
        if (box) this.categories.set(entry.id, new CategoryView(doc, categoryLayer, entry.id, box, plot.horizontal, env));
      }
      for (const entry of model.thresholds) {
        const box = plot.thresholds.get(entry.id);
        if (!box) continue;
        const ends = plot.horizontal ? { x1: box.pos, x2: box.pos, y1: plot.area.y, y2: plot.area.y + plot.area.height } : { x1: plot.area.x, x2: plot.area.x + plot.area.width, y1: box.pos, y2: box.pos };
        this.thresholds.set(entry.id, new ThresholdView(doc, thresholdLayer, labels, entry.id, box, ends, this.markedEver(entry.id), env));
      }
      const mode: ValueMode = model.stacked ? "segment" : model.kind === "line" ? "point" : "bar";
      for (const value of model.values) {
        const place: Placement = { plot, axis, centre: slotCentre(model, plot, value.series, value.category), thick: plot.thick };
        this.placements.set(value.id, place);
        const hasPill = model.delta?.after === value.series;
        this.values.set(value.id, new ValueView(doc, { under: ghostUnder, body, over: ghostOver, labels }, value.id, mode, place, model.looks.get(value.series) ?? "dark", this.layout.places.get(value.id) ?? { status: false, mark: false }, hasPill, env, `url(#${hatchId})`));
      }
      if (model.stacked) {
        for (const category of model.categories) {
          const centre = plot.categories.get(category.id)?.centre ?? 0;
          this.sums.set(category.id, new SumView(doc, { under: ghostUnder, over: ghostOver, labels }, category.id, { plot, axis, centre, thick: plot.thick }, env));
        }
      }
      if (model.kind === "line") {
        for (const entry of model.series) this.lines.push(new SeriesLineView(doc, lineLayer, entry.id, model.looks.get(entry.id) ?? "dark", model.categories.map((category) => category.id)));
      }
    }
  }

  private markedEver(id: string): boolean {
    return this.model.index.get(id)?.change !== null || this.model.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
  }

  private drawAxis(doc: Document, group: SVGGElement, plot: PlotBox, axis: Axis): void {
    const unit = this.model.unit;
    const area = plot.area;
    const last = axis.ticks.length - 1;
    const zero = valuePos(plot, axis, 0);
    if (plot.horizontal) {
      const y = area.y + area.height;
      make(doc, "line", { class: "rv-chart-axis", x1: plot.axisFrom, x2: plot.axisTo, y1: y, y2: y }, group);
      axis.ticks.forEach((tick, i) => {
        const x = valuePos(plot, axis, tick.value);
        make(doc, "line", { class: "rv-chart-axis", x1: x, x2: x, y1: y, y2: y + 4 }, group);
        const text = make(doc, "text", { class: "rv-chart-tick rv-mono", x, y: y + 4 + CHART_TEXT.tick.line / 2 + baselineOffset(CHART_TEXT.tick.size), "text-anchor": i === last && unit ? "start" : "middle" }, group);
        const own = this.env.measure.width(tick.text, CHART_TEXT.tick);
        const x0 = x - own / 2;
        if (i === last && unit) setAttr(text, "x", x0);
        text.textContent = i === last ? withUnit(tick.text, unit) : tick.text;
        this.tickRects.push({ x: x0 - 2, y: y + 4, width: this.env.measure.width(text.textContent, CHART_TEXT.tick) + 4, height: CHART_TEXT.tick.line });
      });
      make(doc, "line", { class: "rv-chart-baseline", x1: zero, x2: zero, y1: area.y, y2: y }, group);
    } else {
      const x = area.x;
      make(doc, "line", { class: "rv-chart-axis", x1: x, x2: x, y1: plot.axisFrom, y2: plot.axisTo }, group);
      axis.ticks.forEach((tick, i) => {
        const y = valuePos(plot, axis, tick.value);
        make(doc, "line", { class: "rv-chart-axis", x1: x - 4, x2: x, y1: y, y2: y }, group);
        const text = make(doc, "text", { class: "rv-chart-tick rv-mono", x: x - 7, y: y + baselineOffset(CHART_TEXT.tick.size), "text-anchor": "end" }, group);
        text.textContent = i === last ? withUnit(tick.text, unit) : tick.text;
        const width = this.env.measure.width(text.textContent, CHART_TEXT.tick);
        this.tickRects.push({ x: x - 9 - width, y: y - CHART_TEXT.tick.line / 2, width: width + 4, height: CHART_TEXT.tick.line });
      });
      make(doc, "line", { class: "rv-chart-baseline", x1: x, x2: area.x + area.width, y1: zero, y2: zero }, group);
    }
  }

  fits(aspect: number): boolean {
    return String(layoutAspect(aspect)) === this.layout.key;
  }

  private state(step: number): ChartState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private settled(step: number): ChartFrame {
    const clamped = Math.min(this.engine.stepCount - 1, Math.max(-1, step));
    let frame = this.settledCache.get(clamped);
    if (!frame) {
      frame = settledChartFrame(this.model, this.engine.machine, clamped, 0, "full", clamped >= 0);
      this.settledCache.set(clamped, frame);
    }
    return frame;
  }

  private pillOf(frame: ChartFrame, id: string): ValueDraw["pill"] {
    const info = this.model.valueOf.get(id);
    if (!info || this.model.delta?.after !== info.series) return null;
    const pill = frame.pills.get(info.category);
    return pill ? { look: pill.look, opacity: pill.opacity } : null;
  }

  private valueRect(id: string, frame: ChartFrame): Rect | undefined {
    const view = this.values.get(id);
    const v = frame.values.get(id);
    if (!view || !v?.now) return undefined;
    return geometryRect(view.place, v.now, view.mode === "point" ? "point" : "bar");
  }

  private valueRegion(id: string, frame: ChartFrame): Rect | undefined {
    const rect = this.valueRect(id, frame);
    const view = this.values.get(id);
    const v = frame.values.get(id);
    if (!rect || !view || !v) return undefined;
    const label = view.labelRect(v, this.pillOf(frame, id));
    const sum = view.mode === "segment" ? this.sumRect(this.model.valueOf.get(id)?.category ?? "", frame) : null;
    return union([rect, ...(label ? [label] : []), ...(sum ? [sum] : [])]);
  }

  private sumRect(category: string, frame: ChartFrame): Rect | null {
    const sum = frame.sums.get(category);
    const plot = this.layout.plot;
    const axis = this.layout.axis;
    if (!sum || sum.end === null || !plot || !axis) return null;
    const text = sum.text.to ?? "";
    const struck = sum.struck.map((piece) => this.env.measure.width(piece.text, CHART_TEXT.value) + BOX.gap);
    const width = this.env.measure.width(text, CHART_TEXT.value) + Math.max(0, ...struck);
    const centre = plot.categories.get(category)?.centre ?? 0;
    const at = valuePos(plot, axis, heldEnd(sum.end, sum.ghosts));
    if (plot.horizontal) return { x: at + BOX.gap, y: centre - CHART_TEXT.value.line / 2, width, height: CHART_TEXT.value.line };
    return { x: centre - width / 2, y: at - 4 - BOX.rowHeight / 2 - CHART_TEXT.value.line / 2, width, height: CHART_TEXT.value.line };
  }

  private withAxis(rect: Rect | undefined): Rect | undefined {
    const plot = this.layout.plot;
    if (!rect || !plot || this.tickRects.length === 0) return rect;
    const area = plot.area;
    const touches = rect.x < area.x + area.width && rect.x + rect.width > area.x && rect.y < area.y + area.height && rect.y + rect.height > area.y;
    return touches ? union([rect, ...this.tickRects]) : rect;
  }

  private titleRects(state: ChartState): Rect[] {
    const plot = this.layout.plot;
    const model = this.model;
    if (!plot || !model.plot) return [];
    const f = plot.frame;
    const title = this.env.measure.width(state.objects.get(model.plot.id)?.label ?? "", CHART_TEXT.title);
    const out: Rect[] = [{ x: f.x + BOX.titlePadX - 2, y: f.y + 6, width: title + 4 + BOX.markSize, height: BOX.titleBar - 12 }];
    const badge = state.objects.get(model.plot.id)?.badge ?? null;
    if (badge !== null) out.push({ x: f.x + f.width - BOX.badgeInset + 8 - badgeWidthFor(badge, this.env.measure), y: f.y + BOX.titleBar / 2 - 10, width: badgeWidthFor(badge, this.env.measure), height: 20 });
    return out;
  }

  private headRects(state: ChartState): Rect[] {
    const out: Rect[] = [];
    for (const [id, box] of this.layout.tiles) {
      if (!state.drawn.has(id)) continue;
      out.push(box.rect);
      const badge = state.objects.get(id)?.badge ?? null;
      if (badge !== null) out.push({ x: box.rect.x + box.rect.width + 8 - badgeWidthFor(badge, this.env.measure), y: box.rect.y - 10, width: badgeWidthFor(badge, this.env.measure), height: 20 });
    }
    const plot = this.layout.plot;
    if (plot && this.model.plot && state.drawn.has(this.model.plot.id)) {
      out.push(...this.titleRects(state));
      for (const [id, entry] of plot.legend) if (state.drawn.has(id)) out.push(entry.cell);
    }
    return out;
  }

  private lift(rect: Rect, state: ChartState): Rect {
    if (!this.titled) return rect;
    const above = this.headRects(state).filter((head) => head.y < rect.y);
    return above.length === 0 ? rect : union([rect, ...above]);
  }

  private regionOf(id: string, frame: ChartFrame, state: ChartState): Rect | undefined {
    const type = this.model.typeOf(id);
    const plot = this.layout.plot;
    switch (type) {
      case "tile":
        return this.layout.tiles.get(id)?.rect;
      case "plot":
        return plot?.frame;
      case "series": {
        const cell = plot?.legend.get(id)?.cell;
        const parts = this.model.valuesOfSeries(id).filter((value) => state.drawn.has(value.id)).flatMap((value) => {
          const rect = this.valueRegion(value.id, frame);
          return rect ? [rect] : [];
        });
        return cell ? union([cell, ...parts]) : undefined;
      }
      case "category": {
        const box = plot?.categories.get(id);
        if (!box) return undefined;
        const parts = this.model.valuesOfCategory(id).filter((value) => state.drawn.has(value.id)).flatMap((value) => {
          const rect = this.valueRegion(value.id, frame);
          return rect ? [rect] : [];
        });
        const sum = this.sumRect(id, frame);
        return union([box.band, box.cell, ...parts, ...(sum ? [sum] : [])]);
      }
      case "value":
        return this.valueRegion(id, frame);
      case "threshold": {
        const view = this.thresholds.get(id);
        if (!view) return undefined;
        const { x1, y1, x2, y2 } = view.ends;
        return union([{ x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }, this.thresholdLabel(view, state)]);
      }
      default:
        return undefined;
    }
  }

  private thresholdLabel(view: ThresholdView, state: ChartState): Rect {
    const label = state.objects.get(view.id)?.label ?? "";
    const width = this.env.measure.width(label, CHART_TEXT.threshold);
    const x = view.box.label.anchor === "start" ? view.textX() : view.textX() - width;
    return { x, y: view.box.label.y - CHART_TEXT.threshold.line / 2, width, height: CHART_TEXT.threshold.line };
  }

  bounds(region: CameraRegion, at: ViewAt<ChartFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const frame = this.settled(at.step);
    const state = this.state(at.step);
    const rects = region.ids.flatMap((id) => {
      const rect = this.withAxis(this.regionOf(id, frame, state));
      return rect ? [rect] : [];
    });
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: this.lift(inflate(union(rects), CAMERA_ROOM), state), scale: 1 };
  }

  anchor(id: string, at: ViewAt<ChartFrame>): Rect | undefined {
    const type = this.model.typeOf(id);
    const state = this.state(at.step);
    const frame = at.frame ?? this.settled(at.step);
    const plot = this.layout.plot;
    switch (type) {
      case "tile":
        return this.layout.tiles.get(id)?.rect;
      case "plot": {
        const title = this.frameView?.titleRect();
        return title ? { x: title.x - ANCHOR_ROOM, y: title.y + 4, width: title.width + 2 * ANCHOR_ROOM, height: title.height - 8 } : plot?.frame;
      }
      case "series":
        return plot?.legend.get(id)?.cell;
      case "category": {
        const view = this.categories.get(id);
        return view ? inflate(view.labelRect(), ANCHOR_ROOM) : undefined;
      }
      case "value": {
        const view = this.values.get(id);
        if (view?.mode === "segment") {
          const rect = this.valueRect(id, frame) ?? this.valueRect(id, this.settled(at.step));
          if (!rect) return undefined;
          return this.layout.plot?.horizontal ? { x: rect.x + rect.width / 2 - 2, y: rect.y + rect.height, width: 4, height: 2 } : { x: rect.x + rect.width, y: rect.y + rect.height / 2 - 2, width: 2, height: 4 };
        }
        return this.valueRegion(id, frame) ?? this.valueRegion(id, this.settled(at.step));
      }
      case "threshold": {
        const view = this.thresholds.get(id);
        return view ? inflate(this.thresholdLabel(view, state), ANCHOR_ROOM) : undefined;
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
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const [id, view] of this.tiles) {
      if (!state.drawn.has(id)) continue;
      rects.push(...view.textRects());
      const badge = state.objects.get(id)?.badge ?? null;
      if (badge !== null) rects.push({ x: view.rect.x + view.rect.width + 8 - badgeWidthFor(badge, this.env.measure), y: view.rect.y - 10, width: badgeWidthFor(badge, this.env.measure), height: 20 });
    }
    const plot = this.layout.plot;
    const model = this.model;
    if (plot && model.plot && state.drawn.has(model.plot.id)) {
      const f = plot.frame;
      lines.push([{ x: f.x, y: f.y }, { x: f.x + f.width, y: f.y }, { x: f.x + f.width, y: f.y + f.height }, { x: f.x, y: f.y + f.height }, { x: f.x, y: f.y }]);
      rects.push(...this.titleRects(state));
      const area = plot.area;
      rects.push(...this.tickRects);
      if (plot.horizontal) lines.push([{ x: plot.axisFrom, y: area.y + area.height }, { x: plot.axisTo, y: area.y + area.height }]);
      else lines.push([{ x: area.x, y: plot.axisFrom }, { x: area.x, y: plot.axisTo }]);
      for (const [id, box] of plot.legend) if (state.drawn.has(id)) rects.push(box.cell);
      for (const [id, view] of this.categories) {
        if (!state.drawn.has(id)) continue;
        const label = state.objects.get(id)?.label ?? "";
        const width = this.env.measure.width(label, CHART_TEXT.category);
        rects.push(plot.horizontal ? { x: view.box.cell.x + view.box.cell.width - 4 - width, y: view.box.centre - CHART_TEXT.category.line / 2, width, height: CHART_TEXT.category.line } : { x: view.box.centre - width / 2, y: view.box.cell.y + 4, width, height: CHART_TEXT.category.line });
      }
      for (const [id, view] of this.thresholds) {
        if (!state.drawn.has(id)) continue;
        rects.push(inflate(this.thresholdLabel(view, state), 2));
        const { x1, y1, x2, y2 } = view.ends;
        lines.push([{ x: x1, y: y1 }, { x: x2, y: y2 }]);
      }
      for (const [id, view] of this.values) {
        const v = frame.values.get(id);
        if (!state.drawn.has(id) || !v) continue;
        const rect = this.valueRect(id, frame);
        if (rect) rects.push(view.mode === "point" ? inflate(rect, 3) : rect);
        const label = view.labelRect(v, this.pillOf(frame, id));
        if (label) rects.push(inflate(label, 2));
      }
      for (const category of model.categories) {
        const sum = this.sumRect(category.id, frame);
        if (sum) rects.push(inflate(sum, 2));
      }
      if (model.kind === "line") {
        for (const series of model.series) {
          let run: Point[] = [];
          for (const category of model.categories) {
            const id = `${series.id}.${category.id}`;
            const v = frame.values.get(id);
            const place = this.placements.get(id);
            if (!v?.now || !place || !state.drawn.has(id)) {
              if (run.length > 1) lines.push(run);
              run = [];
              continue;
            }
            run.push({ x: place.centre, y: valuePos(place.plot, place.axis, v.now.end) });
          }
          if (run.length > 1) lines.push(run);
        }
      }
    }
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: ChartFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    const model = this.model;
    for (const [id, view] of this.tiles) view.draw(frame.objects.get(id), frame.tiles.get(id), frame.busyPhase);
    if (model.plot) {
      const plotFrame = frame.objects.get(model.plot.id);
      this.frameView?.draw(plotFrame);
      if (this.axisGroup) setOpacity(this.axisGroup, plotFrame?.visible ?? 0);
    }
    for (const [id, view] of this.legend) view.draw(frame.objects.get(id));
    for (const [id, view] of this.categories) view.draw(frame.objects.get(id));
    for (const [id, view] of this.thresholds) view.draw(frame.objects.get(id));
    const neighbour = (series: string) => (category: string) => this.placements.get(`${series}.${category}`);
    for (const [id, view] of this.values) {
      const info = model.valueOf.get(id);
      view.draw({ frame: frame.values.get(id), object: frame.objects.get(id), pill: this.pillOf(frame, id), neighbour: neighbour(info?.series ?? ""), busyPhase: frame.busyPhase });
    }
    for (const [category, view] of this.sums) view.draw(frame.sums.get(category));
    for (const line of this.lines) {
      const ids = model.categories.map((category) => `${line.series}.${category.id}`);
      line.draw(
        ids.map((id) => frame.values.get(id)),
        ids.map((id) => this.placements.get(id)),
        ids.map((id) => frame.objects.get(id)?.dim ?? 0),
      );
    }
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.tiles.values()) out.push(...view.covers());
    if (this.frameView) out.push(...this.frameView.covers());
    for (const view of this.legend.values()) out.push(...view.covers());
    for (const view of this.categories.values()) out.push(...view.covers());
    for (const view of this.thresholds.values()) out.push(...view.covers());
    for (const view of this.values.values()) out.push(...view.covers());
    return out;
  }

  shapes(at: ViewAt<ChartFrame>): Shape[] {
    const state = this.state(at.step);
    const frame = at.frame ?? this.settled(at.step);
    const model = this.model;
    const plot = this.layout.plot;
    const out: Shape[] = [];
    if (plot && model.plot && state.drawn.has(model.plot.id)) out.push({ id: model.plot.id, form: "body", rect: plot.frame, radius: BOX.radius });
    for (const [id, view] of this.thresholds) {
      if (!state.drawn.has(id)) continue;
      const { x1, y1, x2, y2 } = view.ends;
      out.push({ id, form: "line", points: [{ x: x1, y: y1 }, { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, { x: x2, y: y2 }], areas: [inflate(this.thresholdLabel(view, state), 2)] });
    }
    for (const [id, view] of this.categories) if (state.drawn.has(id)) out.push({ id, form: "inset", rect: view.box.cell });
    if (plot) for (const [id, box] of plot.legend) if (state.drawn.has(id)) out.push({ id, form: "inset", rect: box.cell });
    for (const [id, box] of this.layout.tiles) if (state.drawn.has(id)) out.push({ id, form: "body", rect: box.rect, radius: BOX.tileRadius });
    for (const [id, view] of this.values) {
      if (!state.drawn.has(id)) continue;
      const rect = this.valueRect(id, frame) ?? this.valueRect(id, this.settled(at.step));
      if (!rect) continue;
      if (view.mode === "point") out.push({ id, form: "body", rect: inflate(rect, 1), radius: rect.width / 2 + 1 });
      else out.push({ id, form: "inset", rect: rect.width < 6 || rect.height < 6 ? inflate(rect, 2) : rect, halo: true });
    }
    return out;
  }

  destroy(): void {
    this.element.remove();
  }
}

export type { ValueFrame };
