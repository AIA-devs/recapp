export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Cubic = [Point, Point, Point, Point];

export function cubicAt(c: Cubic, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const d = 3 * u * t * t;
  const e = t * t * t;
  return { x: a * c[0].x + b * c[1].x + d * c[2].x + e * c[3].x, y: a * c[0].y + b * c[1].y + d * c[2].y + e * c[3].y };
}

export class Polyline {
  readonly points: Point[];
  readonly lengths: number[];
  readonly length: number;

  constructor(points: Point[]) {
    this.points = points.length > 0 ? points : [{ x: 0, y: 0 }];
    this.lengths = [0];
    let total = 0;
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1] as Point;
      const b = this.points[i] as Point;
      total += Math.hypot(b.x - a.x, b.y - a.y);
      this.lengths.push(total);
    }
    this.length = total;
  }

  at(fraction: number): { point: Point; angle: number } {
    const target = Math.max(0, Math.min(1, fraction)) * this.length;
    let lo = 0;
    let hi = this.lengths.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if ((this.lengths[mid] ?? 0) <= target) lo = mid;
      else hi = mid;
    }
    const a = this.points[lo] as Point;
    const b = (this.points[hi] ?? a) as Point;
    const la = this.lengths[lo] ?? 0;
    const lb = this.lengths[hi] ?? la;
    const span = lb - la;
    const k = span > 0 ? (target - la) / span : 0;
    return { point: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
}

export function sampleCubics(segments: readonly Cubic[], perSegment = 16): Point[] {
  const out: Point[] = [];
  segments.forEach((segment, index) => {
    for (let i = index === 0 ? 0 : 1; i <= perSegment; i++) out.push(cubicAt(segment, i / perSegment));
  });
  return out;
}

export function cubicsToPath(segments: readonly Cubic[]): string {
  if (segments.length === 0) return "";
  const first = segments[0] as Cubic;
  let d = `M${fmt(first[0].x)} ${fmt(first[0].y)}`;
  for (const s of segments) d += `C${fmt(s[1].x)} ${fmt(s[1].y)} ${fmt(s[2].x)} ${fmt(s[2].y)} ${fmt(s[3].x)} ${fmt(s[3].y)}`;
  return d;
}

export function fmt(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

export function union(rects: readonly Rect[]): Rect {
  if (rects.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of rects) {
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.width);
    y1 = Math.max(y1, r.y + r.height);
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export function inflate(rect: Rect, by: number): Rect {
  return { x: rect.x - by, y: rect.y - by, width: rect.width + 2 * by, height: rect.height + 2 * by };
}

export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export class PiecewisePath {
  readonly pieces: Polyline[];
  readonly length: number;

  constructor(pieces: Polyline[]) {
    this.pieces = pieces.length > 0 ? pieces : [new Polyline([])];
    this.length = this.pieces.reduce((sum, piece) => sum + piece.length, 0);
  }

  atDistance(distance: number): { point: Point; angle: number } {
    let remaining = Math.max(0, Math.min(this.length, distance));
    for (let i = 0; i < this.pieces.length; i++) {
      const piece = this.pieces[i] as Polyline;
      if (remaining <= piece.length || i === this.pieces.length - 1) return piece.at(piece.length > 0 ? remaining / piece.length : 0);
      remaining -= piece.length;
    }
    return (this.pieces[this.pieces.length - 1] as Polyline).at(1);
  }
}

function clip(p: number, q: number, range: [number, number]): boolean {
  if (p === 0) return q >= 0;
  const t = q / p;
  if (p < 0) {
    if (t > range[1]) return false;
    if (t > range[0]) range[0] = t;
  } else {
    if (t < range[0]) return false;
    if (t < range[1]) range[1] = t;
  }
  return true;
}

const RANGE: [number, number] = [0, 1];

export function segmentHitsRect(x0: number, y0: number, x1: number, y1: number, r: Rect): boolean {
  const right = r.x + r.width;
  const bottom = r.y + r.height;
  if ((x0 < r.x && x1 < r.x) || (x0 > right && x1 > right) || (y0 < r.y && y1 < r.y) || (y0 > bottom && y1 > bottom)) return false;
  const dx = x1 - x0;
  const dy = y1 - y0;
  RANGE[0] = 0;
  RANGE[1] = 1;
  if (!clip(-dx, x0 - r.x, RANGE) || !clip(dx, right - x0, RANGE) || !clip(-dy, y0 - r.y, RANGE) || !clip(dy, bottom - y0, RANGE)) return false;
  return RANGE[1] - RANGE[0] > 0.02;
}

export interface GridItem {
  owner: string;
  rect: Rect;
  segment: [number, number, number, number] | null;
}

export class SpatialGrid {
  private readonly cells = new Map<string, GridItem[]>();

  constructor(private readonly size = 48) {}

  private keys(r: Rect): string[] {
    const out: string[] = [];
    const x0 = Math.floor(r.x / this.size);
    const x1 = Math.floor((r.x + r.width) / this.size);
    const y0 = Math.floor(r.y / this.size);
    const y1 = Math.floor((r.y + r.height) / this.size);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push(`${String(x)},${String(y)}`);
    return out;
  }

  addRect(owner: string, rect: Rect): void {
    const item: GridItem = { owner, rect, segment: null };
    for (const key of this.keys(rect)) this.cells.set(key, [...(this.cells.get(key) ?? []), item]);
  }

  addLine(owner: string, points: readonly Point[]): void {
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i] as Point;
      const b = points[i + 1] as Point;
      const rect = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
      const item: GridItem = { owner, rect, segment: [a.x, a.y, b.x, b.y] };
      for (const key of this.keys(rect)) {
        const list = this.cells.get(key);
        if (list) list.push(item);
        else this.cells.set(key, [item]);
      }
    }
  }

  hits(rect: Rect, skip: ReadonlySet<string>): boolean {
    for (const key of this.keys(rect)) {
      for (const item of this.cells.get(key) ?? []) {
        if (skip.has(item.owner)) continue;
        if (item.segment) {
          const [x0, y0, x1, y1] = item.segment;
          if (segmentHitsRect(x0, y0, x1, y1, rect)) return true;
        } else if (overlapArea(item.rect, rect) > 0) return true;
      }
    }
    return false;
  }
}
