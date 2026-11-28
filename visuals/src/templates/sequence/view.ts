import type { CameraRegion } from "../../core/frame.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CameraState, Cover, Framing, Obstacles, Outline, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { TEXT } from "../../render/fonts.js";
import { badgeWidthFor, BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, RingSet, weight, type RingShape } from "../../render/facts.js";
import { kindGlyph, markGlyph, statusGlyph } from "../../render/glyphs.js";
import { ARROW, LineView } from "../../render/line.js";
import { wrap } from "../../render/measure.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { SequenceEngine } from "./engine.js";
import type { ObjectFrame, SequenceFrame } from "./frame.js";
import { computeSequenceLayout, layoutAspect, type PlacedHead, type PlacedMessage, type SequenceLayout } from "./layout.js";
import type { SequenceModel } from "./model.js";
import { HEAD, shapePaths, type ShapePaths } from "./shapes.js";
import type { SequenceState } from "./state.js";
import { sequenceShapes } from "./select.js";

const GLYPH_R = 9;
const OBSTACLE = { head: 6, label: 3, glyph: GLYPH_R } as const;
const CAMERA_ROOM = { head: 10, message: 6 } as const;
const CLIP = { side: 22, above: 34, below: 26 } as const;

function silhouetteRing(paths: ShapePaths, grow: number): RingShape {
  const r = paths.ring;
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  const sx = (r.width + 2 * grow) / Math.max(1, r.width);
  const sy = (r.height + 2 * grow) / Math.max(1, r.height);
  return { d: paths.body, transform: `translate(${round(cx)} ${round(cy)}) scale(${round(sx)} ${round(sy)}) translate(${round(-cx)} ${round(-cy)})` };
}

function openHead(tip: Point, dir: Point): string {
  const back = { x: tip.x - dir.x * (ARROW.length + ARROW.back), y: tip.y - dir.y * (ARROW.length + ARROW.back) };
  const shaft = { x: tip.x - dir.x * (ARROW.length + 1), y: tip.y - dir.y * (ARROW.length + 1) };
  const perp = { x: -dir.y, y: dir.x };
  const a = { x: back.x + perp.x * ARROW.half, y: back.y + perp.y * ARROW.half };
  const b = { x: back.x - perp.x * ARROW.half, y: back.y - perp.y * ARROW.half };
  return `M${round(a.x)} ${round(a.y)}L${round(tip.x)} ${round(tip.y)}L${round(b.x)} ${round(b.y)}M${round(shaft.x)} ${round(shaft.y)}L${round(tip.x)} ${round(tip.y)}`;
}

class HeadView {
  readonly root: SVGGElement;
  readonly paths: ShapePaths;
  readonly lifeline: SVGLineElement;
  private readonly rings: RingSet;
  private readonly fill: SVGPathElement;
  private readonly hatch: SVGPathElement;
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly kind: SVGGElement | null = null;
  private readonly labels: TextBlock[];
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly lineCache = new Map<string, number>();

