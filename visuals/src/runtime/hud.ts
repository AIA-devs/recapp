import type { CalloutFrame, TitleFrame } from "../core/frame.js";
import type { CalloutSide, Measure, Obstacles, Rect } from "../core/template.js";
import { overlapArea, segmentHitsRect } from "../layout/geometry.js";
import { TEXT } from "../render/fonts.js";
import { wrap } from "../render/measure.js";
import { HUD, titleWidth } from "../render/hud-layout.js";

export { HUD, titleHeight, titleWidth } from "../render/hud-layout.js";
import { make, setAttr, setOpacity } from "../render/svg.js";
import { TextBlock } from "../render/text.js";

const PLACE = {
  rings: [0, 22, 52, 96, 150],
  angles: [90, 270, 0, 180, 45, 135, 315, 225, 60, 120, 300, 240, 30, 150, 330, 210],
  grid: 32,
  gridCells: 24,
  gridMin: 8,
  order: 2,
  forbid: 1e12,
  cover: 1e8,
  object: 5e6,
  area: 1e3,
  leaderText: 1e6,
  line: 900,
  length: 2,
  narrower: [176, 132, 100],
  sided: [80, 64],
  narrowCost: 2000,
  bigShare: 0.25,
} as const;

const CLIP = 6000;

export interface PlacedNote {
  bubble: Rect;
  leader: [number, number, number, number];
}

interface TitleView {
  root: SVGGElement;
  rule: SVGRectElement;
  text: TextBlock;
}

interface NoteView {
  root: SVGGElement;
  box: SVGRectElement;
  leader: SVGLineElement;
  dot: SVGCircleElement;
  text: TextBlock;
  size: { width: number; height: number } | null;
  value: string;
  clip: { id: string; rect: SVGRectElement } | null;
}

export interface Placement {
  dx: number;
  dy: number;
  width: number;
  height: number;
  /** The width the text was wrapped to. */
  wrap: number;
}

export class Hud {
  readonly root: SVGGElement;
  private readonly titles = new Map<string, TitleView>();
  private readonly notes = new Map<string, NoteView>();
  private readonly titleLayer: SVGGElement;
  private readonly noteLayer: SVGGElement;
  private chip: SVGGElement | null = null;
  private clips = 0;

  constructor(
    private readonly doc: Document,
    parent: Element,
    private readonly measure: Measure,
    private readonly prefix: string = "rv",
  ) {
    this.root = make(doc, "g", { class: "rv-hud" }, parent);
    this.noteLayer = make(doc, "g", {}, this.root);
    this.titleLayer = make(doc, "g", {}, this.root);
  }

  drawTitles(frames: readonly TitleFrame[], viewportWidth: number): void {
    const used = new Set<string>();
    const width = titleWidth(viewportWidth);
    for (const frame of frames) {
      used.add(frame.key);
      let view = this.titles.get(frame.key);
      if (!view) {
        const root = make(this.doc, "g", {}, this.titleLayer);
        const rule = make(this.doc, "rect", { class: "rv-title-rule", x: HUD.titleX, y: HUD.titleY + 2, width: 3, rx: 1.5 }, root);
        view = { root, rule, text: new TextBlock(this.doc, root, "rv-title-text", TEXT.title, this.measure) };
        this.titles.set(frame.key, view);
      }
      view.text.set(frame.text, { x: HUD.titleX + 13, y: HUD.titleY, anchor: "start", width, line: TEXT.title.line });
      setAttr(view.rule, "height", Math.max(1, view.text.lineCount()) * TEXT.title.line - 4);
      setOpacity(view.root, frame.opacity);
    }
    for (const [key, view] of this.titles) {
      if (used.has(key)) continue;
      view.root.remove();
      this.titles.delete(key);
    }
  }

