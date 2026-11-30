import type { CameraRegion } from "../../core/frame.js";
import { mix } from "../../core/frame.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, Polyline, union, type Point } from "../../layout/geometry.js";
import { badgeWidthFor, BADGE, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight, BadgeSlot } from "../../render/facts.js";
import { baselineOffset, TEXT } from "../../render/fonts.js";
import { markGlyph, statusGlyph } from "../../render/glyphs.js";
import { LINE } from "../../render/line.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { StatesEngine } from "./engine.js";
import type { ObjectFrame, StatesFrame, TokenGhost } from "./frame.js";
import { computeStatesLayout, PLATE, SIZE, TOKEN, tokenCentre, tokenText, type LineGeo, type StateGeo, type StatesLayout } from "./layout.js";
import type { StatesModel } from "./model.js";
import { statesShapes } from "./select.js";
import type { StatesState } from "./state.js";

const CAMERA_ROOM = 10;
const HUG_FRACTION = 0.15;
const INK_FROM = 0.3;
const INK_SPAN = 0.1;
const FINAL_INSET = 3;
const PLATE_RADIUS = 4;

class StateView {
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
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly geo: StateGeo,
    final: boolean,
    env: ViewEnv,
    hatchFill: string,
  ) {
    const { rect, radius } = geo;
    const body = rectPath(0, 0, rect.width, rect.height, radius);
    this.root = make(doc, "g", { class: "rv-st-state", "data-id": id, transform: translate(rect.x, rect.y) }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-body", d: body }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d: body, fill: hatchFill }, this.root);
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "path", { class: "rv-outline", d: body }, this.root), mark: undefined });
    if (final) make(doc, "path", { class: "rv-st-final", d: rectPath(FINAL_INSET, FINAL_INSET, rect.width - 2 * FINAL_INSET, rect.height - 2 * FINAL_INSET, radius - FINAL_INSET) }, this.root);
    const labelGroup = make(doc, "g", {}, this.root);
    this.labels = [0, 1].map(() => new TextBlock(doc, labelGroup, "rv-label", TEXT.label, env.measure));
    const subGroup = make(doc, "g", {}, this.root);
    const subClass = geo.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new TextBlock(doc, subGroup, subClass, geo.subStyle, env.measure));
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.status = new GlyphSlot<Status>(doc, this.root, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const { x, y } = this.geo.rect;
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x, y), this.mark.cover(GLYPH_HALF.mark, x, y), this.badge.cover(x, y)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame, busyPhase: number): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const { rect, radius } = this.geo;
    const w = rect.width;
    const h = rect.height;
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
    const sub = this.geo.hasSub && (f.sublabel.from !== null || f.sublabel.to !== null);
    const textHeight = TEXT.label.line + (sub ? SIZE.subGap + this.geo.subStyle.line : 0);
    const top = (h - textHeight) / 2;
    const cx = w / 2;
    const ink = off > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(off * 100)}%, var(--rv-text))` : null;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: cx, y: top, anchor: "middle", width: this.geo.textWidth + 4, line: TEXT.label.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(ink);
    });
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: cx, y: top + TEXT.label.line + SIZE.subGap, anchor: "middle", width: this.geo.textWidth + 4, line: this.geo.subStyle.line });
      block.opacity(share);
    });
    this.status.draw(f.status, { x: radius, y: 0, scale: 1 }, busyPhase);
    this.mark.draw(f.mark, { x: radius, y: h, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: w - radius, y: 0, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (g) => ({ d: rectPath(-g, -g, w + 2 * g, h + 2 * g, radius + g) }));
  }

  badgeRect(badge: string | null, measure: ViewEnv["measure"]): Rect | null {
    if (badge === null) return null;
    const width = badgeWidthFor(badge, measure);
    const r = this.geo.rect;
    return { x: r.x + r.width - this.geo.radius + BADGE.overhang - width, y: r.y - BADGE.height / 2 - 1, width, height: BADGE.height + 2 };
  }
}

class TransitionView {
  readonly root: SVGGElement;
  readonly plateRoot: SVGGElement;
  private readonly rings: SVGPathElement[] = [];
  private readonly ringLayer: SVGGElement;
  private readonly lines: { line: SVGPathElement; arrow: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly plate: SVGRectElement;
  private readonly takenPlate: SVGRectElement;
  private readonly labelGroup: SVGGElement;
  private readonly labels: TextBlock[];
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private shown = 0;

  constructor(
    private readonly doc: Document,
    lineParent: Element,
    plateParent: Element,
    readonly id: string,
    readonly geo: LineGeo,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-edge rv-st-transition", "data-id": id }, lineParent);
    this.ringLayer = make(doc, "g", {}, this.root);
    for (let i = 0; i < 2; i++) {
      this.lines.push({
        line: make(doc, "path", { class: "rv-edge-line", d: geo.d }, this.root),
        arrow: make(doc, "path", { class: "rv-arrow", d: geo.arrow }, this.root),
        mark: undefined,
      });
    }
    const plate = geo.plate;
    this.plateRoot = make(doc, "g", { class: "rv-st-plate", "data-id": id }, plateParent);
    const box = { x: plate.rect.x, y: plate.rect.y, width: plate.rect.width, height: plate.rect.height, rx: PLATE_RADIUS };
    this.plate = make(doc, "rect", { ...box, class: "rv-st-plate-paper" }, this.plateRoot);
    this.takenPlate = make(doc, "rect", { ...box, class: "rv-st-plate-taken" }, this.plateRoot);
    this.labelGroup = make(doc, "g", {}, this.plateRoot);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.labelGroup, "rv-edge-label", TEXT.edgeLabel, env.measure));
    this.mark = new GlyphSlot<Mark>(doc, this.plateRoot, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.status = new GlyphSlot<Status>(doc, this.plateRoot, STATUSES, (d, key) => (key === "error" || key === "off" ? statusGlyph(d, key) : null));
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const out: Cover[] = [];
    const status = this.status.cover((key) => (key === "error" || key === "off" ? GLYPH_HALF.status(key) : null));
    const mark = this.mark.cover(GLYPH_HALF.mark);
    if (status) out.push(status);
    if (mark) out.push(mark);
    return out;
  }

  draw(f: ObjectFrame, taken: number): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.plateRoot, opacity);
    if (opacity <= 0) return;
    pair(f.mark).forEach(([mark, share], i) => {
      const entry = this.lines[i];
      if (!entry) return;
      if (entry.mark !== mark) {
        entry.mark = mark;
        setAttr(entry.line, "class", `rv-edge-line${mark ? ` rv-m-${mark}` : ""}`);
        setAttr(entry.arrow, "class", `rv-arrow${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(entry.line, share);
      setOpacity(entry.arrow, share);
    });
    const plate = this.geo.plate;
    const hasLabel = f.label.from !== null || f.label.to !== null;
    setOpacity(this.plate, hasLabel ? 1 : 0);
    setOpacity(this.takenPlate, taken);
    const removed = weight(f.mark, "removed");
    const rect = plate.rect;
    const markShare = pair(f.mark).reduce((sum, [mark, share]) => sum + (mark ? share : 0), 0);
    const textX = rect.x + (rect.width + plate.markRoom * markShare) / 2;
    const textY = rect.y + (rect.height - TEXT.edgeLabel.line) / 2;
    const inkShare = Math.max(0, Math.min(1, (taken - INK_FROM) / INK_SPAN));
    const ink = inkShare > 0 ? `color-mix(in srgb, var(--rv-on-accent) ${round(inkShare * 100)}%, var(--rv-text-2))` : null;
    setAttr(this.labelGroup, "class", inkShare >= 0.5 ? "rv-st-on-accent" : "");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: textX, y: textY, anchor: "middle", width: plate.textWidth + 4, line: TEXT.edgeLabel.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(ink);
    });
    const markAt = plate.empty ? this.geo.quarter : { x: rect.x + PLATE.padX + GLYPH_HALF.mark().w * LINE.glyphScale - 2, y: rect.y + rect.height / 2 };
    this.mark.draw(f.mark, { x: markAt.x, y: markAt.y, scale: LINE.glyphScale }, 0);
    this.status.draw(f.status, { x: plate.point.x, y: plate.point.y, scale: LINE.glyphScale }, 0);
    while (this.rings.length < f.pulses.length) this.rings.push(make(this.doc, "path", { class: "rv-halo-line", d: this.geo.d }, this.ringLayer));
    const halo = LINE.halo;
    this.rings.forEach((ring, i) => {
      const pulse = f.pulses[i];
      if (!pulse) {
        setOpacity(ring, 0);
        return;
      }
      setAttr(ring, "style", `stroke-width: ${round(pulse.still ? halo.still : halo.start + halo.grow * pulse.phase)}px`);
      setOpacity(ring, (pulse.still ? halo.alphaStill : halo.alpha * (1 - pulse.phase)) * pulse.opacity);
    });
  }
}

