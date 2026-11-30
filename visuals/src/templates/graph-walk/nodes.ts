import type { Tween } from "../../core/frame.js";
import type { Mark, Status } from "../../core/schema.js";
import { MARKS, STATUSES } from "../../core/schema.js";
import type { Cover, Rect, ViewEnv } from "../../core/template.js";
import { BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { markGlyph, openSign, statusGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity, setText, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { ObjectFrame, TabEntry } from "./frame.js";
import { S, STYLE, type NodeGeo } from "./layout.js";
import type { Fill } from "./state.js";
import { baselineOffset } from "../../render/fonts.js";

export const NODE_RADIUS = 9;

export interface NodePaint {
  frame: ObjectFrame;
  visible: number;
  fill: Tween<Fill>;
  taint: number;
  tabs: TabEntry[];
  value: Tween<string | null>;
  transform: { x: number; y: number; k: number } | null;
  morph: number;
  busyPhase: number;
}

interface TabView {
  root: SVGGElement;
  text: SVGTextElement;
  value: number;
}

export class NodeView {
  readonly root: SVGGElement;
  readonly origin: { x: number; y: number };
  readonly bodyBox: Rect;
  private readonly rings: RingSet;
  private readonly visitedFill: SVGPathElement;
  private readonly currentFill: SVGPathElement;
  private readonly stipple: SVGPathElement;
  private readonly stipplePaper: SVGPathElement;
  private readonly bodyFill: SVGPathElement;
  private readonly hatch: SVGPathElement;
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly labels: TextBlock[];
  private readonly sublabels: TextBlock[];
  private readonly tabs: TabView[] = [];
  private readonly plateRect: SVGRectElement | null;
  private readonly values: TextBlock[] = [];
  private readonly taintText: TextBlock | null;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly sign: SVGGElement | null;
  private readonly body: string;
  private shown = 0;
  private lastTransform: string | null = null;

  constructor(
    doc: Document,
    parent: Element,
    readonly geo: NodeGeo,
    private readonly holder: boolean,
    env: ViewEnv,
    patterns: { dots: string; dotsPaper: string; hatch: string },
    taintLabel: string,
    valueWidth: number,
  ) {
    const col = geo.col;
    this.origin = { x: col.x, y: col.y };
    const bx = geo.body.x - col.x;
    const by = geo.body.y - col.y;
    const bw = geo.body.width;
    const bh = geo.body.height;
    this.bodyBox = { x: bx, y: by, width: bw, height: bh };
    this.body = rectPath(bx, by, bw, bh, NODE_RADIUS);
    this.root = make(doc, "g", { class: "rv-gw-node", "data-id": geo.id, transform: translate(col.x, col.y) }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    if (geo.entry) {
      const entry = make(doc, "g", { class: "rv-gw-entry" }, this.root);
      const y = geo.entry.dot.y - col.y;
      const x0 = geo.entry.dot.x - col.x;
      make(doc, "circle", { cx: x0, cy: y, r: 3, class: "rv-dot-ink" }, entry);
      make(doc, "path", { d: `M${round(x0)} ${round(y)}H${round(bx - 5)}`, class: "rv-gw-entry-line" }, entry);
      make(doc, "path", { d: `M${round(bx)} ${round(y)}L${round(bx - 7)} ${round(y - 4)}V${round(y + 4)}Z`, class: "rv-gw-entry-head" }, entry);
    }
    this.bodyFill = make(doc, "path", { class: "rv-body", d: this.body }, this.root);
    this.visitedFill = make(doc, "path", { class: "rv-gw-visited", d: this.body }, this.root);
    this.currentFill = make(doc, "path", { class: "rv-gw-current", d: this.body }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d: this.body, fill: patterns.hatch }, this.root);
    this.stipple = make(doc, "path", { class: "rv-gw-stipple", d: this.body, fill: patterns.dots }, this.root);
    this.stipplePaper = make(doc, "path", { class: "rv-gw-stipple", d: this.body, fill: patterns.dotsPaper }, this.root);
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "path", { class: "rv-outline", d: this.body }, this.root), mark: undefined });
    const labelGroup = make(doc, "g", {}, this.root);
    this.labels = [0, 1].map(() => new TextBlock(doc, labelGroup, "rv-label", STYLE.label, env.measure));
    this.sublabels = [0, 1].map(() => new TextBlock(doc, labelGroup, "rv-sublabel", STYLE.sublabel, env.measure));
    for (let i = 0; i < 2; i++) {
      const root = make(doc, "g", { class: "rv-gw-tab" }, this.root);
      make(doc, "rect", { x: -0.85 * S, y: -0.7 * S, width: 1.7 * S, height: 1.4 * S, rx: 0.7 * S, class: "rv-gw-tab-box" }, root);
      const text = make(doc, "text", { class: "rv-gw-tab-text", "text-anchor": "middle", y: baselineOffset(STYLE.tab.size) }, root);
      this.tabs.push({ root, text, value: -1 });
      setAttr(root, "transform", translate(bx + bw / 2, by));
    }
    if (geo.plate) {
      const p = geo.plate;
      this.plateRect = make(doc, "rect", { class: "rv-gw-plate", x: p.x - col.x, y: p.y - col.y, width: p.width, height: p.height, rx: 6 }, this.root);
      const textY = p.y - col.y + (p.height - STYLE.plate.line) / 2;
      const pad = 0.6 * S;
      this.values = [0, 1].map(() => new TextBlock(doc, this.root, "rv-gw-value", STYLE.plate, env.measure));
      for (const value of this.values) value.set(null, { x: p.x - col.x + pad, y: textY, anchor: "start", width: p.width, line: STYLE.plate.line });
      this.taintText = new TextBlock(doc, this.root, "rv-gw-taint", STYLE.taint, env.measure);
      this.taintText.set(taintLabel, { x: p.x - col.x + (valueWidth > 0 ? pad + valueWidth + 0.55 * S : pad), y: textY, anchor: "start", width: p.width, line: STYLE.taint.line });
    } else {
      this.plateRect = null;
      this.taintText = null;
    }
    this.status = new GlyphSlot<Status>(doc, this.root, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.badge = new BadgeSlot(doc, this.root, env);
    this.sign = holder ? make(doc, "g", {}, this.root) : null;
    if (this.sign) {
      this.sign.appendChild(openSign(doc));
      setAttr(this.sign, "transform", translate(bx + bw, by + bh));
    }
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const x = this.origin.x;
    const y = this.origin.y;
    const bx = this.bodyBox.x;
    const by = this.bodyBox.y;
    const out: (Cover | null)[] = [this.mark.cover(GLYPH_HALF.mark, x + bx, y + by + this.bodyBox.height), this.badge.cover(x + bx + this.bodyBox.width, y + by), this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x + bx, y + by)];
    return out.filter((cover): cover is Cover => cover !== null);
  }

  draw(paint: NodePaint): void {
    const f = paint.frame;
    const opacity = paint.visible * dimOpacity(f) * (1 - (this.holder ? paint.morph * 0 : 0));
    this.shown = opacity;
    const t = paint.transform;
    const text = t ? translate(t.x, t.y, t.k) : translate(this.origin.x, this.origin.y);
    if (text !== this.lastTransform) {
      this.lastTransform = text;
      setAttr(this.root, "transform", text);
    }
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const bx = this.bodyBox.x;
    const by = this.bodyBox.y;
    const bw = this.bodyBox.width;
    const bh = this.bodyBox.height;
    const current = weight(paint.fill, "current");
    const visited = weight(paint.fill, "visited");
    const off = weight(f.status, "off");
    const error = weight(f.status, "error");
    const removed = weight(f.mark, "removed");
    const bodyAlpha = this.holder ? 1 - paint.morph : 1;
    setOpacity(this.bodyFill, (1 - off) * bodyAlpha);
    setOpacity(this.visitedFill, visited * bodyAlpha);
    setOpacity(this.currentFill, current * bodyAlpha);
    setOpacity(this.hatch, error * bodyAlpha);
    setOpacity(this.stipple, paint.taint * (1 - current) * bodyAlpha);
    setOpacity(this.stipplePaper, paint.taint * current * bodyAlpha);
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", `rv-outline${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(outline.el, share * bodyAlpha);
    });
    const ink = current > 0 ? `color-mix(in srgb, var(--rv-on-accent) ${round(current * 100)}%, var(--rv-text))` : off > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(off * 100)}%, var(--rv-text))` : null;
    const hasSub = this.geo.size.body.lines > 1;
    const lineH = STYLE.label.line + (hasSub ? STYLE.sublabel.line : 0);
    const top = by + (bh - lineH) / 2;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: bx + bw / 2, y: top, anchor: "middle", width: bw, line: STYLE.label.line });
      block.opacity(share * bodyAlpha);
      block.strike(removed);
      block.fill(ink);
    });
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.sublabels[i];
      if (!block) return;
      block.set(value, { x: bx + bw / 2, y: top + STYLE.label.line, anchor: "middle", width: bw, line: STYLE.sublabel.line });
      block.opacity(share * bodyAlpha);
      block.fill(current > 0 ? `color-mix(in srgb, var(--rv-on-accent) ${round(current * 100)}%, var(--rv-text-2))` : null);
    });
    this.tabs.forEach((tab, i) => {
      const entry = paint.tabs[i];
      if (!entry || entry.opacity <= 0) {
        setOpacity(tab.root, 0);
        return;
      }
      if (tab.value !== entry.position) {
        tab.value = entry.position;
        setText(tab.text, String(entry.position));
      }
      setOpacity(tab.root, entry.opacity * bodyAlpha);
    });
    if (this.plateRect) {
      pair(paint.value).forEach(([value, share], i) => this.values[i]?.opacity(value === null ? 0 : share));
      pair(paint.value).forEach(([value, share], i) => {
        const block = this.values[i];
        if (!block) return;
        const p = this.geo.plate as Rect;
        block.set(value, { x: p.x - this.origin.x + 0.6 * S, y: p.y - this.origin.y + (p.height - STYLE.plate.line) / 2, anchor: "start", width: p.width, line: STYLE.plate.line });
        block.opacity(value === null ? 0 : share * bodyAlpha);
      });
      this.taintText?.opacity(paint.taint * bodyAlpha);
      const shown = Math.max(paint.taint, ...pair(paint.value).map(([value, share]) => (value === null ? 0 : share)));
      setOpacity(this.plateRect, shown * bodyAlpha);
    }
    this.status.draw(f.status, { x: bx, y: by, scale: 1 }, paint.busyPhase);
    this.mark.draw(f.mark, { x: bx, y: by + bh, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: bx + bw, y: by, scale: 1, align: "end" });
    if (this.sign) setOpacity(this.sign, bodyAlpha);
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(bx - grow, by - grow, bw + 2 * grow, bh + 2 * grow, NODE_RADIUS + grow) }));
  }
}