  drawExample(show: boolean, viewportWidth: number): void {
    if (!show) {
      this.chip?.remove();
      this.chip = null;
      return;
    }
    const width = Math.ceil(this.measure.width("example", TEXT.badge)) + 16;
    if (!this.chip) {
      const root = make(this.doc, "g", { class: "rv-example-chip" }, this.root);
      make(this.doc, "rect", { class: "rv-example-box", height: 19, y: 0, rx: 9.5 }, root);
      const text = make(this.doc, "text", { class: "rv-example-text", "text-anchor": "middle", y: 9.5 + 0.31 * TEXT.badge.size }, root);
      text.textContent = "example";
      this.chip = root;
    }
    const box = this.chip.firstChild as SVGRectElement;
    setAttr(box, "width", width);
    setAttr(this.chip.lastChild as SVGTextElement, "x", width / 2);
    setAttr(this.chip, "transform", `translate(${String(Math.round(viewportWidth - HUD.titleX - width))} ${String(HUD.titleY - 1)})`);
  }

  noteSize(text: string, wrapWidth: number = HUD.noteMax): { width: number; height: number; lines: string[] } {
    const lines = wrap(text, TEXT.callout, wrapWidth, this.measure);
    let widest = 0;
    for (const line of lines) widest = Math.max(widest, this.measure.width(line, TEXT.callout));
    return { width: Math.ceil(widest) + 2 * HUD.notePadX, height: lines.length * TEXT.callout.line + 2 * HUD.notePadY, lines };
  }

  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(text: string, anchor: Rect, obstacles: Obstacles, placed: readonly PlacedNote[], bounds: Rect, focused: readonly Rect[] = [], fixed?: { width: number; height: number }, side: CalloutSide | null = null): Placement {
    const big = PLACE.bigShare * bounds.width * bounds.height;
    const avoid = focused.filter((r) => r.width * r.height <= big);
    const widths = fixed ? [HUD.noteMax] : [HUD.noteMax, ...PLACE.narrower.filter((w) => w < HUD.noteMax)];
    const search = (only: CalloutSide | null, enough: number): { score: number; placement: Placement } | null => {
      let best: { score: number; placement: Placement } | null = null;
      (only !== null && !fixed ? [...widths, ...PLACE.sided] : widths).forEach((wrapWidth, k) => {
        if (best && best.score < enough) return;
        const found = this.placeWrapped(text, wrapWidth, anchor, obstacles, placed, bounds, avoid, fixed, only);
        if (!Number.isFinite(found.score)) return;
        const score = found.score + k * PLACE.narrowCost;
        if (!best || score < best.score) best = { score, placement: found.placement };
      });
      return best;
    };
    const sided = side !== null ? search(side, PLACE.leaderText) : null;
    const best = sided ?? search(null, PLACE.cover);
    return best?.placement ?? { dx: 0, dy: 0, ...this.noteSize(text), wrap: HUD.noteMax };
  }

