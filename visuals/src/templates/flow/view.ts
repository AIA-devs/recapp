import type { CameraRegion } from "../../core/frame.js";
import { clamp01, mix } from "../../core/frame.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CameraState, Framing, Obstacles, Rect, SceneView, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, Polyline, SpatialGrid, union, type Point } from "../../layout/geometry.js";
import { TEXT } from "../../render/fonts.js";
import { badgeWidthFor, BadgeSlot, dimOpacity, GlyphSlot, pair, rectPath, RingSet, weight, type RingShape } from "../../render/facts.js";
import { kindGlyph, markGlyph, openSign, statusGlyph } from "../../render/glyphs.js";
import { LineView, shiftRoute } from "../../render/line.js";
import { wrap } from "../../render/measure.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { FlowEngine } from "./engine.js";
import type { FlowFrame, ObjectFrame, PacketFrame } from "./frame.js";
import { CLOUD, computeFlowLayout, FRAME, layoutAspect, PACKET, packetWidth, PATH_JOIN, PERSON, STUB_NAME, type FlowLayout, type OpenFrame, type Stub } from "./layout.js";
import type { FlowModel } from "./model.js";
import { NODE, textBlockHeight, type NodeBox } from "./sizing.js";
import { innermostOpen, isStub, type FlowState } from "./state.js";

export const GROUP_TITLE = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18 } as const;
const BOX_RADIUS = 9;
const GROUP_RADIUS = 12;
const GLYPH_R = 9;
const TRACK = { sample: 3, fadeClear: 12, fadeEnd: 8, margin: 1.5, still: 6 } as const;
const OBSTACLE = { node: 6, label: 3, glyph: GLYPH_R } as const;

interface ShapePaths {
  body: string;
  detail: string | null;
  status: Point;
  mark: Point;
  badge: Point;
  badgeAlign: "start" | "end";
  open: Point;
  ring: Rect;
}

function shapePaths(box: NodeBox, w: number, h: number): ShapePaths {
  const whole = { x: 0, y: 0, width: w, height: h };
  switch (box.shape) {
    case "cylinder": {
      const ry = NODE.capRy;
      return {
        body: `M0 ${round(ry)}A${round(w / 2)} ${round(ry)} 0 0 1 ${round(w)} ${round(ry)}V${round(h - ry)}A${round(w / 2)} ${round(ry)} 0 0 1 0 ${round(h - ry)}Z`,
        detail: `M0 ${round(ry)}A${round(w / 2)} ${round(ry)} 0 0 0 ${round(w)} ${round(ry)}`,
        status: { x: 2, y: ry + 1 },
        mark: { x: 2, y: h - ry - 1 },
        badge: { x: w, y: ry },
        badgeAlign: "end",
        open: { x: w - 2, y: h - ry - 1 },
        ring: whole,
      };
    }
    case "pipe": {
      const rx = NODE.pipeRx;
      return {
        body: `M${round(rx)} 0H${round(w - rx)}A${round(rx)} ${round(h / 2)} 0 0 1 ${round(w - rx)} ${round(h)}H${round(rx)}A${round(rx)} ${round(h / 2)} 0 0 1 ${round(rx)} 0Z`,
        detail: `M${round(w - rx)} 0A${round(rx)} ${round(h / 2)} 0 0 0 ${round(w - rx)} ${round(h)}`,
        status: { x: rx * 0.7, y: 3 },
        mark: { x: rx * 0.7, y: h - 3 },
        badge: { x: w - rx * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: w - rx * 0.4, y: h - 3 },
        ring: whole,
      };
    }
    case "person": {
      const P = PERSON;
      const cx = w / 2;
      const head = `M${round(cx + P.headR)} ${P.headCy}A${P.headR} ${P.headR} 0 1 1 ${round(cx - P.headR)} ${P.headCy}A${P.headR} ${P.headR} 0 1 1 ${round(cx + P.headR)} ${P.headCy}Z`;
      const l = round(cx - P.shoulderHalf);
      const r = round(cx + P.shoulderHalf);
      const shoulders = `M${l} ${P.shoulderBottom}V${P.curveY}C${l} ${P.curveCtrlY} ${round(cx - P.curveCtrlX)} ${P.shoulderTop} ${round(cx)} ${P.shoulderTop}C${round(cx + P.curveCtrlX)} ${P.shoulderTop} ${r} ${P.curveCtrlY} ${r} ${P.curveY}V${P.shoulderBottom}Z`;
      return {
        body: `${head}${shoulders}`,
        detail: null,
        status: { x: cx + P.statusDx, y: P.statusY },
        mark: { x: cx + P.statusDx, y: P.markY },
        badge: { x: cx + P.badgeDx, y: P.statusY },
        badgeAlign: "start",
        open: { x: cx + P.openDx, y: P.markY },
        ring: { x: cx - P.shoulderHalf, y: P.figureTop, width: 2 * P.shoulderHalf, height: P.shoulderBottom - P.figureTop },
      };
    }
    case "cloud": {
      const C = CLOUD;
      const lobe = (h - C.base) * C.lobe;
      const span = w - 2 * C.side;
      const bumps = Math.max(2, Math.round(span / C.bumpWidth));
      const bw = span / bumps;
      let d = `M${round(C.side)} ${round(h)}H${round(w - C.side)}A${round(lobe)} ${round(lobe)} 0 0 0 ${round(w - C.side)} ${round(C.base)}`;
      for (let i = 0; i < bumps; i++) {
        const x = w - C.side - (i + 1) * bw;
        d += `A${round(bw * C.bumpRadius)} ${round(bw * C.bumpRadius)} 0 0 0 ${round(x)} ${round(C.base)}`;
      }
      d += `A${round(lobe)} ${round(lobe)} 0 0 0 ${round(C.side)} ${round(h)}Z`;
      return {
        body: d,
        detail: null,
        status: { x: C.side + 8, y: C.base - 3 },
        mark: { x: C.side + 8, y: h },
        badge: { x: w - C.side + 4, y: C.base - 2 },
        badgeAlign: "end",
        open: { x: w - C.side + 2, y: h },
        ring: whole,
      };
    }
    case "page": {
      const f = NODE.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${round(w - f)}L${round(w)} ${round(f)}V${round(h - 4)}A4 4 0 0 1 ${round(w - 4)} ${round(h)}H4A4 4 0 0 1 0 ${round(h - 4)}Z`,
        detail: `M${round(w - f)} 0V${round(f)}H${round(w)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: h },
        badge: { x: w - f, y: 0 },
        badgeAlign: "end",
        open: { x: w, y: h },
        ring: whole,
      };
    }
    default:
      return { body: rectPath(0, 0, w, h, BOX_RADIUS), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: h }, badge: { x: w, y: 0 }, badgeAlign: "end", open: { x: w, y: h }, ring: whole };
  }
}

