export type Silhouette = "box" | "cylinder" | "pipe" | "person" | "cloud" | "page";

export interface CloudSpec {
  side: number;
  base: number;
  bumpWidth: number;
  bumpRadius: number;
}

export interface BodySpec {
  radius: number;
  capRy: number;
  pipeRx: number;
  fold: number;
  cloud: CloudSpec;
}

export interface Body {
  shape: Silhouette;
  width: number;
  height: number;
  spec: BodySpec;
}

export interface Span {
  top: number;
  bottom: number;
}

function cornerInset(x: number, w: number, r: number): number {
  const d = x < r ? r - x : x > w - r ? x - (w - r) : 0;
  if (d <= 0) return 0;
  return r - Math.sqrt(Math.max(0, r * r - Math.min(d, r) ** 2));
}

function endInset(x: number, w: number, rx: number, ry: number): number {
  const d = x < rx ? rx - x : x > w - rx ? x - (w - rx) : 0;
  if (d <= 0) return 0;
  const t = Math.min(1, d / Math.max(1e-6, rx));
  return ry * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
}

function cloudBumps(w: number, c: CloudSpec): { bumps: number; bw: number } {
  const span = w - 2 * c.side;
  const bumps = Math.max(2, Math.round(span / c.bumpWidth));
  return { bumps, bw: span / bumps };
}

function cloudTop(x: number, w: number, c: CloudSpec): number {
  const { bumps, bw } = cloudBumps(w, c);
  if (x <= c.side || x >= w - c.side) return c.base;
  const i = Math.min(bumps - 1, Math.floor((x - c.side) / bw));
  const cx = c.side + (i + 0.5) * bw;
  const r = bw * c.bumpRadius;
  const cy = c.base + Math.sqrt(Math.max(0, r * r - (bw / 2) ** 2));
  return Math.max(0, cy - Math.sqrt(Math.max(0, r * r - (x - cx) ** 2)));
}

function capArc(x: number, w: number, ry: number): number {
  const t = Math.min(1, Math.abs(x - w / 2) / Math.max(1e-6, w / 2));
  return ry * Math.sqrt(Math.max(0, 1 - t * t));
}

export function bodyTopAt(body: Body, x: number): number {
  const { width: w, height: h, spec } = body;
  switch (body.shape) {
    case "cylinder":
      return spec.capRy + capArc(x, w, spec.capRy);
    case "pipe":
      return endInset(x, w, spec.pipeRx, h / 2);
    case "cloud":
      return cloudTop(x, w, spec.cloud);
    case "page":
      return Math.max(x < 4 ? cornerInset(x, w, 4) : 0, x - (w - spec.fold));
    case "person":
      return 0;
    default:
      return cornerInset(x, w, spec.radius);
  }
}

export function bodyBottomAt(body: Body, x: number): number {
  const { width: w, height: h, spec } = body;
  switch (body.shape) {
    case "cylinder":
      return h - spec.capRy + capArc(x, w, spec.capRy);
    case "pipe":
      return h - endInset(x, w, spec.pipeRx, h / 2);
    case "cloud":
      return h;
    case "page":
      return h - cornerInset(x, w, 4);
    case "person":
      return h;
    default:
      return h - cornerInset(x, w, spec.radius);
  }
}

function candidates(body: Body, x0: number, x1: number): number[] {
  const out = [x0, x1];
  const w = body.width;
  if (body.shape === "cylinder" && w / 2 > x0 && w / 2 < x1) out.push(w / 2);
  if (body.shape === "cloud") {
    const c = body.spec.cloud;
    const { bumps, bw } = cloudBumps(w, c);
    for (let i = 0; i <= bumps; i++) {
      const x = c.side + i * bw;
      if (x > x0 && x < x1) out.push(x);
    }
  }
  return out;
}

export function bodySpan(body: Body, x0: number, x1: number): Span {
  const xs = candidates(body, Math.min(x0, x1), Math.max(x0, x1));
  return { top: Math.max(...xs.map((x) => bodyTopAt(body, x))), bottom: Math.min(...xs.map((x) => bodyBottomAt(body, x))) };
}

export function middleTop(body: Body, x0: number, x1: number, blockHeight: number, minTop = -Infinity): number {
  const span = bodySpan(body, x0, x1);
  return Math.max(minTop, (span.top + span.bottom - blockHeight) / 2);
}
