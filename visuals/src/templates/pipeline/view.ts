import type { CameraRegion } from "../../core/frame.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { baselineOffset, TEXT } from "../../render/fonts.js";
import { badgeWidthFor, BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { markGlyph, statusGlyph } from "../../render/glyphs.js";
import { ARROW } from "../../render/line.js";
import { wrap } from "../../render/measure.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { PipelineEngine } from "./engine.js";
import type { ObjectFrame, PipelineFrame, TokenFrame } from "./frame.js";
import { computePipelineLayout, CONNECTOR, LANE, layoutAspect, placeOf, pointAt, STAGE, stageTextHeight, TOKEN, type Connector, type LanePart, type PipelineLayout, type StageBox, type TokenBox } from "./layout.js";
import type { PipelineModel } from "./model.js";
import type { PipelineState } from "./state.js";
import { pipelineShapes } from "./select.js";

const GLYPH_R = 9;
const OBSTACLE = { stage: 6, glyph: GLYPH_R, label: 3 } as const;
const CAMERA_ROOM = { stage: 10, lane: 4 } as const;
const BADGE_HALF = 9;

class StageView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly fill: SVGPathElement;
  private readonly hatch: SVGPathElement;
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly lineCache = new Map<string, number>();
  private readonly body: string;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly rect: Rect,
    readonly box: StageBox,
    private readonly env: ViewEnv,
    hatchFill: string,
  ) {
    this.body = rectPath(0, 0, rect.width, rect.height, STAGE.radius);
    this.root = make(doc, "g", { class: "rv-pipe-stage", "data-id": id, transform: translate(rect.x, rect.y) }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-body", d: this.body }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d: this.body, fill: hatchFill }, this.root);
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "path", { class: "rv-outline", d: this.body }, this.root), mark: undefined });
    const labelGroup = make(doc, "g", {}, this.root);
    this.labels = [0, 1].map(() => new TextBlock(doc, labelGroup, "rv-label", TEXT.label, env.measure));
    const subGroup = make(doc, "g", {}, this.root);
    const subClass = box.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new TextBlock(doc, subGroup, subClass, box.subStyle, env.measure));
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.status = new GlyphSlot<Status>(doc, this.root, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  private lines(text: string | null, sub: boolean): number {
    if (text === null) return 0;
    const key = `${sub ? "s" : "l"}:${text}`;
    let count = this.lineCache.get(key);
    if (count === undefined) {
      count = wrap(text, sub ? this.box.subStyle : TEXT.label, this.box.textWidth, this.env.measure).length;
      this.lineCache.set(key, count);
    }
    return count;
  }

  private shown = 0;

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const { x, y } = this.rect;
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x, y), this.mark.cover(GLYPH_HALF.mark, x, y), this.badge.cover(x, y)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame, busyPhase: number): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const w = this.rect.width;
    const h = this.rect.height;
    const off = weight(f.status, "off");
    const removed = weight(f.mark, "removed");
    setOpacity(this.fill, 1 - off);
    setOpacity(this.hatch, weight(f.status, "error"));
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", `rv-outline${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(outline.el, share);
    });
    const height = stageTextHeight(Math.max(1, this.lines(f.label.to, false)), this.lines(f.sublabel.to, true), this.box.subStyle);
    const top = (h - height) / 2;
    const cx = w / 2;
    const ink = off > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(off * 100)}%, var(--rv-text))` : null;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: cx, y: top, anchor: "middle", width: this.box.textWidth, line: TEXT.label.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(ink);
    });
    const subTop = top + Math.max(1, this.lines(f.label.to, false)) * TEXT.label.line + STAGE.subGap;
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: cx, y: subTop, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line });
      block.opacity(share);
    });
    this.status.draw(f.status, { x: 0, y: 0, scale: 1 }, busyPhase);
    this.mark.draw(f.mark, { x: 0, y: h, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: w, y: 0, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(-grow, -grow, w + 2 * grow, h + 2 * grow, STAGE.radius + grow) }));
  }

  badgeRect(badge: string | null): Rect | null {
    if (badge === null) return null;
    const width = badgeWidthFor(badge, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - width, y: this.rect.y - BADGE_HALF - 1, width, height: 2 * BADGE_HALF + 2 };
  }

  cornerRects(): Rect[] {
    const r = this.rect;
    return [
      { x: r.x - OBSTACLE.glyph, y: r.y - OBSTACLE.glyph, width: 2 * OBSTACLE.glyph, height: 2 * OBSTACLE.glyph },
      { x: r.x - OBSTACLE.glyph, y: r.y + r.height - OBSTACLE.glyph, width: 2 * OBSTACLE.glyph, height: 2 * OBSTACLE.glyph },
    ];
  }
}

interface LanePartView {
  part: LanePart;
  outlines: { el: SVGRectElement; mark: Mark | null | undefined }[];
  labels: TextBlock[];
  rings: RingSet;
}

class LaneView {
  readonly root: SVGGElement;
  private readonly parts: LanePartView[];
  private readonly badge: BadgeSlot;
  private readonly mark: GlyphSlot<Mark>;
  private titleWidth: number;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly list: readonly LanePart[],
    titleWidth: number,
    env: ViewEnv,
  ) {
    this.titleWidth = titleWidth;
    this.root = make(doc, "g", { class: "rv-lane", "data-id": id }, parent);
    this.parts = list.map((part) => {
      const rings = new RingSet(doc, make(doc, "g", {}, this.root));
      const r = part.rect;
      const base = { x: r.x, y: r.y, width: r.width, height: r.height, rx: LANE.radius };
      make(doc, "rect", { ...base, class: "rv-group-frame rv-group-fill" }, this.root);
      const outlines = [0, 1].map(() => ({ el: make(doc, "rect", { ...base, class: "rv-group-frame rv-group-outline" }, this.root), mark: undefined as Mark | null | undefined }));
      const labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-group-label", TEXT.groupLabel, env.measure));
      return { part, outlines, labels, rings };
    });
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  get first(): LanePart {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: LANE.title };
  }

  titleRects(): Rect[] {
    return this.list.map((part) => ({ x: part.rect.x, y: part.rect.y, width: Math.min(part.rect.width, LANE.labelPad + this.titleWidth + LANE.markRoom), height: part.title }));
  }

  private shown = 0;

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const removed = weight(f.mark, "removed");
    for (const view of this.parts) {
      const r = view.part.rect;
      pair(f.mark).forEach(([mark, share], i) => {
        const outline = view.outlines[i];
        if (!outline) return;
        if (outline.mark !== mark) {
          outline.mark = mark;
          setAttr(outline.el, "class", `rv-group-frame rv-group-outline${mark ? ` rv-m-${mark}` : ""}`);
        }
        setOpacity(outline.el, share);
      });
      pair(f.label).forEach(([value, share], i) => {
        const block = view.labels[i];
        if (!block) return;
        block.set(value, { x: r.x + LANE.labelPad, y: r.y + LANE.titleTop, anchor: "start", width: LANE.maxText, line: TEXT.groupLabel.line });
        block.opacity(share);
        block.strike(removed);
        if (i === 1) this.titleWidth = Math.max(0, ...block.lineWidths());
      });
      view.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, LANE.radius + grow) }));
    }
    const first = this.first.rect;
    const titleY = first.y + LANE.titleTop + TEXT.groupLabel.line / 2;
    this.mark.draw(f.mark, { x: first.x + LANE.labelPad + this.titleWidth + LANE.markGap, y: titleY, scale: 0.9 }, 0);
    this.badge.draw(f.badge, { x: first.x + first.width - LANE.badgeInset, y: titleY, scale: 1, align: "end" });
  }

  badgeRect(badge: string | null, measure: ViewEnv["measure"]): Rect | null {
    if (badge === null) return null;
    const width = badgeWidthFor(badge, { width: (text, font) => measure.width(text, font) });
    const first = this.first.rect;
    const titleY = first.y + LANE.titleTop + TEXT.groupLabel.line / 2;
    return { x: first.x + first.width - LANE.badgeEnd - width, y: titleY - BADGE_HALF - 1, width, height: 2 * BADGE_HALF + 2 };
  }
}

function roundedPath(points: readonly Point[], radius: number): string {
  const first = points[0];
  if (!first) return "";
  let d = `M${round(first.x)} ${round(first.y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const c = points[i + 1] as Point;
    const inLen = Math.hypot(b.x - a.x, b.y - a.y);
    const outLen = Math.hypot(c.x - b.x, c.y - b.y);
    const r = Math.min(radius, inLen / 2, outLen / 2);
    const p = { x: b.x - ((b.x - a.x) / (inLen || 1)) * r, y: b.y - ((b.y - a.y) / (inLen || 1)) * r };
    const q = { x: b.x + ((c.x - b.x) / (outLen || 1)) * r, y: b.y + ((c.y - b.y) / (outLen || 1)) * r };
    d += `L${round(p.x)} ${round(p.y)}Q${round(b.x)} ${round(b.y)} ${round(q.x)} ${round(q.y)}`;
  }
  const last = points[points.length - 1] as Point;
  d += `L${round(last.x)} ${round(last.y)}`;
  return d;
}