function silhouetteRing(paths: ShapePaths, grow: number): RingShape {
  const r = paths.ring;
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  const sx = (r.width + 2 * grow) / Math.max(1, r.width);
  const sy = (r.height + 2 * grow) / Math.max(1, r.height);
  return { d: paths.body, transform: `translate(${round(cx)} ${round(cy)}) scale(${round(sx)} ${round(sy)}) translate(${round(-cx)} ${round(-cy)})` };
}

class NodeView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly fill: SVGPathElement;
  private readonly openFill: SVGPathElement | null = null;
  private readonly hatch: SVGPathElement;
  private readonly outlines: { closed: SVGPathElement; open: SVGPathElement | null; mark: Mark | null | undefined }[] = [];
  private readonly detail: SVGPathElement | null = null;
  private readonly kind: SVGGElement | null = null;
  private readonly labelGroup: SVGGElement;
  private readonly labels: TextBlock[];
  private readonly prefix: TextBlock | null = null;
  private readonly subGroup: SVGGElement;
  private readonly subs: TextBlock[];
  private readonly rule: SVGLineElement | null = null;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly open: SVGGElement | null = null;
  readonly paths: ShapePaths;
  private readonly local: Rect | null;
  private readonly dx: number;
  private readonly dy: number;
  private readonly lineCache = new Map<string, number>();

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly rect: Rect,
    readonly box: NodeBox,
    private readonly env: ViewEnv,
    readonly frame: OpenFrame | null,
    hatchFill: string,
  ) {
    this.paths = shapePaths(box, rect.width, rect.height);
    this.dx = (rect.width - box.width) / 2;
    this.dy = box.shape === "person" ? 0 : (rect.height - box.height) / 2;
    this.local = frame ? { x: frame.rect.x - rect.x, y: frame.rect.y - rect.y, width: frame.rect.width, height: frame.rect.height } : null;
    this.root = make(doc, "g", { class: `rv-node rv-kind-${box.kind}`, "data-id": id, transform: translate(rect.x, rect.y) }, parent);
    const ringLayer = make(doc, "g", {}, this.root);
    this.rings = new RingSet(doc, ringLayer);
    this.fill = make(doc, "path", { class: "rv-body", d: this.paths.body }, this.root);
    if (frame) this.openFill = make(doc, "path", { class: "rv-open-body" }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: hatchFill }, this.root);
    if (this.paths.detail) this.detail = make(doc, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let i = 0; i < 2; i++) {
      this.outlines.push({
        closed: make(doc, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: frame ? make(doc, "path", { class: "rv-outline" }, this.root) : null,
        mark: undefined,
      });
    }
    if (frame) this.rule = make(doc, "line", { class: "rv-frame-rule" }, this.root);
    if (box.glyph) {
      this.kind = kindGlyph(doc, box.kind);
      this.root.appendChild(this.kind);
    }
    this.labelGroup = make(doc, "g", {}, this.root);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.labelGroup, "rv-label", TEXT.label, env.measure));
    if (frame) this.prefix = new TextBlock(doc, this.root, "rv-frame-prefix", TEXT.frameTitle, env.measure);
    this.subGroup = make(doc, "g", {}, this.root);
    const subClass = box.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new TextBlock(doc, this.subGroup, subClass, box.subStyle, env.measure));
    if (frame) {
      this.open = openSign(doc);
      this.root.appendChild(this.open);
      setAttr(this.open, "transform", translate(this.paths.open.x, this.paths.open.y));
    }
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

  private textTop(label: string | null, sub: string | null): number {
    const height = textBlockHeight(this.lines(label, false), this.lines(sub, true), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - height) / 2;
  }

  morphRect(m: number): Rect {
    const l = this.local;
    if (!l || m <= 0) return { x: 0, y: 0, width: this.rect.width, height: this.rect.height };
    return { x: mix(0, l.x, m), y: mix(0, l.y, m), width: mix(this.rect.width, l.width, m), height: mix(this.rect.height, l.height, m) };
  }

  draw(f: ObjectFrame, openValue: number, busyPhase: number, prefix: string): void {
    const opacity = f.visible * dimOpacity(f);
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const m = this.local ? clamp01(openValue) : 0;
    const box = this.box;
    const off = weight(f.status, "off");
    const error = weight(f.status, "error");
    const removed = weight(f.mark, "removed");
    const morph = this.morphRect(m);
    const openPath = rectPath(morph.x, morph.y, morph.width, morph.height, mix(BOX_RADIUS, FRAME.radius, m));
    if (this.openFill) {
      setAttr(this.openFill, "d", openPath);
      for (const outline of this.outlines) if (outline.open) setAttr(outline.open, "d", openPath);
    }
    setOpacity(this.fill, (1 - off) * (1 - m));
    if (this.openFill) setOpacity(this.openFill, m);
    setAttr(this.hatch, "d", m > 0.5 ? openPath : this.paths.body);
    setOpacity(this.hatch, error);
    if (this.detail) setOpacity(this.detail, 1 - m);
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        const cls = `rv-outline${mark ? ` rv-m-${mark}` : ""}`;
        setAttr(outline.closed, "class", cls);
        if (outline.open) setAttr(outline.open, "class", cls);
      }
      setOpacity(outline.closed, share * (outline.open ? 1 - m : 1));
      if (outline.open) setOpacity(outline.open, share * m);
    });

    const anchor = box.centred ? "middle" : "start";
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: 0, y: 0, anchor, width: box.textWidth, line: TEXT.label.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(off > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(off * 100)}%, var(--rv-text))` : null);
    });
    const closedTop = this.textTop(f.label.to, f.sublabel.to);
    const closedX = box.textX + this.dx;
    let lx = closedX;
    let ly = closedTop;
    let ls = 1;
    const titleScale = TEXT.frameTitle.size / TEXT.label.size;
    const titleWidth = Math.max(0, ...(this.labels[1]?.lineWidths() ?? [0])) * titleScale;
    const l = this.local;
    const titleY = l ? l.y + FRAME.title / 2 : 0;
    const textX0 = l ? l.x + FRAME.padX + FRAME.statusGap + FRAME.textGap : 0;
    const prefixText = prefix ? `${prefix}${PATH_JOIN}` : "";
    const prefixWidth = prefixText ? this.env.measure.width(prefixText, TEXT.frameTitle) : 0;
    if (l && this.frame) {
      const lines = Math.max(1, this.lines(f.label.to, false));
      const openX = textX0 + prefixWidth + (box.centred ? titleWidth / 2 : 0);
      const openY = l.y + (this.frame.title - lines * TEXT.label.line * titleScale) / 2;
      lx = mix(closedX, openX, m);
      ly = mix(closedTop, openY, m);
      ls = mix(1, titleScale, m);
    }
    setAttr(this.labelGroup, "transform", translate(lx, ly, ls));
    if (this.kind) {
      setAttr(this.kind, "transform", translate(closedX - NODE.glyph - NODE.glyphGap, closedTop + TEXT.label.line / 2 - NODE.glyph / 2));
      setOpacity(this.kind, 1 - m);
    }
    const subTop = closedTop + (f.label.to === null ? 0 : this.lines(f.label.to, false) * TEXT.label.line + NODE.subGap);
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: closedX, y: subTop, anchor, width: box.textWidth, line: box.subStyle.line });
      block.opacity(share * (1 - m));
    });
    const late = clamp01(2 * m - 1);
    if (this.prefix && l) {
      this.prefix.set(prefixText || null, { x: morph.x + (textX0 - l.x), y: morph.y + (FRAME.title - TEXT.frameTitle.line) / 2, anchor: "start", width: 1e5, line: TEXT.frameTitle.line });
      this.prefix.opacity(late);
    }
    if (this.rule && this.frame) {
      const y = morph.y + this.frame.title;
      setAttr(this.rule, "x1", morph.x);
      setAttr(this.rule, "x2", morph.x + morph.width);
      setAttr(this.rule, "y1", y);
      setAttr(this.rule, "y2", y);
      setOpacity(this.rule, late);
    }
    const p = this.paths;
    if (this.open) setOpacity(this.open, 1 - m);
    const statusOpen = l ? { x: l.x + FRAME.padX + GLYPH_R - 1, y: titleY } : p.status;
    this.status.draw(f.status, { x: mix(p.status.x, statusOpen.x, m), y: mix(p.status.y, statusOpen.y, m), scale: 1 }, busyPhase);
    const markOpen = l ? { x: textX0 + prefixWidth + titleWidth + FRAME.markGap, y: titleY } : p.mark;
    this.mark.draw(f.mark, { x: mix(p.mark.x, markOpen.x, m), y: mix(p.mark.y, markOpen.y, m), scale: 1 }, 0);
    const badgeOpen = l ? { x: l.x + l.width - FRAME.badgeInset, y: titleY } : p.badge;
    this.badge.draw(f.badge, { x: mix(p.badge.x, badgeOpen.x, m), y: mix(p.badge.y, badgeOpen.y, m), scale: 1, align: m > 0.5 ? "end" : p.badgeAlign });
    this.rings.draw(f.pulses, (grow) => (m > 0 ? { d: rectPath(morph.x - grow, morph.y - grow, morph.width + 2 * grow, morph.height + 2 * grow, FRAME.radius + grow) } : silhouetteRing(p, grow)));
  }

  badgeRect(badge: string | null): Rect | null {
    if (badge === null) return null;
    const width = badgeWidthFor(badge, this.env.measure);
    const p = this.paths.badge;
    const x = p.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - width : -8);
    return { x, y: this.rect.y + p.y - 9, width, height: 18 };
  }

  cornerRects(): Rect[] {
    const out: Rect[] = [];
    for (const p of [this.paths.status, this.paths.mark, this.paths.open]) out.push({ x: this.rect.x + p.x - OBSTACLE.glyph, y: this.rect.y + p.y - OBSTACLE.glyph, width: 2 * OBSTACLE.glyph, height: 2 * OBSTACLE.glyph });
    return out;
  }
}

class GroupView {
  readonly root: SVGGElement;
  private readonly outlines: { el: SVGRectElement; mark: Mark | null | undefined }[] = [];
  private readonly labels: TextBlock[];
  private readonly badge: BadgeSlot;
  private readonly mark: GlyphSlot<Mark>;
  private readonly rings: RingSet;
  private titleWidth = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly rect: Rect,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-group", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    const base = { x: rect.x, y: rect.y, width: rect.width, height: rect.height, rx: GROUP_RADIUS };
    make(doc, "rect", { ...base, class: "rv-group-frame rv-group-fill" }, this.root);
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "rect", { ...base, class: "rv-group-frame rv-group-outline" }, this.root), mark: undefined });
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-group-label", TEXT.groupLabel, env.measure));
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  titleRect(): Rect {
    return { x: this.rect.x, y: this.rect.y, width: Math.min(this.rect.width, GROUP_TITLE.padX * 2 + this.titleWidth + 2 * GROUP_TITLE.markGap), height: GROUP_TITLE.height };
  }

  outline(): Point[] {
    const r = this.rect;
    return [
      { x: r.x, y: r.y },
      { x: r.x + r.width, y: r.y },
      { x: r.x + r.width, y: r.y + r.height },
      { x: r.x, y: r.y + r.height },
      { x: r.x, y: r.y },
    ];
  }

  draw(f: ObjectFrame): void {
    const opacity = f.visible * dimOpacity(f);
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", `rv-group-frame rv-group-outline${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(outline.el, share);
    });
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: this.rect.x + GROUP_TITLE.padX, y: this.rect.y + GROUP_TITLE.top, anchor: "start", width: Math.max(60, this.rect.width - 2 * GROUP_TITLE.padX), line: TEXT.groupLabel.line });
      block.opacity(share);
      block.strike(removed);
      if (i === 1) this.titleWidth = Math.max(0, ...block.lineWidths());
    });
    const titleY = this.rect.y + GROUP_TITLE.top + TEXT.groupLabel.line / 2;
    this.mark.draw(f.mark, { x: this.rect.x + GROUP_TITLE.padX + this.titleWidth + GROUP_TITLE.markGap, y: titleY, scale: 0.9 }, 0);
    this.badge.draw(f.badge, { x: this.rect.x + this.rect.width - GROUP_TITLE.badgeInset, y: titleY, scale: 1, align: "end" });
    const r = this.rect;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, GROUP_RADIUS + grow) }));
  }
}

