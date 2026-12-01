import type { Point, Rect } from "../../layout/geometry.js";

export type { Point, Rect };

export interface Seg {
  a: Point;
  b: Point;
}

export function segsOf(points: readonly Point[]): Seg[] {
  const out: Seg[] = [];
  for (let i = 1; i < points.length; i++) out.push({ a: points[i - 1] as Point, b: points[i] as Point });
  return out;
}

export function lengthOf(points: readonly Point[]): number {
  return segsOf(points).reduce((sum, seg) => sum + Math.abs(seg.b.x - seg.a.x) + Math.abs(seg.b.y - seg.a.y), 0);
}

export function crossesRect(seg: Seg, rect: Rect, room = 0): boolean {
  const x0 = Math.min(seg.a.x, seg.b.x);
  const x1 = Math.max(seg.a.x, seg.b.x);
  const y0 = Math.min(seg.a.y, seg.b.y);
  const y1 = Math.max(seg.a.y, seg.b.y);
  return x1 > rect.x - room && x0 < rect.x + rect.width + room && y1 > rect.y - room && y0 < rect.y + rect.height + room;
}

export function overlaps(a: Rect, b: Rect, room = 0): boolean {
  return a.x < b.x + b.width + room && b.x < a.x + a.width + room && a.y < b.y + b.height + room && b.y < a.y + a.height + room;
}

function between(value: number, a: number, b: number): boolean {
  return value > Math.min(a, b) + 1e-6 && value < Math.max(a, b) - 1e-6;
}

export function segsCross(p: Seg, q: Seg): boolean {
  const pH = Math.abs(p.a.y - p.b.y) < 1e-6;
  const qH = Math.abs(q.a.y - q.b.y) < 1e-6;
  if (pH === qH) return false;
  const h = pH ? p : q;
  const v = pH ? q : p;
  return between(v.a.x, h.a.x, h.b.x) && between(h.a.y, v.a.y, v.b.y);
}

export function segsOverlap(p: Seg, q: Seg): boolean {
  const pH = Math.abs(p.a.y - p.b.y) < 1e-6;
  const qH = Math.abs(q.a.y - q.b.y) < 1e-6;
  if (pH !== qH) return false;
  if (pH) return Math.abs(p.a.y - q.a.y) < 2 && Math.min(Math.max(p.a.x, p.b.x), Math.max(q.a.x, q.b.x)) - Math.max(Math.min(p.a.x, p.b.x), Math.min(q.a.x, q.b.x)) > 1;
  return Math.abs(p.a.x - q.a.x) < 2 && Math.min(Math.max(p.a.y, p.b.y), Math.max(q.a.y, q.b.y)) - Math.max(Math.min(p.a.y, p.b.y), Math.min(q.a.y, q.b.y)) > 1;
}

export function rectAt(x: number, y: number, width: number, height: number): Rect {
  return { x: x - width / 2, y: y - height / 2, width, height };
}

export function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  const out: T[][] = [];
  items.forEach((item, i) => {
    for (const rest of permutations([...items.slice(0, i), ...items.slice(i + 1)])) out.push([item, ...rest]);
  });
  return out;
}

export function midpointOf(points: readonly Point[]): { at: Point; seg: number } {
  const segs = segsOf(points);
  const total = lengthOf(points);
  let walked = 0;
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i] as Seg;
    const len = Math.abs(seg.b.x - seg.a.x) + Math.abs(seg.b.y - seg.a.y);
    if (len > 0 && walked + len >= total / 2) {
      const k = (total / 2 - walked) / len;
      return { at: { x: seg.a.x + (seg.b.x - seg.a.x) * k, y: seg.a.y + (seg.b.y - seg.a.y) * k }, seg: i };
    }
    walked += len;
  }
  return { at: points[0] ?? { x: 0, y: 0 }, seg: 0 };
}
