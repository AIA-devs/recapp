import { HUD } from "../../render/hud-layout.js";
import type { CameraRegion } from "../../core/frame.js";
import { clamp01, mix } from "../../core/frame.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, Spot, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, Polyline, subtractRect, union, type Point } from "../../layout/geometry.js";
import { baselineOffset, TEXT } from "../../render/fonts.js";
import { badgeWidthFor, BadgeSlot, dimOpacity, GLYPH_HALF, glyphCover, GlyphSlot, pair, rectPath, RingSet, weight, type RingShape } from "../../render/facts.js";
import { kindGlyph, markGlyph, openSign, statusGlyph } from "../../render/glyphs.js";
import { LineView, shiftRoute } from "../../render/line.js";
import { wrap } from "../../render/measure.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { FlowEngine } from "./engine.js";
import type { FlowFrame, ObjectFrame, PacketFrame } from "./frame.js";
import { CLOUD, computeFlowLayout, FRAME, layoutAspect, PACKET, packetWidth, PATH_JOIN, PERSON, STUB_NAME, type FlowLayout, type OpenFrame, type Stub } from "./layout.js";
import type { FlowModel } from "./model.js";
import { buildPassage, passageAt, type PassageTrack } from "./passage.js";
import { flowBack, flowShapes } from "./select.js";
import { FLOW_BODY, nodeTextTop } from "./place.js";
import { NODE, textBlockHeight, type NodeBox } from "./sizing.js";
import { innermostOpen, isStub, type FlowState } from "./state.js";