class StubView {
  readonly line: LineView;
  private readonly name: TextBlock;

  constructor(
    doc: Document,
    parent: Element,
    readonly stub: Stub,
    style: string,
    labelBox: { markRoom: number; textWidth: number } | undefined,
    env: ViewEnv,
  ) {
    this.line = new LineView(doc, parent, stub.edge, stub.route, style, labelBox, env, "rv-edge rv-stub");
    this.name = new TextBlock(doc, this.line.extra, "rv-stub-name", STUB_NAME, env.measure);
  }

  draw(f: ObjectFrame, amount: number, name: string | null): void {
    this.line.draw(f, 0, amount);
    if (amount * f.visible <= 0) return;
    this.name.set(name, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: STUB_NAME.line });
  }
}

class PacketView {
  readonly root: SVGGElement;
  private readonly shape: SVGPathElement;
  private readonly text: SVGTextElement;
  private readonly cross: SVGPathElement;
  private tone = "";
  private label: string | null | undefined = undefined;
  width = 0;

  constructor(
    doc: Document,
    parent: Element,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-packet" }, parent);
    this.shape = make(doc, "path", { class: "rv-packet-shape" }, this.root);
    this.cross = make(doc, "path", { class: "rv-packet-cross" }, this.root);
    this.text = make(doc, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
  }

  setup(tone: string, label: string | null): void {
    if (this.tone === tone && this.label === label) return;
    this.tone = tone;
    this.label = label;
    setAttr(this.root, "class", `rv-packet rv-packet-${tone}`);
    const crossRoom = tone === "error" ? PACKET.errorRoom : 0;
    const h = PACKET.height;
    const w = packetWidth(label, tone, this.env.measure);
    this.width = w;
    const hx = w / 2;
    const dot = PACKET.dotWidth / 2;
    let d: string;
    if (tone === "event") {
      const tip = label === null ? hx : 7;
      d = label === null ? `M0 ${-hx}L${hx} 0 0 ${hx}${-hx} 0Z` : `M${-hx} 0L${-hx + tip} ${-h / 2}H${hx - tip}L${hx} 0L${hx - tip} ${h / 2}H${-hx + tip}Z`;
    } else {
      const r = label === null ? Math.min(hx, dot) : h / 2;
      d = rectPath(-hx, -(label === null ? dot : h / 2), w, label === null ? 2 * dot : h, r);
    }
    setAttr(this.shape, "d", d);
    setAttr(this.text, "x", crossRoom / 2);
    this.text.textContent = label ?? "";
    if (tone === "error") {
      const cx = -hx + 9;
      setAttr(this.cross, "d", `M${round(cx - 2.6)} -2.6L${round(cx + 2.6)} 2.6M${round(cx + 2.6)} -2.6L${round(cx - 2.6)} 2.6`);
      setOpacity(this.cross, 1);
    } else setOpacity(this.cross, 0);
  }
}

class LevelView {
  readonly root: SVGGElement;
  readonly groups: SVGGElement;
  readonly edges: SVGGElement;
  readonly nodes: SVGGElement;
  readonly frames: SVGGElement;
  readonly stubs: SVGGElement;
  readonly packets: SVGGElement;
  readonly packetViews = new Map<string, PacketView>();

