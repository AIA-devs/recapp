import { tween, type CameraRegion } from "../../core/frame.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CalloutSide, CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { baselineOffset } from "../../render/fonts.js";
import { badgeWidthFor, BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { markGlyph, statusGlyph } from "../../render/glyphs.js";
import { LINE } from "../../render/line.js";
import { make, round, setAttr, setOpacity, setText, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { ChecklistEngine } from "./engine.js";
import type { ChecklistFrame, ObjectFrame, ResultFrame, TallyFrame } from "./frame.js";
import { RESULT_KEYS, resultGlyph, riskGlyph, type ResultKey } from "./glyphs.js";
import { BOX, computeChecklistLayout, layoutAspect, STYLE, TALLY, tallyPieces, tallyWidth, type ChecklistLayout, type HeaderBox, type ItemBox, type LinkRoute } from "./layout.js";
import { NOT_ASKED } from "./estimate.js";
import type { ChecklistModel, Section } from "./model.js";
import type { ChecklistState, Tally } from "./state.js";
import { checklistShapes } from "./select.js";

const OBSTACLE = { item: 6, glyph: 9, text: 3, far: 4000, clear: 2 } as const;
const CAMERA_ROOM = { item: 10, link: 8 } as const;
const BADGE_HALF = 9;
const TALLY_GLYPH_SCALE = TALLY.glyph / 13;

class ItemView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly fill: SVGPathElement;
  private readonly hatch: SVGPathElement | null;
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly labels: TextBlock[];
  private readonly notAsked: SVGTextElement[];
  private readonly outcome: TextBlock | null;
  private readonly result: GlyphSlot<ResultKey> | null;
  private readonly status: GlyphSlot<Status> | null;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly box: ItemBox,
    model: ChecklistModel,
    private readonly env: ViewEnv,
    hatchFill: string,
  ) {
    const rect = box.rect;
    const body = rectPath(0, 0, rect.width, rect.height, BOX.radius);
    this.root = make(doc, "g", { class: `rv-cl-item rv-cl-${box.section}`, "data-id": box.id, transform: translate(rect.x, rect.y) }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-body", d: body }, this.root);
    this.hatch = box.section === "work" ? make(doc, "path", { class: "rv-hatch-fill", d: body, fill: hatchFill }, this.root) : null;
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "path", { class: "rv-outline", d: body }, this.root), mark: undefined });
    const labelGroup = make(doc, "g", {}, this.root);
    this.labels = [0, 1].map(() => new TextBlock(doc, labelGroup, "rv-label", STYLE.label, env.measure));
    this.notAsked = box.section === "work" && model.unasked(box.id) ? this.labels.map(() => make(doc, "text", { class: "rv-cl-detail" }, this.root)) : [];
    for (const text of this.notAsked) setText(text, NOT_ASKED);
    for (const detail of box.details) {
      const block = new TextBlock(doc, this.root, "rv-cl-detail", STYLE.detail, env.measure);
      block.set(detail.text, { x: box.textX, y: detail.top, anchor: "start", width: box.textWidth + 1, line: BOX.line });
    }
    const outcome = box.section === "ask" ? model.outcome(box.id) : null;
    this.outcome = outcome !== null ? new TextBlock(doc, this.root, "rv-cl-detail rv-cl-outcome", STYLE.outcome, env.measure) : null;
    this.outcome?.set(outcome, { x: box.textX, y: box.outcomeTop, anchor: "start", width: box.textWidth + 1, line: BOX.line });
    this.result = box.section === "ask" ? new GlyphSlot<ResultKey>(doc, this.root, RESULT_KEYS, (d, key) => ({ element: resultGlyph(d, key), dots: [] })) : null;
    if (box.section === "risk" && box.glyph) {
      const glyph = riskGlyph(doc, model.level(box.id));
      setAttr(glyph, "transform", translate(box.glyph.x, box.glyph.y));
      this.root.appendChild(glyph);
    }
    this.status = box.section === "work" ? new GlyphSlot<Status>(doc, this.root, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key))) : null;
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  get rect(): Rect {
    return this.box.rect;
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const { x, y } = this.box.rect;
    const out: (Cover | null)[] = [this.mark.cover(GLYPH_HALF.mark, x, y), this.badge.cover(x, y)];
    if (this.status) out.push(this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x, y));
    return out.filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame, result: ResultFrame | undefined, busyPhase: number): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const box = this.box;
    const w = box.rect.width;
    const h = box.rect.height;
    const off = weight(f.status, "off");
    const removed = weight(f.mark, "removed");
    setOpacity(this.fill, 1 - off);
    if (this.hatch) setOpacity(this.hatch, weight(f.status, "error"));
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", `rv-outline${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(outline.el, share);
    });
    const ink = off > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(off * 100)}%, var(--rv-text))` : null;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: box.textX, y: BOX.padY, anchor: "start", width: box.textWidth + 1, line: BOX.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(ink);
      const suffix = this.notAsked[i];
      if (suffix) this.placeNotAsked(suffix, block, share);
    });
    if (this.outcome && result) this.outcome.opacity(result.outcome);
    if (this.result && box.glyph && result) this.result.draw(tween<ResultKey | null>(result.from ?? "none", result.to ?? "none", result.p), { x: box.glyph.x, y: box.glyph.y, scale: 1 }, 0);
    this.status?.draw(f.status, { x: 0, y: 0, scale: 1 }, busyPhase);
    this.mark.draw(f.mark, { x: 0, y: h, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: w, y: 0, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(-grow, -grow, w + 2 * grow, h + 2 * grow, BOX.radius + grow) }));
  }

  private placeNotAsked(text: SVGTextElement, block: TextBlock, share: number): void {
    setOpacity(text, share);
    const widths = block.lineWidths();
    const lines = Math.max(1, block.lineCount());
    const last = widths[widths.length - 1] ?? 0;
    const room = this.env.measure.width(NOT_ASKED, STYLE.detail);
    const fits = last + BOX.notAskedGap + room <= this.box.textWidth + 1;
    const line = fits ? lines - 1 : lines;
    setAttr(text, "x", this.box.textX + (fits ? last + BOX.notAskedGap : 0));
    setAttr(text, "y", BOX.padY + line * BOX.line + BOX.line / 2 + baselineOffset(STYLE.detail.size));
  }

  badgeRect(badge: string | null): Rect | null {
    if (badge === null) return null;
    const width = badgeWidthFor(badge, this.env.measure);
    const r = this.box.rect;
    return { x: r.x + r.width + 8 - width, y: r.y - BADGE_HALF - 1, width, height: 2 * BADGE_HALF + 2 };
  }

  cornerRects(): Rect[] {
    const r = this.box.rect;
    const g = OBSTACLE.glyph;
    const out = [{ x: r.x - g, y: r.y + r.height - g, width: 2 * g, height: 2 * g }];
    if (this.box.section === "work") out.push({ x: r.x - g, y: r.y - g, width: 2 * g, height: 2 * g });
    return out;
  }
}

class LinkView {
  readonly root: SVGGElement;
  private readonly ringLayer: SVGGElement;
  private readonly rings: SVGPathElement[] = [];
  private readonly lines: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly mark: GlyphSlot<Mark>;
  private readonly d: string;
  private shown = 0;

  constructor(
    private readonly doc: Document,
    parent: Element,
    readonly route: LinkRoute,
  ) {
    const [segment] = route.segments;
    this.d = segment ? `M${round(segment[0].x)} ${round(segment[0].y)}C${round(segment[1].x)} ${round(segment[1].y)} ${round(segment[2].x)} ${round(segment[2].y)} ${round(segment[3].x)} ${round(segment[3].y)}` : "";
    this.root = make(doc, "g", { class: "rv-edge rv-cl-link", "data-id": route.id }, parent);
    this.ringLayer = make(doc, "g", {}, this.root);
    for (let i = 0; i < 2; i++) this.lines.push({ el: make(doc, "path", { class: "rv-edge-line rv-s-sync", d: this.d }, this.root), mark: undefined });
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const mark = this.mark.cover(GLYPH_HALF.mark);
    return mark ? [mark] : [];
  }

  draw(f: ObjectFrame): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    pair(f.mark).forEach(([mark, share], i) => {
      const entry = this.lines[i];
      if (!entry) return;
      if (entry.mark !== mark) {
        entry.mark = mark;
        setAttr(entry.el, "class", `rv-edge-line rv-s-sync${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(entry.el, share);
    });
    const quarter = this.route.quarter;
    this.mark.draw(f.mark, { x: quarter.x, y: quarter.y, scale: LINE.glyphScale }, 0);
    while (this.rings.length < f.pulses.length) this.rings.push(make(this.doc, "path", { class: "rv-halo-line", d: this.d }, this.ringLayer));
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

