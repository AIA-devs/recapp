import type { Tween } from "../../core/frame.js";
import { LINE_STATUSES, MARKS, type Mark, type Status } from "../../core/schema.js";
import type { Cover, Rect, ViewEnv } from "../../core/template.js";
import { Polyline, type Cubic, type Point } from "../../layout/geometry.js";
import { dimOpacity, GLYPH_HALF, GlyphSlot, pair, weight } from "../../render/facts.js";
import { markGlyph, openSign, statusGlyph } from "../../render/glyphs.js";
import { ARROW, LINE } from "../../render/line.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { ObjectFrame } from "./frame.js";
import { S, STYLE, type EdgeGeo } from "./layout.js";
import { countText } from "./sizes.js";

const BUNDLE = 3;

function pathOf(segments: readonly Cubic[]): string {
  let d = "";
  segments.forEach((s, i) => {
    if (i === 0) d += `M${round(s[0].x)} ${round(s[0].y)}`;
    d += `C${round(s[1].x)} ${round(s[1].y)} ${round(s[2].x)} ${round(s[2].y)} ${round(s[3].x)} ${round(s[3].y)}`;
  });
  return d;
}

function offsetPath(points: readonly Point[], by: number): string {
  let d = "";
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)] as Point;
    const b = points[Math.min(points.length - 1, i + 1)] as Point;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    d += `${i === 0 ? "M" : "L"}${round(p.x + n.x * by)} ${round(p.y + n.y * by)}`;
  });
  return d;
}

function trimmed(geo: EdgeGeo, directed: boolean): { segments: Cubic[]; arrow: string } {
  const segments = geo.segments.map((s) => [...s] as Cubic);
  const last = segments[segments.length - 1];
  if (!directed || !last) return { segments, arrow: "" };
  const dir = geo.endDirection;
  last[3] = { x: last[3].x - dir.x * ARROW.length, y: last[3].y - dir.y * ARROW.length };
  last[2] = { x: last[2].x - dir.x * ARROW.length * 0.5, y: last[2].y - dir.y * ARROW.length * 0.5 };
  const tip = geo.end;
  const back = { x: tip.x - dir.x * (ARROW.length + ARROW.back), y: tip.y - dir.y * (ARROW.length + ARROW.back) };
  const perp = { x: -dir.y, y: dir.x };
  const arrow = `M${round(tip.x)} ${round(tip.y)}L${round(back.x + perp.x * ARROW.half)} ${round(back.y + perp.y * ARROW.half)}L${round(back.x - perp.x * ARROW.half)} ${round(back.y - perp.y * ARROW.half)}Z`;
  return { segments, arrow };
}

export interface EdgePaint {
  frame: ObjectFrame;
  visible: number;
  failure: Tween<string | null>;
  label: Tween<string | null>;
}