  constructor(
    doc: Document,
    parent: Element,
    readonly owner: string | null,
  ) {
    this.root = make(doc, "g", { class: "rv-level" }, parent);
    this.groups = make(doc, "g", {}, this.root);
    this.edges = make(doc, "g", {}, this.root);
    this.nodes = make(doc, "g", {}, this.root);
    this.frames = make(doc, "g", {}, this.root);
    this.stubs = make(doc, "g", {}, this.root);
    this.packets = make(doc, "g", {}, this.root);
  }
}

interface TrackHop {
  line: Polyline;
  lo: number;
  hi: number;
  start: number;
  clear: Float32Array;
}

interface Track {
  hops: TrackHop[];
  total: number;
  width: number;
}

export class FlowView implements SceneView<FlowFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: FlowLayout;
  private readonly model: FlowModel;
  private readonly aspect: number;
  private readonly levels = new Map<string | null, LevelView>();
  private readonly nodes = new Map<string, NodeView>();
  private readonly edges = new Map<string, LineView>();
  private readonly stubs = new Map<string, Map<string, StubView>>();
  private readonly groups = new Map<string, GroupView>();
  private readonly pattern: SVGPatternElement;
  private readonly tracks = new Map<string, Track | null>();
  private readonly fields = new Map<string, SpatialGrid>();
  private readonly obstacleCache = new Map<number, Obstacles>();
  private zoom = NaN;