  constructor(
    doc: Document,
    parent: Element,
    lifelines: Element,
    readonly id: string,
    readonly placed: PlacedHead,
    private readonly env: ViewEnv,
    hatchFill: string,
  ) {
    const { box, rect } = placed;
    this.paths = shapePaths(box);
    this.lifeline = make(doc, "line", { class: "rv-lifeline", "data-id": id, x1: placed.x, x2: placed.x, y1: placed.lifeline.top, y2: placed.lifeline.bottom }, lifelines);
    this.root = make(doc, "g", { class: `rv-node rv-participant rv-kind-${box.kind}`, "data-id": id, transform: translate(rect.x, rect.y) }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-body", d: this.paths.body }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: hatchFill }, this.root);
    if (this.paths.detail) make(doc, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: undefined });
    if (box.glyph) {
      this.kind = kindGlyph(doc, box.kind);
      this.root.appendChild(this.kind);
    }
    const labelGroup = make(doc, "g", {}, this.root);
    this.labels = [0, 1].map(() => new TextBlock(doc, labelGroup, "rv-label", TEXT.label, env.measure));
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.status = new GlyphSlot<Status>(doc, this.root, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  get rect(): Rect {
    return this.placed.rect;
  }

  private lines(text: string | null): number {
    if (text === null) return 0;
    let count = this.lineCache.get(text);
    if (count === undefined) {
      count = wrap(text, TEXT.label, this.placed.box.textWidth, this.env.measure).length;
      this.lineCache.set(text, count);
    }
    return count;
  }

  private shown = 0;

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const { x, y } = this.placed.rect;
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x, y), this.mark.cover(GLYPH_HALF.mark, x, y), this.badge.cover(x, y)].filter((cover): cover is Cover => cover !== null);
  }

  outline(): Outline | null {
    if (this.placed.box.shape === "box") return null;
    const { x, y } = this.placed.rect;
    const ring = this.paths.ring;
    return { d: this.paths.body, x, y, box: { x: x + ring.x, y: y + ring.y, width: ring.width, height: ring.height } };
  }

  draw(f: ObjectFrame, busyPhase: number): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.lifeline, opacity);
    if (opacity <= 0) return;
    const box = this.placed.box;
    const off = weight(f.status, "off");
    const error = weight(f.status, "error");
    const removed = weight(f.mark, "removed");
    setOpacity(this.fill, 1 - off);
    setOpacity(this.hatch, error);
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", `rv-outline${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(outline.el, share);
    });
    const textHeight = Math.max(1, this.lines(f.label.to)) * TEXT.label.line;
    const top = box.textTop + (box.textBottom - box.textTop - textHeight) / 2;
    const anchor = box.centred ? "middle" : "start";
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: box.textX, y: top, anchor, width: box.textWidth, line: TEXT.label.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(off > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(off * 100)}%, var(--rv-text))` : null);
    });
    if (this.kind) {
      setAttr(this.kind, "transform", translate(box.textX - HEAD.glyph - HEAD.glyphGap, top + TEXT.label.line / 2 - HEAD.glyph / 2));
    }
    const p = this.paths;
    this.status.draw(f.status, { x: p.status.x, y: p.status.y, scale: 1 }, busyPhase);
    this.mark.draw(f.mark, { x: p.mark.x, y: p.mark.y, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: p.badge.x, y: p.badge.y, scale: 1, align: p.badgeAlign });
    this.rings.draw(f.pulses, (grow) => silhouetteRing(p, grow));
  }

  badgeRect(badge: string | null): Rect | null {
    if (badge === null) return null;
    const width = badgeWidthFor(badge, this.env.measure);
    const p = this.paths.badge;
    const x = p.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - width : -8);
    return { x, y: this.rect.y + p.y - 9, width, height: 18 };
  }

  cornerRects(): Rect[] {
    return [this.paths.status, this.paths.mark].map((p) => ({ x: this.rect.x + p.x - OBSTACLE.glyph, y: this.rect.y + p.y - OBSTACLE.glyph, width: 2 * OBSTACLE.glyph, height: 2 * OBSTACLE.glyph }));
  }

  lifelinePoints(): Point[] {
    const { x, lifeline } = this.placed;
    return [
      { x, y: lifeline.top },
      { x, y: lifeline.bottom },
    ];
  }
}

class MessageView {
  readonly line: LineView;
  private readonly clip: SVGRectElement;
  private readonly clipRef: string;
  private clipped = false;

  constructor(
    doc: Document,
    layers: { messages: Element; defs: Element },
    readonly placed: PlacedMessage,
    style: string,
    env: ViewEnv,
    clipId: string,
  ) {
    this.line = new LineView(doc, layers.messages, placed.id, placed.route, style, placed.label, env, `rv-edge rv-msg rv-msg-${style}`);
    if (style === "async") {
      const d = openHead(placed.route.end, placed.route.endDirection);
      for (const arrow of this.line.root.querySelectorAll(".rv-arrow")) setAttr(arrow, "d", d);
    }
    const clipPath = make(doc, "clipPath", { id: clipId }, layers.defs);
    this.clip = make(doc, "rect", {}, clipPath);
    this.clipRef = `url(#${clipId})`;
  }

  labelRect(status: Status | number | undefined): Rect | null {
    return this.line.labelRect(status);
  }

  private setClip(drawing: number | undefined): void {
    const on = drawing !== undefined && drawing < 1;
    if (on) {
      const p = this.placed;
      if (p.self) {
        const band = p.band;
        setAttr(this.clip, "x", band.x - CLIP.side);
        setAttr(this.clip, "width", band.width + 2 * CLIP.side);
        setAttr(this.clip, "y", band.y - CLIP.side);
        setAttr(this.clip, "height", Math.max(0, CLIP.side + drawing * (band.height + CLIP.side)));
      } else {
        const forward = p.to >= p.from;
        const head = p.from + drawing * (p.to - p.from);
        const x0 = forward ? p.from - CLIP.side : head;
        const x1 = forward ? head : p.from + CLIP.side;
        setAttr(this.clip, "x", x0);
        setAttr(this.clip, "width", Math.max(0, x1 - x0));
        setAttr(this.clip, "y", p.band.y - CLIP.above);
        setAttr(this.clip, "height", p.band.height + CLIP.above + CLIP.below);
      }
    }
    if (on !== this.clipped) {
      this.clipped = on;
      setAttr(this.line.root, "clip-path", on ? this.clipRef : null);
    }
  }

  draw(f: ObjectFrame, drawing: number | undefined): void {
    this.setClip(drawing);
    this.line.draw(f, 0);
  }
}