class EntryView {
  readonly root: SVGGElement;

  constructor(doc: Document, parent: Element, entry: NonNullable<StatesLayout["entry"]>) {
    this.root = make(doc, "g", { class: "rv-st-entry" }, parent);
    make(doc, "path", { class: "rv-edge-line", d: entry.d }, this.root);
    make(doc, "path", { class: "rv-arrow", d: entry.arrow }, this.root);
    make(doc, "circle", { class: "rv-st-entry-dot", cx: entry.dot.x, cy: entry.dot.y, r: SIZE.entryDot }, this.root);
  }

  draw(f: ObjectFrame | undefined): void {
    setOpacity(this.root, f ? f.visible * dimOpacity(f) : 0);
  }
}

class TokenView {
  readonly root: SVGGElement;
  private readonly halo: SVGPathElement;
  private readonly shape: SVGPathElement;
  private readonly texts: { text: SVGTextElement; item: SVGTSpanElement; tag: SVGTSpanElement; key: string }[] = [];
  private at: { point: Point; width: number } | null = null;

  constructor(
    doc: Document,
    parent: Element,
    private readonly item: string | undefined,
    private readonly env: ViewEnv,
    private readonly hug: number | null,
  ) {
    this.root = make(doc, "g", { class: "rv-st-token" }, parent);
    this.halo = make(doc, "path", { class: "rv-token-halo" }, this.root);
    this.shape = make(doc, "path", { class: "rv-token-shape" }, this.root);
    for (let i = 0; i < 2; i++) {
      const text = make(doc, "text", { class: "rv-token-text", "text-anchor": "start", y: baselineOffset(TEXT.packet.size) }, this.root);
      const item = make(doc, "tspan", { class: "rv-st-token-item" }, text);
      const tag = make(doc, "tspan", { class: "rv-st-token-tag" }, text);
      this.texts.push({ text, item, tag, key: "" });
    }
    setOpacity(this.root, 0);
  }