export const GROUP_TITLE = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 } as const;
const BOX_RADIUS = FLOW_BODY.radius;
const GROUP_RADIUS = 12;
const GLYPH_R = 9;
const TRACK = { probe: 6 } as const;
const OBSTACLE = { node: 6, label: 3, glyph: GLYPH_R } as const;
const CAMERA_ROOM = { node: 10, edge: 6 } as const;
const LIGHT = { body: 0.24, person: 0.4, labelPad: 2, reach: 600 } as const;
const MASK_REACH = 1e5;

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
  private readonly light: SVGPathElement;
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
  private readonly openMark: GlyphSlot<Mark> | null = null;
  private readonly badge: BadgeSlot;
  private readonly open: SVGGElement | null = null;
  readonly paths: ShapePaths;
  private readonly local: Rect | null;
  private readonly dx: number;
  private readonly dy: number;
  private readonly lineCache = new Map<string, number>();
  private shown = 0;
  private openShown = 0;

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
    this.light = make(doc, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root);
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
    if (frame) this.openMark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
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
    if (this.box.centred) return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - height) / 2;
    return nodeTextTop(this.box, this.rect.width, this.rect.height, height);
  }

  morphRect(m: number): Rect {
    const l = this.local;
    if (!l || m <= 0) return { x: 0, y: 0, width: this.rect.width, height: this.rect.height };
    return { x: mix(0, l.x, m), y: mix(0, l.y, m), width: mix(this.rect.width, l.width, m), height: mix(this.rect.height, l.height, m) };
  }

  draw(f: ObjectFrame, openValue: number, busyPhase: number, prefix: string, light: number): void {
    const dim = dimOpacity(f);
    const opacity = f.visible * dim;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const m = this.local ? clamp01(openValue) : 0;
    this.openShown = this.open ? 1 - m : 0;
    const strength = this.box.shape === "person" ? LIGHT.person : LIGHT.body;
    setOpacity(this.light, clamp01((light * (1 - m) * strength) / Math.max(dim, 1e-3)));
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
    const opening = m > 0 ? 1 : 0;
    setOpacity(this.fill, (1 - off) * (1 - opening));
    if (this.openFill) setOpacity(this.openFill, opening);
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
      setOpacity(outline.closed, share * (outline.open ? 1 - opening : 1));
      if (outline.open) setOpacity(outline.open, share * opening);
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
    const labelWidth = Math.max(0, ...(this.labels[1]?.lineWidths() ?? [0])) * ls;
    const labelEnd = box.centred ? lx + labelWidth / 2 : lx + labelWidth;
    const late2 = clamp01(2 * m - 1);
    if (m > 0 && this.openMark) {
      this.mark.draw(f.mark, { x: p.mark.x, y: p.mark.y, scale: 1 }, 0);
      setOpacity(this.mark.group, clamp01(1 - 2 * m));
      this.openMark.draw(f.mark, { x: labelEnd + FRAME.markGap, y: ly + (TEXT.label.line * ls) / 2, scale: 1 }, 0);
      setOpacity(this.openMark.group, late2);
    } else {
      this.mark.draw(f.mark, { x: p.mark.x, y: p.mark.y, scale: 1 }, 0);
      setOpacity(this.mark.group, 1);
      if (this.openMark) setOpacity(this.openMark.group, 0);
    }
    const badgeOpen = l ? { x: l.x + l.width - FRAME.badgeInset, y: titleY } : p.badge;
    this.badge.draw(f.badge, { x: mix(p.badge.x, badgeOpen.x, m), y: mix(p.badge.y, badgeOpen.y, m), scale: 1, align: m > 0.5 ? "end" : p.badgeAlign });
    this.rings.draw(f.pulses, (grow) => (m > 0 ? { d: rectPath(morph.x - grow, morph.y - grow, morph.width + 2 * grow, morph.height + 2 * grow, FRAME.radius + grow) } : silhouetteRing(p, grow)));
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const { x, y } = this.rect;
    const out = [
      this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x, y),
      this.mark.cover(GLYPH_HALF.mark, x, y),
      this.openMark?.cover(GLYPH_HALF.mark, x, y) ?? null,
      this.badge.cover(x, y),
      this.openShown > 0 ? glyphCover(x + this.paths.open.x, y + this.paths.open.y, GLYPH_HALF.open) : null,
    ];
    return out.filter((cover): cover is Cover => cover !== null);
  }

  outline(): { d: string; x: number; y: number; box: Rect } | null {
    if (this.box.shape === "box") return null;
    const ring = this.paths.ring;
    return { d: this.paths.body, x: this.rect.x, y: this.rect.y, box: { x: this.rect.x + ring.x, y: this.rect.y + ring.y, width: ring.width, height: ring.height } };
  }

  isPerson(): boolean {
    return this.box.shape === "person";
  }

  hideRects(): Rect[] {
    const r = this.rect;
    if (this.box.shape !== "person") return [r];
    const ring = this.paths.ring;
    const width = Math.max(this.box.textWidth, ring.width);
    const top = this.box.textTop - LIGHT.labelPad;
    return [
      { x: r.x + ring.x, y: r.y + ring.y, width: ring.width, height: ring.height },
      { x: r.x + (r.width - width) / 2, y: r.y + top, width, height: r.height - top },
    ];
  }

  maskInto(doc: Document, parent: Element): void {
    if (this.box.shape === "person") {
      for (const rect of this.hideRects()) make(doc, "rect", { ...rect, fill: "black" }, parent);
      return;
    }
    make(doc, "path", { d: this.paths.body, transform: translate(this.rect.x, this.rect.y), fill: "black" }, parent);
  }

  room(from: Point, inward: Point): number {
    const rects = this.hideRects();
    const inside = (p: Point) => rects.some((r) => p.x >= r.x - 0.5 && p.x <= r.x + r.width + 0.5 && p.y >= r.y - 0.5 && p.y <= r.y + r.height + 0.5);
    const at = (depth: number) => ({ x: from.x + inward.x * depth, y: from.y + inward.y * depth });
    let depth = 0;
    while (depth < LIGHT.labelPad * 4 && !inside(at(depth))) depth += 1;
    while (depth < LIGHT.reach && inside(at(depth + 1))) depth += 1;
    return depth;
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

interface GroupPart {
  rect: Rect;
  outlines: { el: SVGRectElement; mark: Mark | null | undefined }[];
  labels: TextBlock[];
  rings: RingSet;
}

class GroupView {
  readonly root: SVGGElement;
  private readonly parts: GroupPart[];
  private readonly badge: BadgeSlot;
  private readonly mark: GlyphSlot<Mark>;
  private titleWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly rects: readonly Rect[],
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-group", "data-id": id }, parent);
    this.parts = rects.map((rect) => {
      const rings = new RingSet(doc, make(doc, "g", {}, this.root));
      const base = { x: rect.x, y: rect.y, width: rect.width, height: rect.height, rx: GROUP_RADIUS };
      make(doc, "rect", { ...base, class: "rv-group-frame rv-group-fill" }, this.root);
      const outlines = [0, 1].map(() => ({ el: make(doc, "rect", { ...base, class: "rv-group-frame rv-group-outline" }, this.root), mark: undefined as Mark | null | undefined }));
      const labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-group-label", TEXT.groupLabel, env.measure));
      return { rect, outlines, labels, rings };
    });
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  get rect(): Rect {
    return this.rects[0] ?? { x: 0, y: 0, width: 0, height: 0 };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  titleRects(): Rect[] {
    return this.rects.map((r) => ({ x: r.x, y: r.y, width: Math.min(r.width, GROUP_TITLE.padX * 2 + this.titleWidth + 2 * GROUP_TITLE.markGap), height: GROUP_TITLE.height }));
  }

  titleRect(): Rect {
    return this.titleRects()[0] ?? this.rect;
  }

  outlines(): Point[][] {
    return this.rects.map((r) => [
      { x: r.x, y: r.y },
      { x: r.x + r.width, y: r.y },
      { x: r.x + r.width, y: r.y + r.height },
      { x: r.x, y: r.y + r.height },
      { x: r.x, y: r.y },
    ]);
  }

  draw(f: ObjectFrame): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const removed = weight(f.mark, "removed");
    for (const part of this.parts) {
      pair(f.mark).forEach(([mark, share], i) => {
        const outline = part.outlines[i];
        if (!outline) return;
        if (outline.mark !== mark) {
          outline.mark = mark;
          setAttr(outline.el, "class", `rv-group-frame rv-group-outline${mark ? ` rv-m-${mark}` : ""}`);
        }
        setOpacity(outline.el, share);
      });
      pair(f.label).forEach(([value, share], i) => {
        const block = part.labels[i];
        if (!block) return;
        block.set(value, { x: part.rect.x + GROUP_TITLE.padX, y: part.rect.y + GROUP_TITLE.top, anchor: "start", width: Math.max(60, part.rect.width - 2 * GROUP_TITLE.padX), line: TEXT.groupLabel.line });
        block.opacity(share);
        block.strike(removed);
        if (i === 1) this.titleWidth = Math.max(0, ...block.lineWidths());
      });
      const r = part.rect;
      part.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, GROUP_RADIUS + grow) }));
    }
    const first = this.rect;
    const titleY = first.y + GROUP_TITLE.top + TEXT.groupLabel.line / 2;
    this.mark.draw(f.mark, { x: first.x + GROUP_TITLE.padX + this.titleWidth + GROUP_TITLE.markGap, y: titleY, scale: GROUP_TITLE.markScale }, 0);
    this.badge.draw(f.badge, { x: first.x + first.width - GROUP_TITLE.badgeInset, y: titleY, scale: 1, align: "end" });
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
  readonly holder: SVGGElement;
  readonly root: SVGGElement;
  private mask: SVGMaskElement | null = null;
  private maskKey = "";
  private readonly halo: SVGPathElement;
  private readonly shape: SVGPathElement;
  private readonly text: SVGTextElement;
  private readonly cross: SVGPathElement;
  private tone = "";
  private label: string | null | undefined = undefined;
  width = 0;
  half = { x: 0, y: 0 };

  constructor(
    doc: Document,
    parent: Element,
    private readonly env: ViewEnv,
  ) {
    this.holder = make(doc, "g", {}, parent);
    this.root = make(doc, "g", { class: "rv-packet" }, this.holder);
    this.halo = make(doc, "path", { class: "rv-packet-halo" }, this.root);
    this.shape = make(doc, "path", { class: "rv-packet-shape" }, this.root);
    this.cross = make(doc, "path", { class: "rv-packet-cross" }, this.root);
    this.text = make(doc, "text", { "text-anchor": "middle", y: baselineOffset(TEXT.packet.size) }, this.root);
  }

  hideIn(key: string, defs: Element, id: string, nodes: readonly NodeView[]): void {
    if (this.maskKey === key) return;
    this.maskKey = key;
    const doc = this.holder.ownerDocument;
    this.mask?.remove();
    const mask = make(doc, "mask", { id, maskUnits: "userSpaceOnUse", x: -MASK_REACH, y: -MASK_REACH, width: 2 * MASK_REACH, height: 2 * MASK_REACH }, defs);
    make(doc, "rect", { x: -MASK_REACH, y: -MASK_REACH, width: 2 * MASK_REACH, height: 2 * MASK_REACH, fill: "white" }, mask);
    for (const node of nodes) node.maskInto(doc, mask);
    this.mask = mask;
    setAttr(this.holder, "mask", `url(#${id})`);
  }

  hide(): void {
    setOpacity(this.root, 0);
    this.clearMask();
    setAttr(this.holder, "visibility", "hidden");
  }

  clearMask(): void {
    if (this.maskKey === "") return;
    this.maskKey = "";
    this.mask?.remove();
    this.mask = null;
    setAttr(this.holder, "mask", null);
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
    this.half = { x: hx, y: label === null ? (tone === "event" ? hx : dot) : h / 2 };
    let d: string;
    if (tone === "event") {
      const tip = label === null ? hx : 7;
      d = label === null ? `M0 ${-hx}L${hx} 0 0 ${hx}${-hx} 0Z` : `M${-hx} 0L${-hx + tip} ${-h / 2}H${hx - tip}L${hx} 0L${hx - tip} ${h / 2}H${-hx + tip}Z`;
    } else {
      const r = label === null ? Math.min(hx, dot) : h / 2;
      d = rectPath(-hx, -(label === null ? dot : h / 2), w, label === null ? 2 * dot : h, r);
    }
    setAttr(this.shape, "d", d);
    setAttr(this.halo, "d", d);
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
    readonly index: number,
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

export function packetCovers(point: Point, half: { x: number; y: number }, hidden: readonly Rect[]): Cover[] {
  const hx = half.x + PACKET.halo;
  const hy = half.y + PACKET.halo;
  const rect = { x: point.x - hx, y: point.y - hy, width: 2 * hx, height: 2 * hy };
  const pieces = subtractRect(rect, hidden);
  if (pieces.length === 1 && pieces[0] === rect) return [{ rect, radius: hy }];
  return pieces.map((piece) => ({ rect: piece, radius: 0 }));
}

function packetIndex(key: string): number {
  return Number(key.slice(key.indexOf(":") + 1));
}

interface TrackHop {
  line: Polyline;
  lo: number;
  hi: number;
  start: number;
}

interface Track {
  hops: TrackHop[];
  total: number;
  width: number;
  passage: PassageTrack | null;
  nodes: NodeView[];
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
  private readonly defs: SVGDefsElement;
  private readonly tracks = new Map<string, Track | null>();
  private readonly obstacleCache = new Map<string, Obstacles>();
  private zoom = NaN;
  private drawnCovers: Cover[] = [];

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
    this.defs = defs;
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
    const level = new LevelView(doc, this.content, owner, this.levels.size);
    this.levels.set(owner, level);
    const placed = this.layout.levels.get(owner === null ? "" : owner);
    for (const id of info.groups) {
      const rect = this.layout.rects.get(id);
      const parts = this.layout.parts.get(id) ?? (rect ? [rect] : []);
      if (parts.length > 0) this.groups.set(id, new GroupView(doc, level.groups, id, parts, this.env));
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

  private frameBounds(id: string): Rect {
    return this.layout.frames.get(id)?.bounds ?? this.layout.rects.get(id) ?? this.layout.top;
  }

  private rectOf(id: string, state: FlowState): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    const inner = innermostOpen(state.lasting);
    if (object.type === "node") {
      if (id === inner) return this.frameBounds(id);
      const rect = this.layout.rects.get(id);
      return rect ? inflate(rect, CAMERA_ROOM.node) : undefined;
    }
    if (object.type === "group") return this.layout.rects.get(id);
    if (inner !== null && isStub(this.model, id, state.lasting)) return this.stubs.get(id)?.get(inner)?.stub.bounds;
    const edge = this.edges.get(id);
    if (!edge) return undefined;
    const label = edge.labelRect(state.objects.get(id)?.status);
    return inflate(union([...edge.geometry.samples.map((p) => ({ x: p.x, y: p.y, width: 0, height: 0 })), ...(label ? [label] : [])]), CAMERA_ROOM.edge);
  }

  bounds(region: CameraRegion, at: ViewAt<FlowFrame>): Framing {
    const state = at.frame?.viewState ?? this.state(at.step);
    if (region.kind === "all") {
      const inner = innermostOpen(state.lasting);
      return { rect: inner !== null ? this.frameBounds(inner) : this.layout.top, scale: 1 };
    }
    if (region.kind === "open") return { rect: this.frameBounds(region.id), scale: 1 };
    const rects: Rect[] = [];
    const named = new Set(region.ids);
    for (const id of region.ids) {
      const rect = this.rectOf(id, state);
      if (rect) rects.push(rect);
    }
    for (const id of this.edges.keys()) {
      const ends = this.model.get(id)?.ends;
      if (named.has(id) || !ends || !named.has(ends[0]) || !named.has(ends[1]) || !state.drawn.has(id)) continue;
      const rect = this.rectOf(id, state);
      if (rect) rects.push(rect);
    }
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: union(rects), scale: 1 };
  }

  anchor(id: string, at: ViewAt<FlowFrame>): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    const state = at.frame?.viewState ?? this.state(at.step);
    const inner = innermostOpen(state.lasting);
    if (object.type === "edge") {
      if (inner !== null && isStub(this.model, id, state.lasting)) {
        const stub = this.stubs.get(id)?.get(inner);
        if (!stub) return undefined;
        const label = stub.line.labelRect(state.objects.get(id)?.status);
        const mid = stub.stub.route.mid;
        return label ? inflate(label, HUD.textAnchorRoom) : { x: mid.x - 5, y: mid.y - 5, width: 10, height: 10 };
      }
      const edge = this.edges.get(id);
      if (!edge) return undefined;
      const mid = edge.geometry.mid;
      const label = edge.labelRect(state.objects.get(id)?.status);
      return label ? inflate(label, HUD.textAnchorRoom) : { x: mid.x - 5, y: mid.y - 5, width: 10, height: 10 };
    }
    if (object.type === "group") return this.groups.get(id)?.titleRect() ?? this.layout.rects.get(id);
    if (id === inner) {
      const frame = this.layout.frames.get(id);
      if (frame) return { x: frame.rect.x, y: frame.rect.y, width: frame.rect.width, height: frame.title };
    }
    return this.layout.rects.get(id);
  }

  obstacles(step: number, at?: ViewAt<FlowFrame>): Obstacles {
    const state = at?.frame?.viewState ?? this.state(step);
    const inner = innermostOpen(state.lasting);
    const cacheKey = `${String(step)}|${inner ?? ""}`;
    const known = this.obstacleCache.get(cacheKey);
    if (known) return known;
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
      rects.push(...view.titleRects());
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
      const track = this.trackFor(step, `packet:${String(packet.index)}`, packet.hops, width);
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
    this.obstacleCache.set(cacheKey, out);
    return out;
  }

  private trackFor(step: number, key: string, hops: readonly { from: string; to: string; edge: string | null; forward: boolean }[], width: number): Track | null {
    const cacheKey = `${String(step)}|${key}|${String(width)}`;
    if (this.tracks.has(cacheKey)) return this.tracks.get(cacheKey) ?? null;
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
      let lo = extent(direction(0, Math.min(len, TRACK.probe)));
      let hi = len - extent(direction(len, Math.max(0, len - TRACK.probe)));
      if (hi < lo) {
        lo = len / 2;
        hi = len / 2;
      }
      out.push({ line, lo, hi, start: total });
      total += hi - lo;
    }
    const path = hops.length > 0 ? [hops[0]?.from ?? "", ...hops.map((hop) => hop.to)] : [];
    const nodes: NodeView[] = [];
    for (const id of new Set(path)) {
      const node = this.nodes.get(id);
      if (node) nodes.push(node);
    }
    const passage = buildPassage({
      path,
      lines: out.map((hop) => hop.line.points),
      width,
      height: h,
      room: (id, from, inward) => this.nodes.get(id)?.room(from, inward) ?? 0,
    });
    const track: Track = { hops: out, total, width, passage, nodes };
    this.tracks.set(cacheKey, track);
    return track;
  }

  private placePacket(track: Track, packet: PacketFrame): { point: Point; opacity: number; lights: Map<string, number> } | null {
    const last = track.hops[track.hops.length - 1];
    if (!last) return null;
    if (packet.still || !track.passage) {
      const s = last.hi;
      return { point: last.line.at(last.line.length > 0 ? s / last.line.length : 0).point, opacity: packet.opacity, lights: new Map() };
    }
    const at = passageAt(track.passage, packet.fraction, packet.lead, packet.tail);
    return { point: at.point, opacity: at.opacity * packet.opacity, lights: at.lights };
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
    const lights = new Map<string, number>();
    const placed: { view: PacketView; point: Point; opacity: number; level: string | null; hidden: Rect[] }[] = [];
    const used = new Set<PacketView>();
    for (const packet of [...frame.packets, ...frame.landings]) {
      const level = this.levels.get(packet.level);
      if (!level) continue;
      let view = level.packetViews.get(packet.key);
      if (!view) {
        view = new PacketView(this.env.document, level.packets, this.env);
        const index = packetIndex(packet.key);
        const after = [...level.packetViews].filter(([key]) => packetIndex(key) > index).sort((x, y) => packetIndex(x[0]) - packetIndex(y[0]))[0];
        if (after) level.packets.insertBefore(view.holder, after[1].holder);
        level.packetViews.set(packet.key, view);
      }
      view.setup(packet.tone, packet.label);
      const track = this.trackFor(frame.step, packet.key, packet.hops, view.width);
      const at = track ? this.placePacket(track, packet) : null;
      if (!track || !at) continue;
      for (const [id, value] of at.lights) lights.set(id, Math.max(lights.get(id) ?? 0, value));
      if (at.opacity <= 0) continue;
      if (packet.still) view.clearMask();
      else view.hideIn(`${String(frame.step)}|${packet.key}`, this.defs, `${this.env.idPrefix}-pass-${String(level.index)}-${packet.key.replace(/[^\w-]/g, "-")}`, track.nodes);
      placed.push({ view, point: at.point, opacity: at.opacity, level: packet.level, hidden: track.nodes.filter((node) => node.isPerson()).flatMap((node) => node.hideRects()) });
    }
    for (const [id, view] of this.nodes) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, frame.open.get(id) ?? 0, frame.busyPhase, view.frame ? this.prefixOf(id, frame) : "", lights.get(id) ?? 0);
    }
    for (const [owner, level] of this.levels) {
      if (owner === null) continue;
      setAttr(level.root, "visibility", (frame.open.get(owner) ?? 0) > 0 ? null : "hidden");
    }
    for (const { view, point, opacity } of placed) {
      setAttr(view.holder, "visibility", null);
      setAttr(view.root, "transform", translate(point.x, point.y));
      setOpacity(view.root, opacity);
      used.add(view);
    }
    for (const level of this.levels.values()) for (const view of level.packetViews.values()) if (!used.has(view)) view.hide();
    this.drawnCovers = this.collectCovers(frame, placed);
  }

  private collectCovers(frame: FlowFrame, packets: readonly { view: PacketView; point: Point; opacity: number; level: string | null; hidden: Rect[] }[]): Cover[] {
    const out: Cover[] = [];
    for (const view of this.groups.values()) out.push(...view.covers());
    for (const view of this.edges.values()) out.push(...view.covers());
    for (const stubs of this.stubs.values()) for (const stub of stubs.values()) out.push(...stub.line.covers());
    for (const view of this.nodes.values()) out.push(...view.covers());
    for (const packet of packets) {
      if (packet.level !== null && !((frame.open.get(packet.level) ?? 0) > 0)) continue;
      out.push(...packetCovers(packet.point, packet.view.half, packet.hidden));
    }
    return out;
  }

  covers(): readonly Cover[] {
    return this.drawnCovers;
  }

  shapes(at: ViewAt<FlowFrame>): Shape[] {
    return flowShapes(this.engine, this.layout, at).map((shape) => {
      if (shape.form !== "body") return shape;
      const node = this.nodes.get(shape.id);
      if (!node || shape.rect.width !== node.rect.width || shape.rect.height !== node.rect.height) return shape;
      const outline = node.outline();
      return outline ? { ...shape, outline } : shape;
    });
  }

  back(at: ViewAt<FlowFrame>): Spot | null {
    return flowBack(this.engine, this.layout, at);
  }

  destroy(): void {
    this.element.remove();
  }
}