  constructor(
    readonly engine: FlowEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.aspect = layoutAspect(env.aspect);
    this.layout = computeFlowLayout(engine.model, env.measure, this.aspect);
    this.element = make(doc, "g", { class: "rv-scene rv-flow" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    this.buildLevel(null, `url(#${hatchId})`);
  }

  private buildLevel(owner: string | null, hatch: string): void {
    const info = this.model.level(owner);
    if (!info) return;
    const doc = this.env.document;
    const level = new LevelView(doc, this.content, owner);
    this.levels.set(owner, level);
    const placed = this.layout.levels.get(owner === null ? "" : owner);
    for (const id of info.groups) {
      const rect = this.layout.rects.get(id);
      if (rect) this.groups.set(id, new GroupView(doc, level.groups, id, rect, this.env));
    }
    for (const id of info.edges) {
      const route = placed?.layout.edges.get(id);
      const object = this.model.get(id);
      if (!route || !object || !placed) continue;
      const style = object.style ?? "sync";
      const labelBox = this.layout.edgeLabels.get(id);
      this.edges.set(id, new LineView(doc, level.edges, id, shiftRoute(route, placed.x, placed.y), style, labelBox, this.env));
      const stubs = this.layout.stubs.get(id);
      if (stubs) {
        const views = new Map<string, StubView>();
        for (const [stubOwner, stub] of stubs) views.set(stubOwner, new StubView(doc, level.stubs, stub, style, labelBox, this.env));
        this.stubs.set(id, views);
      }
    }
    const inner: string[] = [];
    for (const id of info.nodes) {
      const rect = this.layout.rects.get(id);
      const box = this.layout.nodes.get(id);
      if (!rect || !box) continue;
      const frame = this.layout.frames.get(id) ?? null;
      this.nodes.set(id, new NodeView(doc, frame ? level.frames : level.nodes, id, rect, box, this.env, frame, hatch));
      if (frame) inner.push(id);
    }
    for (const id of inner) this.buildLevel(id, hatch);
  }

  fits(aspect: number): boolean {
    return layoutAspect(aspect) === this.aspect;
  }

  private state(step: number): FlowState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private frameBounds(id: string, state: FlowState): Rect {
    const frame = this.layout.frames.get(id);
    if (!frame) return this.layout.rects.get(id) ?? this.layout.top;
    const parts: Rect[] = [frame.rect];
    for (const [edge, byOwner] of this.layout.stubs) {
      const stub = byOwner.get(id);
      if (stub && state.drawn.has(edge)) parts.push(stub.bounds);
    }
    return union(parts);
  }

  private rectOf(id: string, state: FlowState): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    const inner = innermostOpen(state.lasting);
    if (object.type === "node") {
      if (id === inner) return this.frameBounds(id, state);
      const rect = this.layout.rects.get(id);
      return rect ? inflate(rect, 10) : undefined;
    }
    if (object.type === "group") return this.layout.rects.get(id);
    if (inner !== null && isStub(this.model, id, state.lasting)) return this.stubs.get(id)?.get(inner)?.stub.bounds;
    const edge = this.edges.get(id);
    if (!edge) return undefined;
    const label = edge.labelRect(state.objects.get(id)?.status);
    return inflate(union([...edge.geometry.samples.map((p) => ({ x: p.x, y: p.y, width: 0, height: 0 })), ...(label ? [label] : [])]), 6);
  }

  bounds(region: CameraRegion, at: ViewAt<FlowFrame>): Framing {
    const state = this.state(at.step);
    if (region.kind === "all") {
      const inner = innermostOpen(state.lasting);
      return { rect: inner !== null ? this.frameBounds(inner, state) : this.layout.top, scale: 1 };
    }
    if (region.kind === "open") return { rect: this.frameBounds(region.id, state), scale: 1 };
    const rects: Rect[] = [];
    for (const id of region.ids) {
      const rect = this.rectOf(id, state);
      if (rect) rects.push(rect);
    }
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: union(rects), scale: 1 };
  }