export class SequenceView implements SceneView<SequenceFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: SequenceLayout;
  private readonly model: SequenceModel;
  private readonly aspect: number;
  private readonly heads = new Map<string, HeadView>();
  private readonly messages = new Map<string, MessageView>();
  private readonly pattern: SVGPatternElement;
  private readonly obstacleCache = new Map<number, Obstacles>();
  private zoom = NaN;

  constructor(
    readonly engine: SequenceEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.aspect = layoutAspect(env.aspect);
    this.layout = computeSequenceLayout(engine.model, env.measure, this.aspect);
    this.element = make(doc, "g", { class: "rv-scene rv-sequence" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const lifelines = make(doc, "g", { class: "rv-lifelines" }, this.content);
    const messageLayer = make(doc, "g", { class: "rv-messages" }, this.content);
    const headLayer = make(doc, "g", { class: "rv-participants" }, this.content);
    for (const id of this.model.participants) {
      const placed = this.layout.heads.get(id);
      if (placed) this.heads.set(id, new HeadView(doc, headLayer, lifelines, id, placed, env, `url(#${hatchId})`));
    }
    this.model.messages.forEach((id, index) => {
      const placed = this.layout.messages.get(id);
      const object = this.model.get(id);
      if (!placed || !object) return;
      this.messages.set(id, new MessageView(doc, { messages: messageLayer, defs }, placed, object.style ?? "sync", env, `${env.idPrefix}-msg-${String(index)}`));
    });
  }

  fits(aspect: number): boolean {
    return layoutAspect(aspect) === this.aspect;
  }

  private state(step: number): SequenceState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private messageRect(id: string): Rect | undefined {
    const view = this.messages.get(id);
    if (!view) return undefined;
    const labels = [view.labelRect(0), view.labelRect(1)].filter((r): r is Rect => r !== null);
    return inflate(union([...view.line.geometry.samples.map((p) => ({ x: p.x, y: p.y, width: 0, height: 0 })), ...labels]), CAMERA_ROOM.message);
  }

  private rectOf(id: string): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    if (object.type === "participant") {
      const head = this.heads.get(id);
      return head ? inflate(head.rect, CAMERA_ROOM.head) : undefined;
    }
    return this.messageRect(id);
  }

  bounds(region: CameraRegion): Framing {
    if (region.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const named = new Set(region.ids);
    const rects: Rect[] = [];
    for (const id of region.ids) {
      const rect = this.rectOf(id);
      if (rect) rects.push(rect);
    }
    const participants = region.ids.filter((id) => this.model.get(id)?.type === "participant");
    if (new Set(participants).size >= 2) {
      for (const id of this.messages.keys()) {
        const ends = this.model.get(id)?.ends;
        if (named.has(id) || !ends || ends[0] === ends[1] || !named.has(ends[0]) || !named.has(ends[1])) continue;
        const rect = this.messageRect(id);
        if (rect) rects.push(rect);
      }
    }
    if (rects.length === 0) return { rect: this.layout.top, scale: 1 };
    return { rect: union(rects), scale: 1 };
  }

  anchor(id: string, at: ViewAt<SequenceFrame>): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    if (object.type === "participant") return this.heads.get(id)?.rect;
    const view = this.messages.get(id);
    if (!view) return undefined;
    const state = this.state(at.step);
    const label = view.labelRect(state.objects.get(id)?.status);
    const mid = view.line.geometry.mid;
    const markRoom = view.placed.label.markRoom;
    return label ? { ...label, x: label.x + markRoom, width: Math.max(1, label.width - markRoom) } : { x: mid.x - 5, y: mid.y - 5, width: 10, height: 10 };
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const [id, view] of this.heads) {
      if (!state.drawn.has(id)) continue;
      rects.push(inflate(view.rect, OBSTACLE.head));
      const badge = view.badgeRect(state.objects.get(id)?.badge ?? null);
      if (badge) rects.push(inflate(badge, 2));
      rects.push(...view.cornerRects());
      lines.push(view.lifelinePoints());
    }
    for (const [id, view] of this.messages) {
      if (!state.drawn.has(id)) continue;
      const label = view.labelRect(state.objects.get(id)?.status);
      if (label) rects.push(inflate(label, OBSTACLE.label));
      lines.push(view.line.geometry.samples.filter((_, i, all) => i % 4 === 0 || i === all.length - 1));
    }
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: SequenceFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    for (const [id, view] of this.heads) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.busyPhase);
    }
    for (const [id, view] of this.messages) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.drawing.get(id));
    }
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.heads.values()) out.push(...view.covers());
    for (const view of this.messages.values()) out.push(...view.line.covers());
    return out;
  }

  shapes(at: ViewAt<SequenceFrame>): Shape[] {
    const shapes = sequenceShapes(
      this.engine,
      (id) => {
        const head = this.heads.get(id);
        return head ? { rect: head.placed.rect, radius: HEAD.radius } : undefined;
      },
      (id) => {
        const view = this.messages.get(id);
        return view ? { points: view.line.geometry.samples, label: (status) => view.labelRect(status) } : undefined;
      },
      at,
    );
    return shapes.map((shape) => {
      if (shape.form !== "body") return shape;
      const outline = this.heads.get(shape.id)?.outline();
      return outline ? { ...shape, outline } : shape;
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
