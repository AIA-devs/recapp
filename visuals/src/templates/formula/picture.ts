import type { ObjectFrame } from "../../core/object-frames.js";
import { MARKS, type Mark } from "../../core/schema.js";
import type { Cover, Rect } from "../../core/template.js";
import { BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { markGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity, setText } from "../../render/svg.js";
import type { ViewEnv } from "../../core/template.js";
import type { FormulaGeo, LineGeo, Piece, TermGeo } from "./layout.js";
import type { PutFrame, StrikeFrame } from "./progress.js";

export interface PaintFrame {
  objects: ReadonlyMap<string, ObjectFrame>;
  parts: ReadonlyMap<string, number>;
  puts: ReadonlyMap<string, PutFrame>;
  strikes: ReadonlyMap<string, StrikeFrame>;
  opacity: number;
}

const OUTLINE_GROW = 2;
const GLYPH_SCALE = 0.8;
const GLYPH_RADIUS = GLYPH_SCALE * GLYPH_HALF.mark().w;

function markClass(base: string, mark: Mark | null): string {
  return mark ? `${base} rv-m-${mark}` : base;
}

function opacityOf(frame: ObjectFrame | undefined, dim = frame?.dim ?? 0): number {
  return frame ? frame.visible * dimOpacity({ visible: frame.visible, dim }) : 1;
}

function pieceClass(piece: Piece): string {
  if (piece.kind === "text") return `rv-fm-t rv-fm-${piece.size}${piece.italic ? " rv-fm-i" : ""}${piece.bold ? " rv-fm-b" : ""}${piece.on ? " rv-fm-on" : ""}`;
  if (piece.kind === "bar") return `rv-fm-fraction${piece.on ? " rv-fm-line-on" : ""}`;
  if (piece.kind === "paren") return `rv-fm-paren${piece.on ? " rv-fm-line-on" : ""}`;
  return "rv-fm-result";
}

function parenPath(piece: Extract<Piece, { kind: "paren" }>): string {
  const mid = (piece.y0 + piece.y1) / 2;
  if (piece.side === "left") return `M${round(piece.x + 5)} ${round(piece.y0)}Q${round(piece.x - 0.5)} ${round(mid)} ${round(piece.x + 5)} ${round(piece.y1)}`;
  return `M${round(piece.x + 1.5)} ${round(piece.y0)}Q${round(piece.x + 7)} ${round(mid)} ${round(piece.x + 1.5)} ${round(piece.y1)}`;
}

function lookWeight(put: PutFrame | undefined, key: string): number {
  if (!put) return key === "symbol" ? 1 : 0;
  const name = (value: string | null): string => (value === null ? "symbol" : `v:${value}`);
  const from = name(put.from);
  const to = name(put.to);
  if (from === to) return to === key ? 1 : 0;
  return (from === key ? 1 - put.p : 0) + (to === key ? put.p : 0);
}

interface Drawn {
  piece: Piece;
  el: SVGElement;
}

class TermDecor {
  readonly root: SVGGElement;
  private readonly strokes: { halo: SVGLineElement; ink: SVGLineElement };
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly through: SVGLineElement;
  private readonly rings: RingSet;
  private readonly ringRoot: SVGGElement;
  private readonly glyph: GlyphSlot<Mark>;
  private shown = 0;

  constructor(doc: Document, parent: Element, ringParent: Element, readonly geo: TermGeo) {
    const box = geo.rect;
    this.root = make(doc, "g", { class: "rv-fm-term", "data-id": geo.id }, parent);
    this.ringRoot = make(doc, "g", {}, ringParent);
    this.rings = new RingSet(doc, this.ringRoot);
    const outline = rectPath(box.x - OUTLINE_GROW, box.y - OUTLINE_GROW, box.width + 2 * OUTLINE_GROW, box.height + 2 * OUTLINE_GROW, 5);
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "path", { class: "rv-outline", d: outline }, this.root), mark: undefined });
    this.through = make(doc, "line", { class: "rv-strike rv-fm-removed", x1: box.x, x2: box.x + box.width, y1: box.y + box.height / 2, y2: box.y + box.height / 2 }, this.root);
    this.strokes = {
      halo: make(doc, "line", { class: "rv-fm-stroke-halo" }, this.root),
      ink: make(doc, "line", { class: "rv-fm-stroke" }, this.root),
    };
    this.glyph = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const cover = this.glyph.cover(GLYPH_HALF.mark, 0, 0);
    return cover ? [cover] : [];
  }

  removed(f: ObjectFrame | undefined): number {
    return f ? weight(f.mark, "removed") : 0;
  }

  draw(f: ObjectFrame | undefined, strike: StrikeFrame | undefined, fade: number): void {
    const opacity = opacityOf(f) * fade;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.ringRoot, f ? f.visible * fade : 0);
    if (opacity <= 0 || !f) return;
    const box = this.geo.rect;
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", markClass("rv-outline", mark));
      }
      setOpacity(outline.el, mark === null ? 0 : share);
    });
    setOpacity(this.through, weight(f.mark, "removed"));
    this.glyph.draw(f.mark, { x: box.x - OUTLINE_GROW, y: box.y + box.height + OUTLINE_GROW, scale: GLYPH_SCALE }, 0);
    const k = strike?.length ?? 0;
    const shownStroke = k > 0 && (strike?.opacity ?? 0) > 0;
    for (const el of [this.strokes.halo, this.strokes.ink]) {
      setOpacity(el, shownStroke ? (strike?.opacity ?? 0) : 0);
      if (!shownStroke) continue;
      setAttr(el, "x1", box.x);
      setAttr(el, "y1", box.y + box.height);
      setAttr(el, "x2", box.x + box.width * k);
      setAttr(el, "y2", box.y + box.height - box.height * k);
    }
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(box.x - grow, box.y - grow, box.width + 2 * grow, box.height + 2 * grow, 5 + grow) }));
  }
}

