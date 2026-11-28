import { MARKS, LINE_STATUSES, type Mark, type Status } from "../core/schema.js";
import type { ObjectFrame } from "../core/object-frames.js";
import type { Cover, Rect, ViewEnv } from "../core/template.js";
import { mix } from "../core/frame.js";
import { Polyline, sampleCubics, type Cubic, type Point } from "../layout/geometry.js";
import { TEXT } from "./fonts.js";
import { chevron, markGlyph, statusGlyph } from "./glyphs.js";
import { dimOpacity, GLYPH_HALF, GlyphSlot, pair, weight } from "./facts.js";
import { make, round, setAttr, setOpacity } from "./svg.js";
import { TextBlock } from "./text.js";

export const ARROW = { length: 8, half: 4.6, back: 1 } as const;

export const LINE = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20,
} as const;

export interface LineRoute {
  segments: Cubic[];
  mid: Point;
  axis: "horizontal" | "vertical";
  label: Rect | null;
  labelAside: Rect | null;
  end: Point;
  endDirection: Point;
  start: Point;
}

export interface LineGeometry {
  samples: Point[];
  line: string;
  arrow: string;
  mid: Point;
  angle: number;
  quarter: Point;
}

export function shiftRoute(route: LineRoute, dx: number, dy: number): LineRoute {
  const p = (q: Point): Point => ({ x: q.x + dx, y: q.y + dy });
  const r = (q: Rect | null): Rect | null => (q ? { ...q, x: q.x + dx, y: q.y + dy } : null);
  return {
    segments: route.segments.map((s) => s.map(p) as Cubic),
    mid: p(route.mid),
    axis: route.axis,
    label: r(route.label),
    labelAside: r(route.labelAside),
    end: p(route.end),
    endDirection: route.endDirection,
    start: p(route.start),
  };
}