  anchor(id: string, at: ViewAt<FlowFrame>): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    const state = this.state(at.step);
    const inner = innermostOpen(state.lasting);
    if (object.type === "edge") {
      if (inner !== null && isStub(this.model, id, state.lasting)) {
        const stub = this.stubs.get(id)?.get(inner);
        if (!stub) return undefined;
        const label = stub.line.labelRect(state.objects.get(id)?.status);
        const mid = stub.stub.route.mid;
        return label ?? { x: mid.x - 5, y: mid.y - 5, width: 10, height: 10 };
      }
      const edge = this.edges.get(id);
      if (!edge) return undefined;
      const mid = edge.geometry.mid;
      return edge.labelRect(state.objects.get(id)?.status) ?? { x: mid.x - 5, y: mid.y - 5, width: 10, height: 10 };
    }
    if (object.type === "group") return this.groups.get(id)?.titleRect() ?? this.layout.rects.get(id);
    if (id === inner) {
      const frame = this.layout.frames.get(id);
      if (frame) return { x: frame.rect.x, y: frame.rect.y, width: frame.rect.width, height: frame.title };
    }
    return this.layout.rects.get(id);
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const inner = innermostOpen(state.lasting);
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const [id, view] of this.nodes) {
      if (!state.drawn.has(id)) continue;
      const own = state.objects.get(id);
      if (id === inner && view.frame) {
        rects.push({ x: view.frame.rect.x, y: view.frame.rect.y, width: view.frame.rect.width, height: view.frame.title });
        continue;
      }
      rects.push(inflate(view.rect, OBSTACLE.node));
      const badge = view.badgeRect(own?.badge ?? null);
      if (badge) rects.push(inflate(badge, 2));
      rects.push(...view.cornerRects());
    }
    for (const [id, view] of this.groups) {
      if (!state.drawn.has(id)) continue;
      rects.push(view.titleRect());
    }
    for (const [id, view] of this.edges) {
      if (!state.drawn.has(id)) continue;
      const status = state.objects.get(id)?.status;
      if (inner !== null && isStub(this.model, id, state.lasting)) {
        const stub = this.stubs.get(id)?.get(inner);
        if (!stub) continue;
        const label = stub.line.labelRect(status);
        if (label) rects.push(inflate(label, OBSTACLE.label));
        rects.push(inflate(stub.stub.nameRect, OBSTACLE.label));
        lines.push(stub.line.geometry.samples);
        continue;
      }
      const label = view.labelRect(status);
      if (label) rects.push(inflate(label, OBSTACLE.label));
      lines.push(view.geometry.samples.filter((_, i, all) => i % 4 === 0 || i === all.length - 1));
    }
    for (const packet of state.moment.packets) {
      const width = packetWidth(packet.label, packet.tone, this.env.measure);
      const track = this.trackFor(step, `packet:${String(packet.index)}`, packet.hops, this.model.get(packet.path[0] ?? "")?.level ?? null, width);
      if (!track) continue;
      for (const hop of track.hops) {
        const stride = Math.max(8, width / 2);
        for (let s = hop.lo; s <= hop.hi + 0.01; s += stride) {
          const p = hop.line.at(hop.line.length > 0 ? s / hop.line.length : 0).point;
          rects.push({ x: p.x - width / 2, y: p.y - PACKET.height / 2, width, height: PACKET.height });
        }
      }
    }
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  private field(step: number, level: string | null): SpatialGrid {
    const key = `${String(step)}|${level ?? ""}`;
    const known = this.fields.get(key);
    if (known) return known;
    const state = this.state(step);
    const inner = innermostOpen(state.lasting);
    const grid = new SpatialGrid();
    for (const [id, view] of this.nodes) {
      if (this.model.get(id)?.level !== level || !state.drawn.has(id) || id === inner) continue;
      grid.addRect(id, inflate(view.rect, 2));
    }
    for (const [id, view] of this.edges) {
      if (this.model.get(id)?.level !== level || !state.drawn.has(id) || isStub(this.model, id, state.lasting)) continue;
      grid.addLine(id, view.geometry.samples);
      const label = view.labelRect(state.objects.get(id)?.status);
      if (label) grid.addRect(id, label);
    }
    for (const [id, view] of this.groups) {
      if (this.model.get(id)?.level !== level || !state.drawn.has(id)) continue;
      grid.addLine(id, view.outline());
      grid.addRect(id, view.titleRect());
    }
    const frame = level !== null ? this.layout.frames.get(level) : undefined;
    if (frame) {
      const r = frame.rect;
      grid.addLine(level ?? "", [
        { x: r.x, y: r.y },
        { x: r.x + r.width, y: r.y },
        { x: r.x + r.width, y: r.y + r.height },
        { x: r.x, y: r.y + r.height },
        { x: r.x, y: r.y },
      ]);
      grid.addRect(level ?? "", { x: r.x, y: r.y, width: r.width, height: frame.title });
    }
    this.fields.set(key, grid);
    return grid;
  }

  private trackFor(step: number, key: string, hops: readonly { from: string; to: string; edge: string | null; forward: boolean }[], level: string | null, width: number): Track | null {
    const cacheKey = `${String(step)}|${key}|${String(width)}`;
    if (this.tracks.has(cacheKey)) return this.tracks.get(cacheKey) ?? null;
    const field = this.field(step, level);
    const own = new Set<string>();
    for (const hop of hops) if (hop.edge !== null) own.add(hop.edge);
    const out: TrackHop[] = [];
    let total = 0;
    const h = PACKET.height;
    for (const hop of hops) {
      const view = hop.edge === null ? undefined : this.edges.get(hop.edge);
      if (!view) {
        this.tracks.set(cacheKey, null);
        return null;
      }
      const points = hop.forward ? view.geometry.samples : [...view.geometry.samples].reverse();
      const line = new Polyline(points);
      const len = line.length;
      const direction = (from: number, towards: number): Point => {
        const a = line.at(from / Math.max(1, len)).point;
        const b = line.at(towards / Math.max(1, len)).point;
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
      };
      const extent = (d: Point) => Math.abs(d.x) * (width / 2) + Math.abs(d.y) * (h / 2) + PACKET.clear;
      let lo = extent(direction(0, Math.min(len, 6)));
      let hi = len - extent(direction(len, Math.max(0, len - 6)));
      if (hi < lo) {
        lo = len / 2;
        hi = len / 2;
      }
      const skip = new Set([...own, hop.from, hop.to]);
      const count = Math.max(1, Math.ceil((hi - lo) / TRACK.sample) + 1);
      const blocked = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        const s = Math.min(hi, lo + i * TRACK.sample);
        const p = line.at(len > 0 ? s / len : 0).point;
        blocked[i] = field.hits({ x: p.x - width / 2 - TRACK.margin, y: p.y - h / 2 - TRACK.margin, width: width + 2 * TRACK.margin, height: h + 2 * TRACK.margin }, skip) ? 1 : 0;
      }
      const distance = new Float32Array(count).fill(Infinity);
      for (let i = 0; i < count; i++) distance[i] = blocked[i] ? 0 : i > 0 ? (distance[i - 1] ?? Infinity) + TRACK.sample : Infinity;
      for (let i = count - 2; i >= 0; i--) distance[i] = Math.min(distance[i] ?? Infinity, (distance[i + 1] ?? Infinity) + TRACK.sample);
      const clear = new Float32Array(count);
      for (let i = 0; i < count; i++) clear[i] = clamp01((distance[i] ?? Infinity) / TRACK.fadeClear);
      out.push({ line, lo, hi, start: total, clear });
      total += len;
    }
    const track: Track = { hops: out, total, width };
    this.tracks.set(cacheKey, track);
    return track;
  }

  private placePacket(track: Track, packet: PacketFrame): { point: Point; opacity: number } | null {
    if (packet.still) {
      for (let k = track.hops.length - 1; k >= 0; k--) {
        const hop = track.hops[k] as TrackHop;
        for (let i = hop.clear.length - 1; i >= 0; i--) {
          if ((hop.clear[i] ?? 0) < 1) continue;
          const s = Math.min(hop.hi, hop.lo + i * TRACK.sample);
          return { point: hop.line.at(hop.line.length > 0 ? s / hop.line.length : 0).point, opacity: packet.opacity };
        }
      }
      const last = track.hops[track.hops.length - 1];
      if (!last) return null;
      return { point: last.line.at(last.line.length > 0 ? last.hi / last.line.length : 1).point, opacity: packet.opacity };
    }
    const d = packet.fraction * track.total;
    let hop = track.hops[0];
    for (const candidate of track.hops) if (d >= candidate.start - 0.001) hop = candidate;
    if (!hop) return null;
    const s = d - hop.start;
    const shown = Math.min(hop.hi, Math.max(hop.lo, s));
    const over = s < hop.lo ? hop.lo - s : s > hop.hi ? s - hop.hi : 0;
    const endRoom = s < hop.lo ? hop.lo : hop.line.length - hop.hi;
    const endFade = 1 - clamp01(over / Math.max(TRACK.fadeEnd, endRoom));
    const index = (shown - hop.lo) / TRACK.sample;
    const i0 = Math.max(0, Math.min(hop.clear.length - 1, Math.floor(index)));
    const i1 = Math.min(hop.clear.length - 1, i0 + 1);
    const k = index - i0;
    const clear = (hop.clear[i0] ?? 1) * (1 - k) + (hop.clear[i1] ?? 1) * k;
    return { point: hop.line.at(hop.line.length > 0 ? shown / hop.line.length : 0).point, opacity: packet.opacity * endFade * clear };
  }

  private prefixOf(id: string, frame: FlowFrame): string {
    return this.model
      .ancestors(id)
      .map((a) => frame.objects.get(a)?.label.to ?? this.model.get(a)?.label ?? a)
      .join(PATH_JOIN);
  }

  draw(frame: FlowFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    for (const [id, view] of this.groups) {
      const f = frame.objects.get(id);
      if (f) view.draw(f);
    }
    for (const [id, view] of this.edges) {
      const f = frame.objects.get(id);
      if (!f) continue;
      const form = frame.forms.get(id);
      view.draw(f, frame.highlight.get(id) ?? 0, form ? form.line : 1);
      const stubs = this.stubs.get(id);
      if (!stubs) continue;
      for (const [owner, stub] of stubs) {
        const other = stub.stub.other;
        stub.draw(f, form?.stubs.get(owner) ?? 0, frame.objects.get(other)?.label.to ?? this.model.get(other)?.label ?? other);
      }
    }
    for (const [id, view] of this.nodes) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.open.get(id) ?? 0, frame.busyPhase, view.frame ? this.prefixOf(id, frame) : "");
    }
    for (const [owner, level] of this.levels) {
      if (owner === null) continue;
      setAttr(level.root, "visibility", (frame.open.get(owner) ?? 0) > 0 ? null : "hidden");
    }
    const used = new Set<PacketView>();
    for (const packet of frame.packets) {
      const level = this.levels.get(packet.level);
      if (!level) continue;
      let view = level.packetViews.get(packet.key);
      if (!view) {
        view = new PacketView(this.env.document, level.packets, this.env);
        level.packetViews.set(packet.key, view);
      }
      view.setup(packet.tone, packet.label);
      const track = this.trackFor(frame.step, packet.key, packet.hops, packet.level, view.width);
      const placed = track ? this.placePacket(track, packet) : null;
      if (!placed) continue;
      setAttr(view.root, "transform", translate(placed.point.x, placed.point.y));
      setOpacity(view.root, placed.opacity);
      used.add(view);
    }
    for (const level of this.levels.values()) for (const view of level.packetViews.values()) if (!used.has(view)) setOpacity(view.root, 0);
  }

  destroy(): void {
    this.element.remove();
  }
}