  private placeWrapped(text: string, wrapWidth: number, anchor: Rect, obstacles: Obstacles, placed: readonly PlacedNote[], bounds: Rect, avoid: readonly Rect[], fixed?: { width: number; height: number }, side: CalloutSide | null = null): { score: number; placement: Placement } {
    const size = fixed ?? this.noteSize(text, wrapWidth);
    const w = size.width;
    const h = size.height;
    const cx = anchor.x + anchor.width / 2;
    const cy = anchor.y + anchor.height / 2;
    const clampX = (x: number) => Math.max(bounds.x, Math.min(bounds.x + bounds.width - w, x));
    const clampY = (y: number) => Math.max(bounds.y, Math.min(bounds.y + bounds.height - h, y));
    const candidates: [number, number][] = [];
    for (const extra of PLACE.rings) {
      const gap = HUD.noteGap + extra;
      for (const angle of PLACE.angles) {
        const dx = Math.cos((angle * Math.PI) / 180);
        const dy = -Math.sin((angle * Math.PI) / 180);
        const scale = Math.min(
          Math.abs(dx) > 1e-6 ? (anchor.width / 2 + gap + w / 2) / Math.abs(dx) : Infinity,
          Math.abs(dy) > 1e-6 ? (anchor.height / 2 + gap + h / 2) / Math.abs(dy) : Infinity,
        );
        candidates.push([clampX(cx + dx * scale - w / 2), clampY(cy + dy * scale - h / 2)]);
      }
    }
    const grid = Math.min(PLACE.grid, Math.max(PLACE.gridMin, Math.round(Math.min(bounds.width, bounds.height) / PLACE.gridCells)));
    for (let y = bounds.y; y <= bounds.y + bounds.height - h; y += grid) {
      for (let x = bounds.x; x <= bounds.x + bounds.width - w; x += grid) candidates.push([x, y]);
    }
    const own = (o: Rect) => overlapArea(o, anchor) >= 0.5 * Math.min(o.width * o.height, anchor.width * anchor.height);
    const texts = obstacles.rects.filter((o) => !own(o));
    const segments: [number, number, number, number][] = [];
    for (const line of obstacles.lines) {
      for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i] as { x: number; y: number };
        const b = line[i + 1] as { x: number; y: number };
        segments.push([a.x, a.y, b.x, b.y]);
      }
    }
    let best: [number, number] = candidates[0] ?? [cx, cy];
    let bestScore = Infinity;
    candidates.forEach(([x, y], index) => {
      if (side === "left" && x + w > anchor.x - HUD.noteGap / 2) return;
      if (side === "right" && x < anchor.x + anchor.width + HUD.noteGap / 2) return;
      const rect = { x, y, width: w, height: h };
      const bx = Math.max(x, Math.min(cx, x + w));
      const by = Math.max(y, Math.min(cy, y + h));
      const ax = Math.max(anchor.x, Math.min(bx, anchor.x + anchor.width));
      const ay = Math.max(anchor.y, Math.min(by, anchor.y + anchor.height));
      let score = index * PLACE.order + Math.hypot(bx - ax, by - ay) * PLACE.length;
      if (overlapArea(rect, anchor) > 0) score += PLACE.forbid;
      for (const o of avoid) if (overlapArea(rect, o) > 0 || (overlapArea(o, anchor) === 0 && segmentHitsRect(bx, by, ax, ay, o))) score += PLACE.forbid;
      for (const other of placed) {
        if (score >= bestScore) return;
        if (overlapArea(rect, other.bubble) > 0) score += PLACE.forbid;
        if (segmentHitsRect(bx, by, ax, ay, other.bubble)) score += PLACE.forbid;
        const [x0, y0, x1, y1] = other.leader;
        if (segmentHitsRect(x0, y0, x1, y1, rect)) score += PLACE.forbid;
      }
      let covered = 0;
      let objects = 0;
      for (const o of texts) {
        if (score >= bestScore) return;
        const area = overlapArea(rect, o);
        if (area > 0) {
          covered += area;
          objects++;
        }
        if (segmentHitsRect(bx, by, ax, ay, o)) score += PLACE.leaderText;
      }
      if (covered > 0) score += PLACE.cover + objects * PLACE.object + covered * PLACE.area;
      for (const [x0, y0, x1, y1] of segments) {
        if (score >= bestScore) return;
        if (segmentHitsRect(x0, y0, x1, y1, rect)) score += PLACE.line;
      }
      if (score < bestScore) {
        bestScore = score;
        best = [x, y];
      }
    });
    return { score: bestScore, placement: { dx: best[0] - cx, dy: best[1] - cy, width: w, height: h, wrap: wrapWidth } };
  }

  leader(anchor: Rect, placement: Placement): [number, number, number, number] {
    const cx = anchor.x + anchor.width / 2;
    const cy = anchor.y + anchor.height / 2;
    const x = cx + placement.dx;
    const y = cy + placement.dy;
    const bx = Math.max(x, Math.min(cx, x + placement.width));
    const by = Math.max(y, Math.min(cy, y + placement.height));
    const ax = Math.max(anchor.x, Math.min(bx, anchor.x + anchor.width));
    const ay = Math.max(anchor.y, Math.min(by, anchor.y + anchor.height));
    return [bx, by, ax, ay];
  }

  drawNote(frame: CalloutFrame, anchor: Rect, placement: Placement, clipTop: number | null = null): Rect {
    let view = this.notes.get(frame.key);
    if (!view) {
      const root = make(this.doc, "g", { class: "rv-note" });
      let before: SVGGElement | null = null;
      for (const [key, known] of this.notes) if (noteOrder(key, frame.key) > 0 && (before === null || noteOrder(key, this.keyOf(before)) < 0)) before = known.root;
      this.noteLayer.insertBefore(root, before);
      const leader = make(this.doc, "line", { class: "rv-note-leader" }, root);
      const dot = make(this.doc, "circle", { class: "rv-note-dot", r: HUD.noteDot }, root);
      const box = make(this.doc, "rect", { class: "rv-note-box", rx: 8 }, root);
      view = { root, box, leader, dot, text: new TextBlock(this.doc, root, "rv-note-text", TEXT.callout, this.measure), size: null, value: "", clip: null };
      this.notes.set(frame.key, view);
    }
    const cx = anchor.x + anchor.width / 2;
    const cy = anchor.y + anchor.height / 2;
    const x = cx + placement.dx;
    const y = cy + placement.dy;
    setAttr(view.box, "x", x);
    setAttr(view.box, "y", y);
    setAttr(view.box, "width", placement.width);
    setAttr(view.box, "height", placement.height);
    view.text.set(frame.text, { x: x + HUD.notePadX, y: y + HUD.notePadY, anchor: "start", width: placement.wrap + 1, line: TEXT.callout.line });
    const bx = Math.max(x, Math.min(cx, x + placement.width));
    const by = Math.max(y, Math.min(cy, y + placement.height));
    const ax = Math.max(anchor.x, Math.min(bx, anchor.x + anchor.width));
    const ay = Math.max(anchor.y, Math.min(by, anchor.y + anchor.height));
    setAttr(view.leader, "x1", bx);
    setAttr(view.leader, "y1", by);
    setAttr(view.leader, "x2", ax);
    setAttr(view.leader, "y2", ay);
    setAttr(view.dot, "cx", ax);
    setAttr(view.dot, "cy", ay);
    setOpacity(view.root, frame.opacity);
    this.clipNote(view, clipTop);
    return { x, y, width: placement.width, height: placement.height };
  }

  private clipNote(view: NoteView, top: number | null): void {
    if (top === null) {
      if (view.clip) setAttr(view.root, "clip-path", null);
      return;
    }
    if (!view.clip) {
      const id = `${this.prefix}-noteclip${String(this.clips++)}`;
      const path = make(this.doc, "clipPath", { id }, view.root);
      view.clip = { id, rect: make(this.doc, "rect", { x: -CLIP / 2, width: CLIP, height: CLIP }, path) };
    }
    setAttr(view.clip.rect, "y", top);
    setAttr(view.root, "clip-path", `url(#${view.clip.id})`);
  }

  private keyOf(root: SVGGElement): string {
    for (const [key, view] of this.notes) if (view.root === root) return key;
    return "";
  }

  retainNotes(keys: ReadonlySet<string>): void {
    for (const [key, view] of this.notes) {
      if (keys.has(key)) continue;
      view.root.remove();
      this.notes.delete(key);
    }
  }

  clear(): void {
    this.drawTitles([], 0);
    this.retainNotes(new Set());
  }
}

function noteOrder(a: string, b: string): number {
  const pa = a.split(":").map((part) => (/^\d+$/.test(part) ? Number(part) : part));
  const pb = b.split(":").map((part) => (/^\d+$/.test(part) ? Number(part) : part));
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i];
    const y = pb[i];
    if (x === y) continue;
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (typeof x === "number" && typeof y === "number") return x - y;
    return String(x) < String(y) ? -1 : 1;
  }
  return 0;
}