class ConnectorView {
  readonly root: SVGGElement;

  constructor(
    doc: Document,
    parent: Element,
    readonly connector: Connector,
  ) {
    this.root = make(doc, "g", { class: "rv-connector" }, parent);
    const points = connector.points;
    const end = points[points.length - 1] as Point;
    const before = points[points.length - 2] ?? end;
    const len = Math.hypot(end.x - before.x, end.y - before.y) || 1;
    const ux = (end.x - before.x) / len;
    const uy = (end.y - before.y) / len;
    const tip = { x: end.x - ux * ARROW.back, y: end.y - uy * ARROW.back };
    const base = { x: tip.x - ux * ARROW.length, y: tip.y - uy * ARROW.length };
    const line = [...points.slice(0, -1), { x: base.x + ux, y: base.y + uy }];
    make(doc, "path", { class: "rv-edge-line", d: roundedPath(line, CONNECTOR.radius) }, this.root);
    const nx = -uy * ARROW.half;
    const ny = ux * ARROW.half;
    make(doc, "path", { class: "rv-arrow", d: `M${round(tip.x)} ${round(tip.y)}L${round(base.x + nx)} ${round(base.y + ny)}L${round(base.x - nx)} ${round(base.y - ny)}Z` }, this.root);
  }

  draw(from: ObjectFrame | undefined, to: ObjectFrame | undefined): void {
    const a = from ? dimOpacity(from) : 1;
    const b = to ? dimOpacity(to) : 1;
    setOpacity(this.root, Math.min(a, b));
  }
}

