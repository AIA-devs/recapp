import type { Tween } from "../../core/frame.js";
import type { Mark } from "../../core/schema.js";
import { MARKS } from "../../core/schema.js";
import type { Cover, Rect, ViewEnv } from "../../core/template.js";
import { BadgeSlot, GLYPH_HALF, GlyphSlot, pair, RingSet, weight, rectPath } from "../../render/facts.js";
import { markGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { ObjectFrame } from "./frame.js";
import { S, STYLE, type PanelGeo } from "./layout.js";
import type { ChipDraw } from "./frame.js";
import type { Fill, Slot } from "./state.js";
import type { Point } from "../../layout/geometry.js";

export class PanelView {
  readonly root: SVGGElement;
  private readonly titles: TextBlock[];
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly rings: RingSet;
  private shown = 0;

  constructor(doc: Document, parent: Element, readonly geo: PanelGeo, id: string, headerText: string | null, private readonly env: ViewEnv) {
    const r = geo.rect;
    this.root = make(doc, "g", { class: "rv-gw-panel", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    make(doc, "rect", { class: "rv-group-frame", x: r.x, y: r.y, width: r.width, height: r.height, rx: 12 }, this.root);
    make(doc, "line", { class: "rv-frame-rule", x1: r.x, x2: r.x + r.width, y1: r.y + geo.title.height, y2: r.y + geo.title.height }, this.root);
    this.titles = [0, 1].map(() => new TextBlock(doc, this.root, "rv-gw-panel-title", STYLE.panel, env.measure));
    if (geo.header && headerText !== null) {
      const header = new TextBlock(doc, this.root, "rv-gw-header", STYLE.header, env.measure);
      header.set(headerText, { x: geo.header.x + 2, y: geo.header.y + (geo.header.height - STYLE.header.line) / 2, anchor: "start", width: geo.header.width, line: STYLE.header.line });
    }
    if (geo.rule) make(doc, "line", { class: "rv-frame-rule", x1: geo.rule.x, x2: geo.rule.x, y1: geo.rule.y0, y2: geo.rule.y1 }, this.root);
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  titleRect(): Rect {
    return this.geo.title;
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const out: (Cover | null)[] = [this.mark.cover(GLYPH_HALF.mark), this.badge.cover()];
    return out.filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame): void {
    this.shown = f.visible;
    setOpacity(this.root, f.visible);
    if (f.visible <= 0) return;
    const r = this.geo.rect;
    const t = this.geo.title;
    const removed = weight(f.mark, "removed");
    let widest = 0;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.titles[i];
      if (!block) return;
      block.set(value, { x: t.x + 1.2 * S, y: t.y + (t.height - STYLE.panel.line) / 2, anchor: "start", width: t.width - 2.4 * S, line: STYLE.panel.line });
      block.opacity(share);
      block.strike(removed);
      if (value !== null) widest = Math.max(widest, this.env.measure.width(value, STYLE.panel));
    });
    this.mark.draw(f.mark, { x: t.x + 1.2 * S + widest + 14, y: t.y + t.height / 2, scale: 0.9 }, 0);
    this.badge.draw(f.badge, { x: t.x + t.width - 8, y: t.y + t.height / 2, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 12 + grow) }));
  }
}

export class ChipView {
  readonly root: SVGGElement;
  private readonly fillTint: SVGRectElement;
  private readonly fillAccent: SVGRectElement;
  private readonly stipple: SVGRectElement;
  private readonly stipplePaper: SVGRectElement;
  private readonly outline: SVGRectElement;
  private readonly text: TextBlock;
  private moving = false;

  constructor(doc: Document, readonly layer: Element, readonly id: string, readonly size: { w: number; h: number }, label: string, patterns: { dots: string; dotsPaper: string }, env: ViewEnv) {
    this.root = make(doc, "g", { class: "rv-gw-chip", "data-id": id }, layer);
    const attrs = { x: -size.w / 2, y: -size.h / 2, width: size.w, height: size.h, rx: size.h / 2 };
    make(doc, "rect", { ...attrs, class: "rv-body" }, this.root);
    this.fillTint = make(doc, "rect", { ...attrs, class: "rv-gw-visited" }, this.root);
    this.fillAccent = make(doc, "rect", { ...attrs, class: "rv-gw-current" }, this.root);
    this.stipple = make(doc, "rect", { ...attrs, class: "rv-gw-stipple", fill: patterns.dots }, this.root);
    this.stipplePaper = make(doc, "rect", { ...attrs, class: "rv-gw-stipple", fill: patterns.dotsPaper }, this.root);
    this.outline = make(doc, "rect", { ...attrs, class: "rv-gw-chip-outline" }, this.root);
    this.text = new TextBlock(doc, this.root, "rv-gw-chip-text", STYLE.chip, env.measure);
    this.text.set(label, { x: 0, y: -STYLE.chip.line / 2, anchor: "middle", width: size.w, line: STYLE.chip.line });
  }

  lift(moving: boolean): void {
    if (moving && !this.moving) this.layer.appendChild(this.root);
    this.moving = moving;
  }

  draw(at: Point, fill: Tween<Fill>, taint: number, opacity: number): void {
    setAttr(this.root, "transform", translate(at.x, at.y));
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const current = weight(fill, "current");
    const visited = weight(fill, "visited");
    setOpacity(this.fillTint, visited);
    setOpacity(this.fillAccent, current);
    setOpacity(this.stipple, taint * (1 - current));
    setOpacity(this.stipplePaper, taint * current);
    setAttr(this.outline, "class", `rv-gw-chip-outline rv-gw-chip-${visited > 0.5 && current < 0.5 ? "visited" : current >= 0.5 ? "current" : "queued"}`);
    this.text.fill(current > 0 ? `color-mix(in srgb, var(--rv-on-accent) ${round(current * 100)}%, var(--rv-text))` : null);
  }
}

export function slotRect(panel: PanelGeo, slot: Slot): Rect {
  const list = slot.column === "queue" ? panel.queue : panel.visited;
  return list[Math.min(slot.index, list.length - 1)] ?? panel.rect;
}

function centre(r: Rect): Point {
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

function hits(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width - 2 && b.x + 2 < a.x + a.width && a.y < b.y + b.height - 2 && b.y + 2 < a.y + a.height;
}

export function chipCentre(panel: PanelGeo, draw: ChipDraw, rests: readonly Rect[]): Point {
  const a = centre(slotRect(panel, draw.from));
  const b = centre(slotRect(panel, draw.to));
  if (draw.from === draw.to || (draw.from.column === draw.to.column && draw.from.index === draw.to.index)) return a;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const n = { x: -dy / len, y: dx / len };
  const size = panel.chip;
  const at = (p: number, bow: number): Point => ({ x: a.x + dx * p + n.x * bow * Math.sin(Math.PI * p), y: a.y + dy * p + n.y * bow * Math.sin(Math.PI * p) });
  const clear = (bow: number): boolean => {
    for (let i = 1; i < 10; i++) {
      const c = at(i / 10, bow);
      const box = { x: c.x - size.w / 2, y: c.y - size.h / 2, width: size.w, height: size.h };
      if (rests.some((rest) => hits(box, rest))) return false;
    }
    return true;
  };
  const base = size.w * 0.9;
  let chosen = 0;
  for (const bow of [0, base, -base, 2 * base, -2 * base]) {
    if (clear(bow)) {
      chosen = bow;
      break;
    }
  }
  return at(draw.p, chosen);
}
