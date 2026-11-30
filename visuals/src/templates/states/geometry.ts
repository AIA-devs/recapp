import type { Point, Rect } from "../../layout/geometry.js";
import { round } from "../../render/svg.js";

export function dedupe(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < 0.01 && Math.abs(last.y - p.y) < 0.01) continue;
    out.push({ x: p.x, y: p.y });
  }
  const pruned: Point[] = [];
  for (const p of out) {
    const a = pruned[pruned.length - 2];
    const b = pruned[pruned.length - 1];
    if (a && b && Math.abs((b.x - a.x) * (p.y - b.y) - (b.y - a.y) * (p.x - b.x)) < 0.01 && (b.x - a.x) * (p.x - b.x) + (b.y - a.y) * (p.y - b.y) >= 0) pruned[pruned.length - 1] = p;
    else pruned.push(p);
  }
  return pruned;
}

function cornerRadius(a: Point, b: Point, c: Point, radius: number): number {
  const inLen = Math.hypot(b.x - a.x, b.y - a.y);
  const outLen = Math.hypot(c.x - b.x, c.y - b.y);
  return Math.max(0, Math.min(radius, inLen / 2, outLen / 2));
}

function toward(from: Point, to: Point, distance: number): Point {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: from.x + ((to.x - from.x) / len) * distance, y: from.y + ((to.y - from.y) / len) * distance };
}

export function roundedPath(points: readonly Point[], radius: number): string {
  const first = points[0];
  if (!first) return "";
  let d = `M${round(first.x)} ${round(first.y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const c = points[i + 1] as Point;
    const r = cornerRadius(a, b, c, radius);
    const p = toward(b, a, r);
    const q = toward(b, c, r);
    d += `L${round(p.x)} ${round(p.y)}Q${round(b.x)} ${round(b.y)} ${round(q.x)} ${round(q.y)}`;
  }
  const last = points[points.length - 1] as Point;
  if (points.length > 1) d += `L${round(last.x)} ${round(last.y)}`;
  return d;
}

export function roundedSamples(points: readonly Point[], radius: number, steps = 6): Point[] {
  const first = points[0];
  if (!first) return [];
  const out: Point[] = [first];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const c = points[i + 1] as Point;
    const r = cornerRadius(a, b, c, radius);
    const p = toward(b, a, r);
    const q = toward(b, c, r);
    out.push(p);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push({ x: u * u * p.x + 2 * u * t * b.x + t * t * q.x, y: u * u * p.y + 2 * u * t * b.y + t * t * q.y });
    }
    out.push(q);
  }
  const last = points[points.length - 1] as Point;
  if (points.length > 1) out.push(last);
  return dedupe(out);
}

export function pathLength(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot((points[i] as Point).x - (points[i - 1] as Point).x, (points[i] as Point).y - (points[i - 1] as Point).y);
  return total;
}

export function pointAtLength(points: readonly Point[], distance: number): { point: Point; index: number } {
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (walked + len >= distance && len > 0) {
      const k = (distance - walked) / len;
      return { point: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, index: i - 1 };
    }
    walked += len;
  }
  return { point: points[points.length - 1] ?? { x: 0, y: 0 }, index: Math.max(0, points.length - 2) };
}

export function inside(p: Point, r: Rect): boolean {
  return p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export function grow(r: Rect, by: number): Rect {
  return { x: r.x - by, y: r.y - by, width: r.width + 2 * by, height: r.height + 2 * by };
}

export function segmentRectHit(a: Point, b: Point, r: Rect): boolean {
  if (inside(a, r) || inside(b, r)) return true;
  const x0 = r.x;
  const y0 = r.y;
  const x1 = r.x + r.width;
  const y1 = r.y + r.height;
  if (Math.max(a.x, b.x) <= x0 || Math.min(a.x, b.x) >= x1 || Math.max(a.y, b.y) <= y0 || Math.min(a.y, b.y) >= y1) return false;
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-12) return q > 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  return clip(-dx, a.x - x0) && clip(dx, x1 - a.x) && clip(-dy, a.y - y0) && clip(dy, y1 - a.y) && t1 - t0 > 1e-6;
}

export function polylineHitsRect(points: readonly Point[], r: Rect): boolean {
  for (let i = 1; i < points.length; i++) if (segmentRectHit(points[i - 1] as Point, points[i] as Point, r)) return true;
  return false;
}

export function pointSegmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

export function rectSegmentDistance(r: Rect, a: Point, b: Point): number {
  if (segmentRectHit(a, b, r)) return 0;
  const corners: Point[] = [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height },
    { x: r.x, y: r.y + r.height },
  ];
  let best = Infinity;
  for (const c of corners) best = Math.min(best, pointSegmentDistance(c, a, b));
  for (let i = 0; i < 4; i++) {
    const c = corners[i] as Point;
    const d = corners[(i + 1) % 4] as Point;
    best = Math.min(best, pointSegmentDistance(a, c, d), pointSegmentDistance(b, c, d));
  }
  return best;
}

export function rectPolylineDistance(r: Rect, points: readonly Point[]): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) best = Math.min(best, rectSegmentDistance(r, points[i - 1] as Point, points[i] as Point));
  return best;
}

export function rectDistance(a: Rect, b: Rect): number {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height));
  return Math.hypot(dx, dy);
}

export function boundsOf(points: readonly Point[]): Rect {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return x0 === Infinity ? { x: 0, y: 0, width: 0, height: 0 } : { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export function exitIndex(points: readonly Point[], box: Rect, fromStart: boolean): { index: number; point: Point } {
  const n = points.length;
  if (fromStart) {
    for (let i = 1; i < n; i++) {
      const a = points[i - 1] as Point;
      const b = points[i] as Point;
      if (!inside(b, box)) return { index: i, point: crossing(a, b, box) };
    }
    return { index: n - 1, point: points[n - 1] ?? { x: 0, y: 0 } };
  }
  for (let i = n - 2; i >= 0; i--) {
    const a = points[i + 1] as Point;
    const b = points[i] as Point;
    if (!inside(b, box)) return { index: i, point: crossing(a, b, box) };
  }
  return { index: 0, point: points[0] ?? { x: 0, y: 0 } };
}

function crossing(a: Point, b: Point, box: Rect): Point {
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2;
    const p = { x: a.x + (b.x - a.x) * mid, y: a.y + (b.y - a.y) * mid };
    if (inside(p, box)) lo = mid;
    else hi = mid;
  }
  return { x: a.x + (b.x - a.x) * hi, y: a.y + (b.y - a.y) * hi };
}

export function polylineNear(r: Rect, points: readonly Point[], distance: number): boolean {
  const x0 = r.x - distance;
  const y0 = r.y - distance;
  const x1 = r.x + r.width + distance;
  const y1 = r.y + r.height + distance;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) continue;
    if (rectSegmentDistance(r, a, b) <= distance) return true;
  }
  return false;
}