class TokenView {
  readonly root: SVGGElement;
  private at: Point | null = null;

  constructor(
    doc: Document,
    parent: Element,
    private readonly token: TokenBox,
  ) {
    this.root = make(doc, "g", { class: "rv-token" }, parent);
    const w = token.width;
    const h = token.height;
    const d = rectPath(-w / 2, -h / 2, w, h, Math.min(h / 2, 10.5));
    make(doc, "path", { class: "rv-token-halo", d }, this.root);
    make(doc, "path", { class: "rv-token-shape", d }, this.root);
    token.lines.forEach((line, i) => {
      const text = make(doc, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -h / 2 + TOKEN.padY + i * TEXT.packet.line + TEXT.packet.line / 2 + baselineOffset(TEXT.packet.size) }, this.root);
      text.textContent = line;
    });
    setOpacity(this.root, 0);
  }

  cover(): Cover | null {
    const at = this.at;
    if (!at) return null;
    const w = this.token.width / 2 + TOKEN.halo;
    const h = this.token.height / 2 + TOKEN.halo;
    return { rect: { x: at.x - w, y: at.y - h, width: 2 * w, height: 2 * h }, radius: Math.min(h, 10.5 + TOKEN.halo) };
  }

  place(point: Point | null, opacity: number): void {
    this.at = point && opacity > 0 ? point : null;
    if (!point || opacity <= 0) {
      setOpacity(this.root, 0);
      return;
    }
    setAttr(this.root, "transform", translate(point.x, point.y));
    setOpacity(this.root, opacity);
  }
}