function lineGeometry(route: LineRoute): LineGeometry {
  const segments = route.segments.map((s) => [...s] as Cubic);
  const last = segments[segments.length - 1];
  const dir = route.endDirection;
  if (last) {
    last[3] = { x: last[3].x - dir.x * ARROW.length, y: last[3].y - dir.y * ARROW.length };
    last[2] = { x: last[2].x - dir.x * ARROW.length * 0.5, y: last[2].y - dir.y * ARROW.length * 0.5 };
  }
  let line = "";
  segments.forEach((s, i) => {
    if (i === 0) line += `M${round(s[0].x)} ${round(s[0].y)}`;
    line += `C${round(s[1].x)} ${round(s[1].y)} ${round(s[2].x)} ${round(s[2].y)} ${round(s[3].x)} ${round(s[3].y)}`;
  });
  const tip = route.end;
  const back = { x: tip.x - dir.x * (ARROW.length + ARROW.back), y: tip.y - dir.y * (ARROW.length + ARROW.back) };
  const perp = { x: -dir.y, y: dir.x };
  const arrow = `M${round(tip.x)} ${round(tip.y)}L${round(back.x + perp.x * ARROW.half)} ${round(back.y + perp.y * ARROW.half)}L${round(back.x - perp.x * ARROW.half)} ${round(back.y - perp.y * ARROW.half)}Z`;
  const samples = sampleCubics(route.segments, LINE.samples);
  let best = 0;
  let bestDistance = Infinity;
  samples.forEach((p, i) => {
    const d = Math.hypot(p.x - route.mid.x, p.y - route.mid.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  });
  const a = samples[Math.max(0, best - 1)] ?? route.mid;
  const b = samples[Math.min(samples.length - 1, best + 1)] ?? route.mid;
  const poly = new Polyline(samples);
  return { samples, line, arrow, mid: route.mid, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, quarter: poly.at(0.25).point };
}

export class LineView {
  readonly root: SVGGElement;
  readonly geometry: LineGeometry;
  readonly extra: SVGGElement;
  private readonly highlight: SVGPathElement;
  private readonly ringLayer: SVGGElement;
  private readonly rings: SVGPathElement[] = [];
  private readonly lines: { line: SVGPathElement; arrow: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly labels: TextBlock[];
  private shown = 0;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;

  constructor(
    private readonly doc: Document,
    parent: Element,
    readonly id: string,
    readonly route: LineRoute,
    private readonly style: string,
    private readonly labelBox: { markRoom: number; textWidth: number } | undefined,
    env: ViewEnv,
    cls = "rv-edge",
  ) {
    this.geometry = lineGeometry(route);
    this.root = make(doc, "g", { class: cls, "data-id": id }, parent);
    this.highlight = make(doc, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root);
    this.ringLayer = make(doc, "g", {}, this.root);
    for (let i = 0; i < 2; i++) {
      this.lines.push({
        line: make(doc, "path", { class: `rv-edge-line rv-s-${style}`, d: this.geometry.line }, this.root),
        arrow: make(doc, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: undefined,
      });
    }
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-edge-label", TEXT.edgeLabel, env.measure));
    this.extra = make(doc, "g", {}, this.root);
    this.mark = new GlyphSlot<Mark>(doc, this.root, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
    this.status = new GlyphSlot<Status>(doc, this.root, LINE_STATUSES, (d, key) => {
      if (key === "active") return { element: chevron(d), dots: [] };
      if (key === "error" || key === "off") return statusGlyph(d, key);
      return null;
    });
  }

  labelRect(status: Status | number | undefined): Rect | null {
    const route = this.route;
    if (!route.label || !route.labelAside) return null;
    const aside = typeof status === "number" ? status : status === undefined || status === "idle" ? 0 : 1;
    return {
      x: mix(route.label.x, route.labelAside.x, aside),
      y: mix(route.label.y, route.labelAside.y, aside),
      width: route.label.width,
      height: route.label.height,
    };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const out: Cover[] = [];
    const status = this.status.cover((key) => (key === "active" ? { w: 7.5, h: 7.5 } : key === "idle" ? null : GLYPH_HALF.status(key)));
    const mark = this.mark.cover(GLYPH_HALF.mark);
    if (status) out.push(status);
    if (mark) out.push(mark);
    return out;
  }

  draw(frame: ObjectFrame, highlight: number, amount = 1): void {
    const opacity = frame.visible * dimOpacity(frame) * amount;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    setOpacity(this.highlight, highlight);
    const active = weight(frame.status, "active");
    pair(frame.mark).forEach(([mark, share], i) => {
      const entry = this.lines[i];
      if (!entry) return;
      if (entry.mark !== mark) {
        entry.mark = mark;
        setAttr(entry.line, "class", `rv-edge-line rv-s-${this.style}${mark ? ` rv-m-${mark}` : ""}`);
        setAttr(entry.arrow, "class", `rv-arrow${mark ? ` rv-m-${mark}` : ""}`);
      }
      setAttr(entry.line, "style", active > 0 ? `stroke-width: ${round((this.style === "data" ? LINE.dataWidth : LINE.width) + LINE.activeExtra * active)}px` : null);
      setOpacity(entry.line, share);
      setOpacity(entry.arrow, share);
    });
    const removed = weight(frame.mark, "removed");
    const rect = this.labelRect(1 - weight(frame.status, "idle"));
    const markRoom = this.labelBox?.markRoom ?? 0;
    pair(frame.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      if (!rect) {
        block.opacity(0);
        return;
      }
      const centred = this.route.axis === "horizontal";
      const textWidth = this.labelBox?.textWidth ?? rect.width;
      const x = centred ? rect.x + markRoom + (rect.width - markRoom - textWidth) / 2 : rect.x + markRoom;
      block.set(value, { x, y: rect.y, anchor: "start", width: textWidth + 1, line: TEXT.edgeLabel.line });
      block.opacity(share);
      block.strike(removed);
    });
    const markAt = rect ? { x: rect.x + LINE.markInset, y: rect.y + TEXT.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(frame.mark, { x: markAt.x, y: markAt.y, scale: rect ? LINE.glyphScale : 1 }, 0);
    const mid = this.geometry.mid;
    this.status.draw(frame.status, { x: mid.x, y: mid.y, scale: LINE.glyphScale, rotate: frame.status.to === "active" || frame.status.from === "active" ? this.geometry.angle : 0 }, 0);
    while (this.rings.length < frame.pulses.length) this.rings.push(make(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const halo = LINE.halo;
    this.rings.forEach((ring, i) => {
      const pulse = frame.pulses[i];
      if (!pulse) {
        setOpacity(ring, 0);
        return;
      }
      setAttr(ring, "style", `stroke-width: ${round(pulse.still ? halo.still : halo.start + halo.grow * pulse.phase)}px`);
      setOpacity(ring, (pulse.still ? halo.alphaStill : halo.alpha * (1 - pulse.phase)) * pulse.opacity);
    });
  }
}