class HeaderView {
  readonly root: SVGTextElement;
  readonly width: number;

  constructor(
    doc: Document,
    parent: Element,
    readonly box: HeaderBox,
    env: ViewEnv,
  ) {
    this.root = make(doc, "text", { class: "rv-cl-header", x: box.x, y: box.y + BOX.header / 2 + baselineOffset(STYLE.header.size) }, parent);
    setText(this.root, box.text);
    this.width = env.measure.width(box.text, STYLE.header);
  }

  rect(): Rect {
    return { x: this.box.x, y: this.box.y, width: this.width, height: BOX.header };
  }

  draw(opacity: number): void {
    setOpacity(this.root, opacity);
  }
}

class TallyLine {
  readonly root: SVGGElement;
  private text: string | null = null;

  constructor(
    private readonly doc: Document,
    parent: Element,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-cl-tally-line" }, parent);
  }

  show(tally: Tally, opacity: number): void {
    setOpacity(this.root, opacity);
    if (opacity <= 0 || tally.text === this.text) return;
    this.text = tally.text;
    while (this.root.firstChild) this.root.firstChild.remove();
    const y = STYLE.tally.line / 2;
    for (const piece of tallyPieces(tally, this.env.measure)) {
      if (piece.kind === "text") {
        const text = make(this.doc, "text", { class: "rv-cl-tally", x: piece.x, y: y + baselineOffset(STYLE.tally.size) }, this.root);
        text.textContent = piece.text;
        continue;
      }
      const glyph = resultGlyph(this.doc, (piece.key ?? "none") as ResultKey);
      setAttr(glyph, "transform", translate(piece.x + piece.width / 2, y, TALLY_GLYPH_SCALE));
      this.root.appendChild(glyph);
    }
  }
}