export class PipelineView implements SceneView<PipelineFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: PipelineLayout;
  private readonly model: PipelineModel;
  private readonly aspect: number;
  private readonly stages = new Map<string, StageView>();
  private readonly lanes = new Map<string, LaneView>();
  private readonly connectors: ConnectorView[] = [];
  private readonly tokens: [TokenView, TokenView];
  private readonly pattern: SVGPatternElement;
  private readonly obstacleCache = new Map<number, Obstacles>();
  private zoom = NaN;

  constructor(
    readonly engine: PipelineEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.aspect = layoutAspect(env.aspect);
    this.layout = computePipelineLayout(engine.model, env.measure, this.aspect);
    this.element = make(doc, "g", { class: "rv-scene rv-pipeline" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const laneLayer = make(doc, "g", {}, this.content);
    const lineLayer = make(doc, "g", {}, this.content);
    const stageLayer = make(doc, "g", {}, this.content);
    const tokenLayer = make(doc, "g", {}, this.content);
    for (const id of this.model.lanes) {
      const parts = this.layout.lanes.get(id);
      if (parts && parts.length > 0) this.lanes.set(id, new LaneView(doc, laneLayer, id, parts, this.layout.laneTitles.get(id)?.width ?? 0, env));
    }
    for (const connector of this.layout.connectors) this.connectors.push(new ConnectorView(doc, lineLayer, connector));
    for (const id of this.model.stages) {
      const rect = this.layout.stages.get(id);
      const box = this.layout.boxes.get(id);
      if (rect && box) this.stages.set(id, new StageView(doc, stageLayer, id, rect, box, env, `url(#${hatchId})`));
    }
    this.tokens = [new TokenView(doc, tokenLayer, this.layout.token), new TokenView(doc, tokenLayer, this.layout.token)];
  }

  fits(aspect: number): boolean {
    return layoutAspect(aspect) === this.aspect;
  }

  private state(step: number): PipelineState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private tokenRect(position: number): Rect {
    const p = placeOf(this.layout, position);
    const t = this.layout.token;
    return { x: p.x - t.width / 2, y: p.y - t.height / 2, width: t.width, height: t.height };
  }

  private rectOf(id: string): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    if (object.type === "lane") {
      const parts = this.layout.lanes.get(id);
      return parts && parts.length > 0 ? inflate(union(parts.map((part) => part.rect)), CAMERA_ROOM.lane) : undefined;
    }
    const rect = this.layout.stages.get(id);
    return rect ? inflate(union([rect, this.tokenRect(object.position)]), CAMERA_ROOM.stage) : undefined;
  }

  bounds(region: CameraRegion, at: ViewAt<PipelineFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const rects: Rect[] = [];
    for (const id of region.ids) {
      const rect = this.rectOf(id);
      if (rect) rects.push(rect);
    }
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: union(rects), scale: 1 };
  }

  anchor(id: string): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    if (object.type === "lane") return this.lanes.get(id)?.titleRects()[0];
    return this.layout.stages.get(id);
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const [id, view] of this.stages) {
      rects.push(inflate(view.rect, OBSTACLE.stage));
      const badge = view.badgeRect(state.objects.get(id)?.badge ?? null);
      if (badge) rects.push(inflate(badge, 2));
      rects.push(...view.cornerRects());
    }
    for (const [id, view] of this.lanes) {
      rects.push(...view.titleRects());
      const badge = view.badgeRect(state.objects.get(id)?.badge ?? null, this.env.measure);
      if (badge) rects.push(inflate(badge, 2));
    }
    for (const connector of this.layout.connectors) lines.push(connector.points);
    rects.push(inflate(this.tokenRect(state.lasting.position), OBSTACLE.label));
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  private drawToken(token: TokenFrame): void {
    const [a, b] = this.tokens;
    if (token.travel) {
      a.place(pointAt(this.layout, token.position), 1);
      b.place(null, 0);
      return;
    }
    a.place(token.out > 0 ? placeOf(this.layout, token.from) : null, token.out);
    b.place(placeOf(this.layout, token.to), token.in);
  }

  draw(frame: PipelineFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    for (const [id, view] of this.lanes) {
      const f = frame.objects.get(id);
      if (f) view.draw(f);
    }
    for (const view of this.connectors) view.draw(frame.objects.get(view.connector.from), frame.objects.get(view.connector.to));
    for (const [id, view] of this.stages) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.busyPhase);
    }
    this.drawToken(frame.token);
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.lanes.values()) out.push(...view.covers());
    for (const view of this.stages.values()) out.push(...view.covers());
    for (const token of this.tokens) {
      const cover = token.cover();
      if (cover) out.push(cover);
    }
    return out;
  }

  shapes(at: ViewAt<PipelineFrame>): Shape[] {
    return pipelineShapes(this.engine, this.layout, at);
  }

  destroy(): void {
    this.element.remove();
  }
}
