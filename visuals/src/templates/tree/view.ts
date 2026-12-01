import type { CameraRegion } from "../../core/frame.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CalloutPin, CalloutSide, CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { badgeWidthFor, BADGE, BadgeSlot, dimOpacity, glyphCover, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { markGlyph, statusGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { TreeEngine } from "./engine.js";
import type { ObjectFrame, TreeFrame } from "./frame.js";
import { chevronGlyph, expandSign, kindGlyph } from "./glyphs.js";
import { BODY, CAMERA_ROOM, computeTreeLayout, ROW, STYLE, type ListLayout, type ListNode, type TreeBox, type TreeLayout } from "./layout.js";
import type { TreeModel } from "./model.js";
import { regionRow, regionRows, type Place } from "./places.js";
import { rowOf, type TreeLasting, type TreeState } from "./state.js";

const OBSTACLE = { body: 6, glyph: 9, clear: 2 } as const;
const TEXT_LINE = 17;
const FAR = 6000;

function rotated(x: number, y: number, degrees: number): string {
  return `translate(${round(x)} ${round(y)}) rotate(${round(degrees)})`;
}

function tone(share: number): string | null {
  return share > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(share * 100)}%, var(--rv-text))` : null;
}

class RowView {
  readonly outer: SVGGElement;
  private readonly inner: SVGGElement;
  private readonly clip: SVGRectElement;
  private readonly rings: RingSet;
  private readonly hatch: SVGRectElement;
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly mark: GlyphSlot<Mark>;
  private readonly chevrons: SVGGElement[];
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];
  private readonly status: GlyphSlot<Status>;
  private readonly badge: BadgeSlot;
  private shown = 0;
  private y = 0;
  private ghost: SVGGElement | null = null;

  constructor(
    doc: Document,
    parent: Element,
    defs: Element,
    private readonly clipId: string,
    readonly id: string,
    private readonly node: ListNode,
    private readonly layout: ListLayout,
    hasChildren: boolean,
    kind: string,
    env: ViewEnv,
    hatchFill: string,
  ) {
    const clipPath = make(doc, "clipPath", { id: clipId }, defs);
    this.clip = make(doc, "rect", { x: -FAR / 2, y: 0, width: FAR, height: FAR }, clipPath);
    this.outer = make(doc, "g", { class: "rv-tr-row", "data-id": id }, parent);
    this.inner = make(doc, "g", {}, this.outer);
    const w = layout.rowWidth;
    const h = ROW.height;
    this.rings = new RingSet(doc, make(doc, "g", {}, this.inner));
    this.hatch = make(doc, "rect", { class: "rv-hatch-fill", x: 0, y: 0, width: w, height: h, fill: hatchFill }, this.inner);
    make(doc, "line", { class: "rv-tr-rule", x1: 0, x2: w, y1: h, y2: h }, this.inner);
    const barX = ROW.bar / 2;
    this.bars = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-tr-bar", x1: barX, x2: barX, y1: 1, y2: h - 1 }, this.inner), mark: undefined }));
    this.mark = new GlyphSlot<Mark>(doc, this.inner, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.chevrons = hasChildren ? [chevronGlyph(doc), chevronGlyph(doc)].map((glyph) => this.inner.appendChild(glyph)) : [];
    const glyph = kindGlyph(doc, kind);
    if (glyph) {
      setAttr(glyph, "transform", translate(node.kindX, h / 2));
      this.inner.appendChild(glyph);
    }
    this.labels = [0, 1].map(() => new TextBlock(doc, this.inner, "rv-label", STYLE.label, env.measure));
    this.subs = node.subX === null ? [] : [0, 1].map(() => new TextBlock(doc, this.inner, "rv-sublabel", STYLE.sublabel, env.measure));
    this.status = new GlyphSlot<Status>(doc, this.inner, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
    this.badge = new BadgeSlot(doc, this.inner, env);
  }

  rect(): Rect {
    return { x: 0, y: this.y, width: this.layout.rowWidth, height: ROW.height };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const out: (Cover | null)[] = [this.mark.cover(GLYPH_HALF.mark, 0, this.y), this.badge.cover(0, this.y), this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), 0, this.y)];
    return out.filter((cover): cover is Cover => cover !== null);
  }

  private showGhost(place: Place, base: number): void {
    this.ghost?.remove();
    this.ghost = null;
    const ghost = place.ghost;
    if (!ghost || base * ghost.fade <= 0) return;
    const copy = this.outer.cloneNode(true) as SVGGElement;
    copy.removeAttribute("clip-path");
    setOpacity(copy, base * ghost.fade);
    setAttr(copy.firstChild as SVGGElement, "transform", translate(0, ghost.y));
    this.outer.parentNode?.insertBefore(copy, this.outer.nextSibling);
    this.ghost = copy;
  }

  draw(f: ObjectFrame, place: Place, via: number, twist: number, phase: number, reduced: boolean): void {
    const base = f.visible * dimOpacity(f);
    const opacity = base * place.fade;
    this.shown = opacity;
    setOpacity(this.outer, opacity);
    if (place.clip !== null) {
      setAttr(this.outer, "clip-path", `url(#${this.clipId})`);
      setAttr(this.clip, "y", place.clip);
    } else setAttr(this.outer, "clip-path", null);
    this.y = place.y;
    if (opacity <= 0 && !(place.ghost && base * place.ghost.fade > 0)) {
      this.showGhost(place, 0);
      return;
    }
    const h = ROW.height;
    const node = this.node;
    setAttr(this.inner, "transform", translate(0, place.y));
    const off = weight(f.status, "off");
    const removed = Math.max(weight(f.mark, "removed"), via);
    setOpacity(this.hatch, weight(f.status, "error"));
    pair(f.mark).forEach(([mark, share], i) => {
      const bar = this.bars[i];
      if (!bar) return;
      if (bar.mark !== mark) {
        bar.mark = mark;
        setAttr(bar.el, "class", `rv-tr-bar${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(bar.el, mark === null ? 0 : share * (1 - via));
    });
    this.mark.draw(f.mark, { x: ROW.bar / 2, y: h / 2, scale: 1 }, 0);
    setOpacity(this.mark.group, 1 - via);
    const [right, down] = this.chevrons;
    if (right && down) {
      if (reduced) {
        setAttr(right, "transform", rotated(node.chevronX, h / 2, 0));
        setAttr(down, "transform", rotated(node.chevronX, h / 2, 90));
        setOpacity(right, 1 - twist);
        setOpacity(down, twist);
      } else {
        setAttr(right, "transform", rotated(node.chevronX, h / 2, 90 * twist));
        setOpacity(right, 1);
        setOpacity(down, 0);
      }
    }
    const ink = tone(Math.max(off, removed));
    const top = (h - TEXT_LINE) / 2;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: node.labelX, y: top, anchor: "start", width: node.labelWidth + 1, line: TEXT_LINE });
      block.opacity(share);
      block.strike(removed);
      block.fill(ink);
    });
    if (node.subX !== null) {
      pair(f.sublabel).forEach(([value, share], i) => {
        const block = this.subs[i];
        if (!block) return;
        block.set(value, { x: node.subX as number, y: top, anchor: "start", width: node.subWidth + 1, line: TEXT_LINE });
        block.opacity(share);
        block.strike(removed);
      });
    }
    this.status.draw(f.status, { x: this.layout.statusX, y: h / 2, scale: 1 }, phase);
    this.badge.draw(f.badge, { x: this.layout.badgeRight - BADGE.overhang, y: h / 2, scale: 1, align: "end" });
    const w = this.layout.rowWidth;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(-grow, -grow, w + 2 * grow, h + 2 * grow, 3 + grow) }));
    this.showGhost(place, base);
  }
}

class BodyView {
  readonly root: SVGGElement;
  private readonly line: SVGLineElement | null;
  private readonly rings: RingSet;
  private readonly hatch: SVGPathElement;
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly via: SVGPathElement;
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly sign: SVGGElement | null;
  private readonly textRoom: number;
  private shown = 0;
  private signShown = 0;

  constructor(
    doc: Document,
    lines: Element,
    bodies: Element,
    readonly box: TreeBox,
    hasChildren: boolean,
    hasSub: boolean,
    kind: string,
    private readonly env: ViewEnv,
    hatchFill: string,
  ) {
    const { width: w, height: h } = box.body;
    const shape = rectPath(0, 0, w, h, BODY.radius);
    this.line = box.connector
      ? make(doc, "line", { class: "rv-tr-connector", x1: box.connector[0].x, y1: box.connector[0].y, x2: box.connector[1].x, y2: box.connector[1].y, "data-for": box.id }, lines)
      : null;
    this.root = make(doc, "g", { class: "rv-tr-body", "data-id": box.id, transform: translate(box.body.x, box.body.y) }, bodies);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    make(doc, "path", { class: "rv-body", d: shape }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d: shape, fill: hatchFill }, this.root);
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "path", { class: "rv-outline", d: shape }, this.root), mark: undefined });
    this.via = make(doc, "path", { class: "rv-outline rv-m-removed", d: shape }, this.root);
    const glyph = kindGlyph(doc, kind);
    if (glyph) {
      setAttr(glyph, "transform", translate(BODY.padX + BODY.glyph / 2, BODY.padY + BODY.line / 2));
      this.root.appendChild(glyph);
    }
    const textX = BODY.padX + BODY.glyph + BODY.gap;
    const room = w - textX - BODY.padX + 1;
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-label", STYLE.label, env.measure));
    this.subs = hasSub ? [0, 1].map(() => new TextBlock(doc, this.root, "rv-sublabel", STYLE.sublabel, env.measure)) : [];
    this.textRoom = room;
    this.status = new GlyphSlot<Status>(doc, this.root, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.badge = new BadgeSlot(doc, this.root, env);
    this.sign = hasChildren ? expandSign(doc) : null;
    if (this.sign) {
      setAttr(this.sign, "transform", translate(w, h));
      this.root.appendChild(this.sign);
    }
  }

  get rect(): Rect {
    return this.box.body;
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const { x, y } = this.box.body;
    const out: (Cover | null)[] = [this.mark.cover(GLYPH_HALF.mark, x, y), this.badge.cover(x, y), this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x, y)];
    if (this.sign && this.signShown > 0) out.push(glyphCover(x + this.box.body.width, y + this.box.body.height, GLYPH_HALF.open));
    return out.filter((cover): cover is Cover => cover !== null);
  }

  badgeRect(badge: string | null): Rect | null {
    if (badge === null) return null;
    const width = badgeWidthFor(badge, this.env.measure);
    const r = this.box.body;
    return { x: r.x + r.width + BADGE.overhang - width, y: r.y - BADGE.height / 2 - 1, width, height: BADGE.height + 2 };
  }

  cornerRects(): Rect[] {
    const r = this.box.body;
    const g = OBSTACLE.glyph;
    return [
      { x: r.x - g, y: r.y + r.height - g, width: 2 * g, height: 2 * g },
      { x: r.x - g, y: r.y - g, width: 2 * g, height: 2 * g },
    ];
  }

  draw(f: ObjectFrame, via: number, twist: number, phase: number): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (this.line) setOpacity(this.line, opacity);
    if (opacity <= 0) return;
    const { width: w, height: h } = this.box.body;
    const off = weight(f.status, "off");
    const removed = Math.max(weight(f.mark, "removed"), via);
    setOpacity(this.hatch, weight(f.status, "error"));
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", `rv-outline${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(outline.el, share * (1 - via));
    });
    setOpacity(this.via, via);
    const ink = tone(Math.max(off, removed));
    const textX = BODY.padX + BODY.glyph + BODY.gap;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: textX, y: BODY.padY, anchor: "start", width: this.textRoom, line: BODY.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(ink);
    });
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: textX, y: BODY.padY + BODY.line, anchor: "start", width: this.textRoom, line: BODY.line });
      block.opacity(share);
      block.strike(removed);
    });
    this.status.draw(f.status, { x: 0, y: 0, scale: 1 }, phase);
    this.mark.draw(f.mark, { x: 0, y: h, scale: 1 }, 0);
    setOpacity(this.mark.group, 1 - via);
    this.badge.draw(f.badge, { x: w, y: 0, scale: 1, align: "end" });
    this.signShown = 1 - twist;
    if (this.sign) setOpacity(this.sign, this.signShown);
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(-grow, -grow, w + 2 * grow, h + 2 * grow, BODY.radius + grow) }));
  }
}