  cover(): Cover | null {
    const at = this.at;
    if (!at) return null;
    const w = at.width / 2 + TOKEN.halo;
    const h = TOKEN.height / 2 + TOKEN.halo;
    return { rect: { x: at.point.x - w, y: at.point.y - h, width: 2 * w, height: 2 * h }, radius: h };
  }

  private write(index: number, tag: string | null, opacity: number): number {
    const entry = this.texts[index];
    if (!entry) return 0;
    const size = tokenText(this.item, tag, this.env.measure);
    const key = `${this.item ?? ""}\u0000${tag ?? ""}`;
    if (entry.key !== key) {
      entry.key = key;
      entry.item.textContent = this.item ?? "";
      entry.tag.textContent = tag === null ? "" : `${this.item !== undefined ? " " : ""}${tag}`;
    }
    const inner = size.itemWidth + (this.item !== undefined && tag !== null ? TOKEN.gap : 0) + size.tagWidth;
    setAttr(entry.text, "x", -inner / 2);
    setOpacity(entry.text, opacity);
    return size.width;
  }

  place(centre: Point | null, ghost: TokenGhost | null, held: number): void {
    if (!centre || !ghost || ghost.opacity <= 0) {
      this.at = null;
      setOpacity(this.root, 0);
      return;
    }
    const tag = ghost.tag;
    let width: number;
    if (tag.from === tag.to || tag.p >= 1) {
      width = this.write(0, tag.to, 1);
      this.write(1, null, 0);
    } else if (tag.p <= 0) {
      width = this.write(0, tag.from, 1);
      this.write(1, null, 0);
    } else {
      const a = this.write(0, tag.from, 1 - tag.p);
      const b = this.write(1, tag.to, tag.p);
      width = mix(a, b, tag.p);
    }
    const point = this.hug === null ? centre : { x: centre.x + ((width - this.hug) / 2) * held, y: centre.y };
    const h = TOKEN.height;
    const d = this.item === undefined && tag.from === null && tag.to === null ? rectPath(-TOKEN.dot / 2, -TOKEN.dot / 2, TOKEN.dot, TOKEN.dot, TOKEN.dot / 2) : rectPath(-width / 2, -h / 2, width, h, h / 2);
    setAttr(this.halo, "d", d);
    setAttr(this.shape, "d", d);
    setAttr(this.root, "transform", translate(point.x, point.y));
    setOpacity(this.root, ghost.opacity);
    this.at = { point, width };
  }
}