export class EdgeView {
  readonly root: SVGGElement;
  readonly poly: Polyline;
  private readonly ringLayer: SVGGElement;
  private readonly rings: SVGPathElement[] = [];
  private readonly layers: { group: SVGGElement; strokes: SVGPathElement[]; arrow: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly plate: SVGRectElement | null;
  private readonly labelBlocks: TextBlock[] = [];
  private readonly countBlock: TextBlock | null = null;
  private readonly weightBlock: TextBlock | null = null;
  private readonly failPlate: SVGRectElement | null;
  private readonly failText: TextBlock | null;
  private readonly cross: SVGGElement;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly sign: SVGGElement | null;
  private readonly d: string;
  private shown = 0;

  constructor(
    private readonly doc: Document,
    parent: Element,
    readonly geo: EdgeGeo,
    directed: boolean,
    count: number,
    weightText: string | null,
    labelWidth: number,
    holder: boolean,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-edge rv-gw-edge", "data-id": geo.id }, parent);
    this.poly = new Polyline(geo.poly);
    const { segments, arrow } = trimmed(geo, directed);
    this.d = pathOf(geo.segments);
    this.ringLayer = make(doc, "g", {}, this.root);
    for (let i = 0; i < 2; i++) {
      const group = make(doc, "g", {}, this.root);
      const strokes: SVGPathElement[] = [];
      if (count > 1) {
        const points = this.poly.points;
        strokes.push(make(doc, "path", { class: "rv-edge-line rv-s-sync", d: offsetPath(points, -BUNDLE / 2) }, group), make(doc, "path", { class: "rv-edge-line rv-s-sync", d: offsetPath(points, BUNDLE / 2) }, group));
      } else strokes.push(make(doc, "path", { class: "rv-edge-line rv-s-sync", d: pathOf(segments) }, group));
      const head = make(doc, "path", { class: "rv-arrow", d: arrow }, group);
      this.layers.push({ group, strokes, arrow: head, mark: undefined });
    }
    const label = geo.label;
    const pad = 0.6 * S;
    if (label) {
      this.plate = make(doc, "rect", { class: "rv-gw-plate", x: label.x, y: label.y, width: label.width, height: label.height, rx: 6 }, this.root);
      const y = label.y + (label.height - STYLE.edge.line) / 2;
      this.labelBlocks.push(new TextBlock(doc, this.root, "rv-edge-label", STYLE.edge, env.measure), new TextBlock(doc, this.root, "rv-edge-label", STYLE.edge, env.measure));
      let x = label.x + pad + (labelWidth > 0 ? labelWidth + 0.55 * S : 0);
      if (count > 1) {
        const text = countText(count);
        this.countBlock = new TextBlock(doc, this.root, "rv-gw-count", STYLE.edge, env.measure);
        this.countBlock.set(text, { x, y, anchor: "start", width: label.width, line: STYLE.edge.line });
        x += env.measure.width(text, STYLE.edge) + 0.55 * S;
      }
      if (weightText !== null) {
        this.weightBlock = new TextBlock(doc, this.root, "rv-gw-weight", STYLE.edge, env.measure);
        this.weightBlock.set(weightText, { x, y, anchor: "start", width: label.width, line: STYLE.edge.line });
      }
      for (const block of this.labelBlocks) block.set(null, { x: label.x + pad, y, anchor: "start", width: Math.max(1, labelWidth + 2), line: STYLE.edge.line });
    } else this.plate = null;
    const fail = geo.failure;
    if (fail) {
      this.failPlate = make(doc, "rect", { class: "rv-gw-plate", x: fail.x, y: fail.y, width: fail.width, height: fail.height, rx: 6 }, this.root);
      this.failText = new TextBlock(doc, this.root, "rv-gw-failure", STYLE.failure, env.measure);
      this.failText.set(null, { x: fail.x + pad, y: fail.y + (fail.height - STYLE.failure.line) / 2, anchor: "start", width: fail.width, line: STYLE.failure.line });
    } else {
      this.failPlate = null;
      this.failText = null;
    }
    this.cross = make(doc, "g", { transform: translate(geo.mid.x, geo.mid.y, LINE.glyphScale) }, this.root);
    this.cross.appendChild(statusGlyph(doc, "error").element);
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.status = new GlyphSlot<Status>(doc, this.root, LINE_STATUSES, (d, key) => (key === "off" ? statusGlyph(d, "off") : null));
    this.sign = holder ? make(doc, "g", {}, this.root) : null;
    if (this.sign) {
      this.sign.appendChild(openSign(doc));
      const r = label ?? { x: geo.mid.x, y: geo.mid.y, width: 0, height: 0 };
      setAttr(this.sign, "transform", translate(r.x + r.width + 2, r.y + r.height / 2, 0.9));
    }
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const out: (Cover | null)[] = [this.status.cover(GLYPH_HALF.status), this.mark.cover(GLYPH_HALF.mark)];
    return out.filter((cover): cover is Cover => cover !== null);
  }

  draw(paint: EdgePaint): void {
    const f = paint.frame;
    const opacity = paint.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const off = weight(f.status, "off");
    const removed = weight(f.mark, "removed");
    pair(f.mark).forEach(([mark, share], i) => {
      const layer = this.layers[i];
      if (!layer) return;
      if (layer.mark !== mark) {
        layer.mark = mark;
        for (const stroke of layer.strokes) setAttr(stroke, "class", `rv-edge-line rv-s-sync${mark ? ` rv-m-${mark}` : ""}`);
        setAttr(layer.arrow, "class", `rv-arrow${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(layer.group, share * (1 - 0.5 * off));
    });
    const label = this.geo.label;
    if (label && this.plate) {
      const y = label.y + (label.height - STYLE.edge.line) / 2;
      pair(paint.label).forEach(([value, share], i) => {
        const block = this.labelBlocks[i];
        if (!block) return;
        block.set(value, { x: label.x + 0.6 * S, y, anchor: "start", width: Math.max(1, label.width), line: STYLE.edge.line });
        block.opacity(value === null ? 0 : share);
        block.strike(removed);
      });
      const hasText = this.labelBlocks.length > 0;
      setOpacity(this.plate, hasText ? 1 : 0);
    }
    const failure = paint.failure;
    const failureShown = (failure.from !== null ? 1 - failure.p : 0) + (failure.to !== null ? failure.p : 0);
    setOpacity(this.cross, failureShown > 0 ? Math.min(1, (failure.from !== null && failure.to !== null ? 1 : failureShown)) : 0);
    if (this.failText && this.failPlate) {
      const fail = this.geo.failure as Rect;
      const text = failure.p >= 1 || failure.from === null ? failure.to : failure.from;
      this.failText.set(text, { x: fail.x + 0.6 * S, y: fail.y + (fail.height - STYLE.failure.line) / 2, anchor: "start", width: fail.width, line: STYLE.failure.line });
      this.failText.opacity(failureShown);
      setOpacity(this.failPlate, failureShown);
    }
    const at = label ?? { x: this.geo.mid.x - 3, y: this.geo.mid.y - 3, width: 0, height: 0 };
    this.mark.draw(f.mark, { x: label ? at.x - 3 : this.geo.mid.x - 10, y: label ? at.y + at.height / 2 : this.geo.mid.y, scale: LINE.glyphScale }, 0);
    this.status.draw(f.status, { x: this.geo.mid.x, y: this.geo.mid.y, scale: LINE.glyphScale }, 0);
    if (this.sign) setOpacity(this.sign, 1);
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

export class GhostView {
  readonly root: SVGGElement;
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];

  constructor(doc: Document, parent: Element, readonly rect: Rect, id: string, env: ViewEnv) {
    this.root = make(doc, "g", { class: "rv-gw-ghost", "data-id": id }, parent);
    make(doc, "rect", { class: "rv-gw-ghost-box", x: rect.x, y: rect.y, width: rect.width, height: rect.height, rx: 8 }, this.root);
    const word = new TextBlock(doc, this.root, "rv-gw-ghost-word", STYLE.ghostWord, env.measure);
    word.set("otherwise", { x: rect.x + rect.width / 2, y: rect.y + 5, anchor: "middle", width: rect.width, line: STYLE.ghostWord.line });
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-gw-ghost-label", STYLE.ghost, env.measure));
    this.subs = [0, 1].map(() => new TextBlock(doc, this.root, "rv-gw-ghost-label", STYLE.ghost, env.measure));
  }

  draw(f: ObjectFrame): void {
    const opacity = f.visible * dimOpacity(f);
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const r = this.rect;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      block?.set(value, { x: r.x + r.width / 2, y: r.y + 5 + STYLE.ghostWord.line, anchor: "middle", width: r.width - 8, line: STYLE.ghost.line });
      block?.opacity(value === null ? 0 : share);
    });
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      block?.set(value, { x: r.x + r.width / 2, y: r.y + 5 + STYLE.ghostWord.line + STYLE.ghost.line, anchor: "middle", width: r.width - 8, line: STYLE.ghost.line });
      block?.opacity(value === null ? 0 : share);
    });
  }
}