class LineDecor {
  readonly root: SVGGElement;
  private readonly labels: SVGTextElement[];
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[] = [];
  private readonly glyph: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly rings: RingSet;
  private readonly ringRoot: SVGGElement;
  private shown = 0;

  constructor(doc: Document, parent: Element, ringParent: Element, readonly geo: LineGeo, env: ViewEnv) {
    this.root = make(doc, "g", { class: "rv-fm-line", "data-id": geo.id }, parent);
    this.ringRoot = make(doc, "g", {}, ringParent);
    this.rings = new RingSet(doc, this.ringRoot);
    this.labels = [0, 1].map(() => make(doc, "text", { class: "rv-fm-label", x: geo.label?.x ?? 0, y: geo.baseline }, this.root));
    const x = geo.bar.x + GLYPH_RADIUS;
    for (let i = 0; i < 2; i++) this.bars.push({ el: make(doc, "line", { class: "rv-fm-linebar", x1: x, x2: x, y1: geo.top + 1, y2: geo.top + geo.height - 1 }, this.root), mark: undefined });
    this.glyph = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.glyph.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, fade: number): void {
    const opacity = opacityOf(f) * fade;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.ringRoot, f ? f.visible * fade : 0);
    if (opacity <= 0 || !f) return;
    const geo = this.geo;
    pair(f.label).forEach(([value, share], i) => {
      const el = this.labels[i];
      if (!el) return;
      setText(el, value ?? "");
      setOpacity(el, value === null ? 0 : share);
    });
    pair(f.mark).forEach(([mark, share], i) => {
      const bar = this.bars[i];
      if (!bar) return;
      if (bar.mark !== mark) {
        bar.mark = mark;
        setAttr(bar.el, "class", markClass("rv-fm-linebar", mark));
      }
      setOpacity(bar.el, mark === null ? 0 : share);
    });
    this.glyph.draw(f.mark, { x: geo.bar.x + GLYPH_RADIUS, y: geo.top + geo.height / 2, scale: GLYPH_SCALE }, 0);
    this.badge.draw(f.badge, { x: geo.badge.x, y: geo.badge.y, scale: 1, align: "end" });
    const r = geo.rect;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 6 + grow) }));
  }
}

export class FormulaPicture {
  readonly root: SVGGElement;
  private readonly drawn: Drawn[] = [];
  private readonly terms = new Map<string, TermDecor>();
  private readonly lines = new Map<string, LineDecor>();

  constructor(
    doc: Document,
    parent: Element,
    readonly geo: FormulaGeo,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-fm" }, parent);
    const back = make(doc, "g", {}, this.root);
    const front = make(doc, "g", {}, this.root);
    const over = make(doc, "g", {}, this.root);
    const rings = make(doc, "g", {}, this.root);
    for (const line of geo.lines.values()) this.lines.set(line.id, new LineDecor(doc, back, rings, line, env));
    for (const piece of geo.pieces) {
      const el = this.build(doc, piece, piece.kind === "box" ? back : front);
      this.drawn.push({ piece, el });
    }
    for (const term of geo.terms.values()) this.terms.set(term.id, new TermDecor(doc, over, rings, term));
  }

  private build(doc: Document, piece: Piece, parent: Element): SVGElement {
    const cls = pieceClass(piece);
    switch (piece.kind) {
      case "text": {
        const el = make(doc, "text", { class: cls, x: piece.x, y: piece.y, "text-anchor": piece.anchor }, parent);
        el.textContent = piece.text;
        return el;
      }
      case "bar":
        return make(doc, "line", { class: cls, x1: piece.x1, x2: piece.x2, y1: piece.y, y2: piece.y }, parent);
      case "paren":
        return make(doc, "path", { class: cls, d: parenPath(piece) }, parent);
      case "box":
        return make(doc, "rect", { class: cls, x: piece.rect.x, y: piece.rect.y, width: piece.rect.width, height: piece.rect.height, rx: 6 }, parent);
    }
  }

  lineRect(id: string): Rect | undefined {
    return this.geo.lines.get(id)?.rect;
  }

  termRect(id: string): Rect | undefined {
    const term = this.geo.terms.get(id);
    return term?.rect;
  }

  covers(): Cover[] {
    const out: Cover[] = [];
    for (const view of this.lines.values()) out.push(...view.covers());
    for (const view of this.terms.values()) out.push(...view.covers());
    return out;
  }

  draw(frame: PaintFrame): void {
    const fade = frame.opacity;
    for (const [id, view] of this.lines) view.draw(frame.objects.get(id), fade);
    for (const [id, view] of this.terms) view.draw(frame.objects.get(id), frame.strikes.get(id), fade);
    for (const { piece, el } of this.drawn) {
      let opacity = opacityOf(frame.objects.get(piece.owner), piece.kind === "box" ? undefined : frame.parts.get(piece.owner)) * fade;
      if (piece.kind === "text" && piece.look) opacity *= lookWeight(frame.puts.get(piece.look.symbol), piece.look.key);
      setOpacity(el, opacity);
      if (piece.kind !== "text" || opacity <= 0) continue;
      const removed = this.terms.get(piece.owner)?.removed(frame.objects.get(piece.owner)) ?? 0;
      setAttr(el, "style", removed > 0 ? `fill: color-mix(in srgb, var(--rv-text-3) ${round(removed * 100)}%, var(--rv-text))` : null);
    }
  }

  size(): { width: number; height: number } {
    return { width: this.geo.width, height: this.geo.height };
  }
}