export class StatesView implements SceneView<StatesFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: StatesLayout;
  private readonly model: StatesModel;
  private readonly states = new Map<string, StateView>();
  private readonly transitions = new Map<string, TransitionView>();
  private readonly travels = new Map<string, Polyline>();
  private readonly entry: EntryView | null;
  private readonly tokens: TokenView[];
  private readonly pattern: SVGPatternElement;
  private readonly obstacleCache = new Map<number, Obstacles>();
  private readonly titled: boolean;
  private zoom = NaN;

  constructor(
    readonly engine: StatesEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.titled = engine.model.scene.steps.some((step) => step.title !== undefined);
    this.layout = computeStatesLayout(engine.model, env.measure);
    this.element = make(doc, "g", { class: "rv-scene rv-states" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const lineLayer = make(doc, "g", {}, this.content);
    const entryLayer = make(doc, "g", {}, this.content);
    const stateLayer = make(doc, "g", {}, this.content);
    const plateLayer = make(doc, "g", {}, this.content);
    const tokenLayer = make(doc, "g", {}, this.content);
    for (const id of this.model.transitions) {
      const geo = this.layout.lines.get(id);
      if (!geo) continue;
      this.transitions.set(id, new TransitionView(doc, lineLayer, plateLayer, id, geo, env));
      this.travels.set(id, new Polyline(geo.travel));
    }
    this.entry = this.layout.entry ? new EntryView(doc, entryLayer, this.layout.entry) : null;
    for (const id of this.model.states) {
      const geo = this.layout.states.get(id);
      if (geo) this.states.set(id, new StateView(doc, stateLayer, id, geo, this.model.isFinal(id), env, `url(#${hatchId})`));
    }
    const hug = this.layout.direction === "down" ? this.layout.token.width : null;
    this.tokens = [new TokenView(doc, tokenLayer, this.model.scene.item, env, hug), new TokenView(doc, tokenLayer, this.model.scene.item, env, hug)];
  }

  fits(): boolean {
    return true;
  }

  private state(step: number): StatesState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private rectOf(id: string): Rect | undefined {
    const state = this.layout.states.get(id);
    if (state) return inflate(union([state.rect, state.token]), CAMERA_ROOM);
    const line = this.layout.lines.get(id);
    if (!line) return undefined;
    const xs = line.samples.map((p) => p.x);
    const ys = line.samples.map((p) => p.y);
    const box = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
    return inflate(union([box, line.plate.rect]), CAMERA_ROOM);
  }

  private headRects(state: StatesState): Rect[] {
    const out: Rect[] = [];
    for (const [id, view] of this.states) {
      if (!state.drawn.has(id)) continue;
      out.push(view.geo.rect);
      const badge = view.badgeRect(state.objects.get(id)?.badge ?? null, this.env.measure);
      if (badge) out.push(badge);
    }
    for (const [id, view] of this.transitions) if (state.drawn.has(id) && !view.geo.plate.empty) out.push(view.geo.plate.rect);
    const at = state.lasting.at;
    const geo = at !== null ? this.layout.states.get(at) : undefined;
    if (geo) out.push(geo.token);
    return out;
  }

  private lift(rect: Rect, state: StatesState): Rect {
    if (!this.titled) return rect;
    const above = this.headRects(state).filter((head) => head.y < rect.y);
    return above.length === 0 ? rect : union([rect, ...above]);
  }

  bounds(region: CameraRegion, at: ViewAt<StatesFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const rects: Rect[] = [];
    for (const id of region.ids) {
      const rect = this.rectOf(id);
      if (rect) rects.push(rect);
    }
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: this.lift(union(rects), this.state(at.step)), scale: 1 };
  }

  anchor(id: string): Rect | undefined {
    const state = this.layout.states.get(id);
    if (state) return state.rect;
    return this.layout.lines.get(id)?.plate.rect;
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const [id, view] of this.states) {
      if (!state.drawn.has(id)) continue;
      rects.push(inflate(view.geo.rect, 6));
      const badge = view.badgeRect(state.objects.get(id)?.badge ?? null, this.env.measure);
      if (badge) rects.push(inflate(badge, 2));
      rects.push(...view.geo.signs);
    }
    for (const [id, view] of this.transitions) {
      if (!state.drawn.has(id)) continue;
      lines.push(view.geo.samples);
      if (!view.geo.plate.empty || state.moment.route.includes(id)) rects.push(inflate(view.geo.plate.rect, 2));
    }
    const at = state.lasting.at;
    const geo = at !== null ? this.layout.states.get(at) : undefined;
    if (geo) rects.push(inflate(geo.token, 3));
    if (this.layout.entry && this.model.scene.start !== undefined && state.drawn.has(this.model.scene.start)) rects.push(this.layout.entry.rect);
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  private held(ghost: TokenGhost): number {
    const at = ghost.at;
    if (at.kind === "rest") return 1;
    return Math.max(0, 1 - at.fraction / HUG_FRACTION, (at.fraction - (1 - HUG_FRACTION)) / HUG_FRACTION);
  }

  private tokenPoint(ghost: TokenGhost): Point | null {
    const at = ghost.at;
    if (at.kind === "rest") {
      const geo = this.layout.states.get(at.state);
      return geo ? tokenCentre(geo) : null;
    }
    const travel = this.travels.get(at.transition);
    return travel ? travel.at(at.fraction).point : null;
  }

  draw(frame: StatesFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    for (const [id, view] of this.transitions) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.taken.get(id) ?? 0);
    }
    const start = this.model.scene.start;
    this.entry?.draw(start !== undefined ? frame.objects.get(start) : undefined);
    for (const [id, view] of this.states) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.busyPhase);
    }
    this.tokens.forEach((token, i) => {
      const ghost = frame.tokens[i] ?? null;
      token.place(ghost ? this.tokenPoint(ghost) : null, ghost, ghost ? this.held(ghost) : 1);
    });
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.states.values()) out.push(...view.covers());
    for (const view of this.transitions.values()) out.push(...view.covers());
    for (const token of this.tokens) {
      const cover = token.cover();
      if (cover) out.push(cover);
    }
    return out;
  }

  shapes(at: ViewAt<StatesFrame>): Shape[] {
    return statesShapes(this.engine, this.layout, at);
  }

  destroy(): void {
    this.element.remove();
  }
}