class TallyView {
  readonly root: SVGGElement;
  private readonly lines: [TallyLine, TallyLine];

  constructor(doc: Document, parent: Element, rect: Rect, env: ViewEnv) {
    this.root = make(doc, "g", { class: "rv-cl-tally-view", transform: translate(rect.x, rect.y) }, parent);
    this.lines = [new TallyLine(doc, this.root, env), new TallyLine(doc, this.root, env)];
  }

  draw(frame: TallyFrame): void {
    const [a, b] = this.lines;
    if (frame.from.text === frame.to.text || frame.p >= 1) {
      a.show(frame.to, 0);
      b.show(frame.to, 1);
      return;
    }
    a.show(frame.from, 1 - frame.p);
    b.show(frame.to, frame.p);
  }
}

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

export class ChecklistView implements SceneView<ChecklistFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: ChecklistLayout;
  private readonly model: ChecklistModel;
  private readonly aspect: number;
  private readonly items = new Map<string, ItemView>();
  private readonly links = new Map<string, LinkView>();
  private readonly headers = new Map<Section, HeaderView>();
  private readonly tally: TallyView;
  private readonly pattern: SVGPatternElement;
  private readonly obstacleCache = new Map<number, Obstacles>();
  private zoom = NaN;

  constructor(
    readonly engine: ChecklistEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.aspect = layoutAspect(env.aspect);
    this.layout = computeChecklistLayout({ model: engine.model, measure: env.measure, tallies: engine.tallies() }, this.aspect);
    this.element = make(doc, "g", { class: "rv-scene rv-checklist" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const textLayer = make(doc, "g", {}, this.content);
    const linkLayer = make(doc, "g", {}, this.content);
    const itemLayer = make(doc, "g", {}, this.content);
    this.tally = new TallyView(doc, textLayer, this.layout.tally, env);
    for (const [section, box] of this.layout.headers) this.headers.set(section, new HeaderView(doc, textLayer, box, env));
    for (const [id, route] of this.layout.links) this.links.set(id, new LinkView(doc, linkLayer, route));
    for (const [id, box] of this.layout.items) this.items.set(id, new ItemView(doc, itemLayer, box, this.model, env, `url(#${hatchId})`));
  }

  fits(aspect: number): boolean {
    return layoutAspect(aspect) === this.aspect;
  }

  private state(step: number): ChecklistState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private rectOf(id: string): Rect | undefined {
    const item = this.layout.items.get(id);
    if (item) return inflate(item.rect, CAMERA_ROOM.item);
    const link = this.layout.links.get(id);
    return link ? inflate(bbox(link.points), CAMERA_ROOM.link) : undefined;
  }

  bounds(region: CameraRegion, at: ViewAt<ChecklistFrame>): Framing {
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
    const item = this.layout.items.get(id);
    if (item) return item.rect;
    const link = this.layout.links.get(id);
    return link ? { x: link.mid.x - 1, y: link.mid.y - 1, width: 2, height: 2 } : undefined;
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const [id, view] of this.items) {
      if (!state.drawn.has(id)) continue;
      rects.push(inflate(view.rect, OBSTACLE.item));
      const badge = view.badgeRect(state.objects.get(id)?.badge ?? null);
      if (badge) rects.push(inflate(badge, 2));
      rects.push(...view.cornerRects());
    }
    for (const [section, view] of this.headers) if (this.model.ids(section).some((id) => state.drawn.has(id))) rects.push(inflate(view.rect(), OBSTACLE.text));
    rects.push(inflate({ ...this.layout.tally, width: tallyWidth(state.moment.tally, this.env.measure) }, OBSTACLE.text));
    for (const [id, link] of this.layout.links) if (state.drawn.has(id)) lines.push(link.points);
    if (this.layout.gap) rects.push(this.layout.gap);
    rects.push(...this.sideRects());
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  private sideRects(): Rect[] {
    const out: Rect[] = [];
    const below = this.layout.arrangement === "below" ? this.layout.columns.get("risk") : undefined;
    for (const [section, column] of this.layout.columns) {
      const far = OBSTACLE.far;
      const clear = OBSTACLE.clear;
      out.push({ x: column.x, y: column.y - far, width: column.width, height: far - clear });
      const stopsAtRisks = below !== undefined && section !== "risk";
      const end = stopsAtRisks ? below.y - BOX.header - clear : column.y + column.height + far;
      const start = column.y + column.height + clear;
      if (end > start) out.push({ x: column.x, y: start, width: column.width, height: end - start });
    }
    return out;
  }

  draw(frame: ChecklistFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    this.tally.draw(frame.tally);
    for (const [section, view] of this.headers) view.draw(frame.headers[section]);
    for (const [id, view] of this.links) {
      const f = frame.objects.get(id);
      if (f) view.draw(f);
    }
    for (const [id, view] of this.items) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.results.get(id), frame.busyPhase);
    }
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.links.values()) out.push(...view.covers());
    for (const view of this.items.values()) out.push(...view.covers());
    return out;
  }

  shapes(at: ViewAt<ChecklistFrame>): Shape[] {
    return checklistShapes(this.engine, this.layout, at);
  }

  calloutSide(id: string): CalloutSide | null {
    const section = this.layout.items.get(id)?.section;
    if (section === undefined) return null;
    return section === "ask" ? "left" : "right";
  }

  destroy(): void {
    this.element.remove();
  }
}