interface Motion {
  prev: TreeLasting;
  cur: TreeLasting;
  p: number;
}

export class TreeView implements SceneView<TreeFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: TreeLayout;
  private readonly model: TreeModel;
  private readonly rows = new Map<string, RowView>();
  private readonly bodies = new Map<string, BodyView>();
  private readonly pattern: SVGPatternElement;
  private zoom = NaN;

  constructor(
    readonly engine: TreeEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.layout = computeTreeLayout(engine.model, engine.states, env.measure);
    this.element = make(doc, "g", { class: "rv-scene rv-tree" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const lineLayer = make(doc, "g", {}, this.content);
    const nodeLayer = make(doc, "g", {}, this.content);
    const hatch = `url(#${hatchId})`;
    const layout = this.layout;
    this.model.ids.forEach((id, i) => {
      const hasChildren = this.model.hasChildren(id);
      const kind = this.model.kindOf(id);
      if (layout.look === "list") {
        const node = layout.nodes.get(id) as ListNode;
        this.rows.set(id, new RowView(doc, nodeLayer, defs, `${env.idPrefix}-clip${String(i)}`, id, node, layout, hasChildren, kind, env, hatch));
      } else {
        const box = layout.boxes.get(id) as TreeBox;
        this.bodies.set(id, new BodyView(doc, lineLayer, nodeLayer, box, hasChildren, this.model.sublabels(id).length > 0, kind, env, hatch));
      }
    });
  }

  fits(): boolean {
    return true;
  }

  private state(step: number): TreeState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private motion(at: ViewAt<TreeFrame>): Motion {
    const frame = at.frame;
    const step = Math.min(this.engine.stepCount - 1, Math.max(-1, at.step));
    const cur = this.state(step).lasting;
    if (frame && frame.step === step && step >= 0) return { prev: this.state(step - 1).lasting, cur, p: frame.ease };
    return { prev: cur, cur, p: 1 };
  }

  private rowRect(id: string, at: ViewAt<TreeFrame>): Rect {
    const layout = this.layout as ListLayout;
    const frame = at.frame;
    const placed = frame && frame.step === at.step ? frame.places?.get(id) : undefined;
    const y = placed ? placed.y : rowOf(this.state(at.step).lasting, id) * ROW.height;
    return { x: 0, y, width: layout.rowWidth, height: ROW.height };
  }

  private region(id: string, at: ViewAt<TreeFrame>): Rect | undefined {
    const layout = this.layout;
    if (layout.look === "tree") {
      const box = layout.boxes.get(id);
      return box ? inflate(box.slot ? union([box.body, box.slot]) : box.body, CAMERA_ROOM) : undefined;
    }
    if (!this.model.get(id)) return undefined;
    const { prev, cur, p } = this.motion(at);
    const y = regionRow(prev, cur, id, p) * ROW.height;
    return inflate({ x: 0, y, width: layout.width, height: ROW.height }, CAMERA_ROOM);
  }

  bounds(region: CameraRegion, at: ViewAt<TreeFrame>): Framing {
    const layout = this.layout;
    if (region.kind === "ids") {
      const rects: Rect[] = [];
      for (const id of region.ids) {
        const rect = this.region(id, at);
        if (rect) rects.push(rect);
      }
      if (rects.length > 0) return { rect: union(rects), scale: 1 };
    }
    if (layout.look === "tree") return { rect: layout.bounds, scale: 1 };
    const { prev, cur, p } = this.motion(at);
    return { rect: inflate({ x: 0, y: 0, width: layout.width, height: regionRows(prev, cur, p) * ROW.height }, CAMERA_ROOM), scale: 1 };
  }

  anchor(id: string, at: ViewAt<TreeFrame>): Rect | undefined {
    const layout = this.layout;
    if (layout.look === "tree") return layout.boxes.get(id)?.body;
    return this.model.get(id) ? this.rowRect(id, at) : undefined;
  }

  obstacles(step: number, at?: ViewAt<TreeFrame>): Obstacles {
    const state = this.state(step);
    const view: ViewAt<TreeFrame> = at ?? { step, frame: null };
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const id of this.model.ids) {
      if (!state.drawn.has(id)) continue;
      const row = this.rows.get(id);
      if (row) {
        rects.push(this.rowRect(id, view));
        continue;
      }
      const body = this.bodies.get(id);
      if (!body) continue;
      rects.push(inflate(body.rect, OBSTACLE.body));
      const badge = body.badgeRect(state.objects.get(id)?.badge ?? null);
      if (badge) rects.push(inflate(badge, 2));
      rects.push(...body.cornerRects());
      const connector = body.box.connector;
      if (connector) lines.push([...connector]);
    }
    return { rects, lines };
  }

  draw(frame: TreeFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    const reduced = frame.motion === "reduced";
    for (const [id, view] of this.rows) {
      const f = frame.objects.get(id);
      const place = frame.places?.get(id);
      if (f && place) view.draw(f, place, frame.via.get(id) ?? 0, frame.twists.get(id) ?? 0, frame.busyPhase, reduced);
    }
    for (const [id, view] of this.bodies) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.via.get(id) ?? 0, frame.twists.get(id) ?? 0, frame.busyPhase);
    }
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.rows.values()) out.push(...view.covers());
    for (const view of this.bodies.values()) out.push(...view.covers());
    return out;
  }

  shapes(at: ViewAt<TreeFrame>): Shape[] {
    const state = this.state(at.step);
    const out: Shape[] = [];
    for (const id of this.model.ids) {
      if (!state.drawn.has(id)) continue;
      const body = this.bodies.get(id);
      if (body) out.push({ id, form: "body", rect: body.rect, radius: BODY.radius });
      else out.push({ id, form: "inset", rect: this.rowRect(id, at) });
    }
    return out;
  }

  calloutSide(id: string): CalloutSide | null {
    return this.model.get(id) ? "right" : null;
  }

  calloutPin(id: string, at: ViewAt<TreeFrame>): CalloutPin | null {
    const layout = this.layout;
    if (layout.look === "tree") {
      const box = layout.boxes.get(id);
      return box?.slot ? { x: box.slot.x, y: box.body.y, width: box.slot.width, stack: id, rows: 0 } : null;
    }
    if (!this.model.get(id) || layout.marginWidth <= 0) return null;
    return { x: layout.marginX, y: this.rowRect(id, at).y, width: layout.marginWidth, stack: "margin", rows: ROW.height, within: { top: 0, bottom: this.state(at.step).lasting.rowCount * ROW.height } };
  }

  calloutClip(id: string, at: ViewAt<TreeFrame>): number | null {
    const frame = at.frame;
    const place = frame && frame.step === at.step ? frame.places?.get(id) : undefined;
    return place?.clip ?? null;
  }

  destroy(): void {
    this.element.remove();
  }
}
