import { BOX, U, type DotBox, type LaneBox } from "./box.js";
import { crossesRect, lengthOf, midpointOf, overlaps, rectAt, segsCross, segsOf, type Point, type Rect, type Seg } from "./geometry.js";
import type { BmLink } from "./types.js";

export interface Topology {
  ga: number;
  gb: number;
  yc: number | null;
  oa: number;
  ob: number;
}

export interface RouteContext {
  lanes: readonly LaneBox[];
  height: number;
  dots: ReadonlyMap<string, DotBox>;
  centre(gutter: number): number;
  gutters: number;
  reserved: readonly Rect[];
  fixed: readonly Seg[];
}

export function channelY(context: Pick<RouteContext, "lanes" | "height">, channel: number, track: 0 | 1): number {
  const { lanes } = context;
  const above = lanes[channel - 1];
  const below = lanes[channel];
  const top = above ? above.top + above.height - BOX.trail : 0;
  const bottom = below ? below.top : context.height;
  const room = bottom - top;
  const first = Math.min(BOX.channelA, room - 0.55 * U);
  return top + (track === 0 ? first : Math.min(BOX.channelB, first - 4));
}

interface Option {
  topology: Topology;
  track: 0 | 1;
  points: Point[];
}

function optionsFor(context: RouteContext, a: DotBox, b: DotBox): Option[] {
  const options: Option[] = [];
  for (const ga of [a.column - 1, a.column]) {
    for (const gb of [b.column - 1, b.column]) {
      if (ga < -1 || gb < -1 || ga >= context.gutters || gb >= context.gutters) continue;
      if (ga === gb) {
        const oa = b.y >= a.y ? BOX.stub : -BOX.stub;
        const ob = b.y > a.y ? -BOX.stub : BOX.stub;
        const gx = context.centre(ga);
        options.push({ topology: { ga, gb, yc: null, oa, ob }, track: 0, points: [{ x: a.x, y: a.y + oa }, { x: gx, y: a.y + oa }, { x: gx, y: b.y + ob }, { x: b.x, y: b.y + ob }] });
        continue;
      }
      for (let channel = 0; channel <= context.lanes.length; channel++) {
        for (const track of [0, 1] as const) {
          const yc = channelY(context, channel, track);
          const oa = yc > a.y ? BOX.stub : -BOX.stub;
          const ob = yc > b.y ? BOX.stub : -BOX.stub;
          const xa = context.centre(ga);
          const xb = context.centre(gb);
          options.push({ topology: { ga, gb, yc, oa, ob }, track, points: [{ x: a.x, y: a.y + oa }, { x: xa, y: a.y + oa }, { x: xa, y: yc }, { x: xb, y: yc }, { x: xb, y: b.y + ob }, { x: b.x, y: b.y + ob }] });
        }
      }
    }
  }
  return options;
}

function horizontalOverlap(p: Seg, q: Seg): boolean {
  if (Math.abs(p.a.y - p.b.y) > 1e-6 || Math.abs(q.a.y - q.b.y) > 1e-6 || Math.abs(p.a.y - q.a.y) > 3) return false;
  return Math.min(Math.max(p.a.x, p.b.x), Math.max(q.a.x, q.b.x)) - Math.max(Math.min(p.a.x, p.b.x), Math.min(q.a.x, q.b.x)) > 1;
}

export function routeLinks(links: readonly BmLink[], context: RouteContext): Map<string, Topology> {
  const out = new Map<string, Topology>();
  const placed: Seg[] = [];
  for (const link of links) {
    const a = context.dots.get(link.from);
    const b = context.dots.get(link.to);
    if (!a || !b) continue;
    let best: { topology: Topology; segs: Seg[] } | undefined;
    let bestCost = Infinity;
    for (const option of optionsFor(context, a, b)) {
      const segs = segsOf(option.points);
      let cost = lengthOf(option.points) / U + (option.track === 1 ? 2 : 0) + (option.topology.yc === null && a.lane === b.lane ? 100 : 0);
      for (const seg of segs) {
        for (const rect of context.reserved) if (crossesRect(seg, rect, BOX.textRoom)) cost += 60;
        for (const other of [...context.fixed, ...placed]) {
          if (segsCross(seg, other)) cost += 4;
          if (horizontalOverlap(seg, other)) cost += 80;
        }
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = { topology: option.topology, segs };
      }
    }
    if (!best) continue;
    placed.push(...best.segs);
    out.set(link.id, best.topology);
  }
  return out;
}

export function placeLabel(points: readonly Point[], width: number, height: number, rects: readonly Rect[], dots: ReadonlyMap<string, DotBox>, others: readonly Seg[]): Rect {
  const mid = midpointOf(points).at;
  const glyph: Rect = { x: mid.x - BOX.glyphRoom, y: mid.y - BOX.glyphRoom, width: 2 * BOX.glyphRoom, height: 2 * BOX.glyphRoom };
  const own = segsOf(points);
  const candidates: { rect: Rect; cost: number }[] = [];
  for (const seg of own) {
    const horizontal = Math.abs(seg.a.y - seg.b.y) < 1e-6;
    if (Math.abs(seg.b.x - seg.a.x) + Math.abs(seg.b.y - seg.a.y) < 8) continue;
    const centre = { x: (seg.a.x + seg.b.x) / 2, y: (seg.a.y + seg.b.y) / 2 };
    for (const side of [-1, 1]) {
      for (let k = -4; k <= 4; k++) {
        const along = k * 0.3 * (horizontal ? width : height + 6);
        const x = horizontal ? centre.x + along : centre.x + side * (BOX.labelGap + width / 2);
        const y = horizontal ? centre.y + side * (BOX.labelGap + height / 2) : centre.y + along;
        const rect = rectAt(x, y, width, height);
        candidates.push({ rect, cost: Math.hypot(x - mid.x, y - mid.y) + (side > 0 ? 0 : 4) + Math.abs(k) * 2 });
      }
    }
  }
  const clashes = (rect: Rect): number => {
    let count = overlaps(rect, glyph) ? 3 : 0;
    for (const other of rects) if (overlaps(rect, other, 1)) count += 3;
    for (const dot of dots.values()) if (overlaps(rect, dot.rect, 2)) count += 3;
    for (const seg of [...others, ...own]) if (crossesRect(seg, rect, 1.5)) count += 3;
    return count;
  };
  let best = candidates[0]?.rect ?? rectAt(mid.x, mid.y - BOX.labelGap - height / 2, width, height);
  let bestScore = Infinity;
  for (const candidate of candidates) {
    const score = clashes(candidate.rect) * 1000 + candidate.cost;
    if (score < bestScore) {
      bestScore = score;
      best = candidate.rect;
    }
  }
  return best;
}

