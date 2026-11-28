import { motionCurve } from "../../core/curve.js";
import { clamp01 } from "../../core/frame.js";
import { Polyline, type Point } from "../../layout/geometry.js";

export const PASSAGE = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 } as const;

export interface PassageSpan {
  node: string;
  a: number;
  b: number;
  ein: number;
  eout: number;
  peak: number;
  first: boolean;
  last: boolean;
}

interface Stretch {
  from: number;
  to: number;
  weight: number;
  at: number;
}

export interface PassageTrack {
  line: Polyline;
  start: number;
  end: number;
  spans: PassageSpan[];
  stretches: Stretch[];
  weighted: number;
  fadeIn: number;
  fadeOut: number;
}

export interface PassageInput {
  path: readonly string[];
  lines: readonly (readonly Point[])[];
  width: number;
  height: number;
  room: (node: string, from: Point, inward: Point) => number;
}

export interface PassageAt {
  point: Point;
  opacity: number;
  lights: Map<string, number>;
}

function unit(a: Point, b: Point): Point {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return d > 0 ? { x: (b.x - a.x) / d, y: (b.y - a.y) / d } : { x: 1, y: 0 };
}

function along(points: readonly Point[], fromEnd: boolean): Point {
  const line = new Polyline([...points]);
  const len = line.length;
  if (fromEnd) return unit(line.at(Math.max(0, len - PASSAGE.probe) / Math.max(1, len)).point, line.at(1).point);
  return unit(line.at(0).point, line.at(Math.min(len, PASSAGE.probe) / Math.max(1, len)).point);
}

export function packetExtent(d: Point, width: number, height: number): number {
  return Math.abs(d.x) * (width / 2) + Math.abs(d.y) * (height / 2);
}

function bridge(p: Point, din: Point, q: Point, dout: Point, depth: number): Point[] {
  const gap = Math.hypot(q.x - p.x, q.y - p.y);
  const k = Math.max(PASSAGE.bend * gap, depth);
  const c1 = { x: p.x + din.x * k, y: p.y + din.y * k };
  const c2 = { x: q.x - dout.x * k, y: q.y - dout.y * k };
  const out: Point[] = [];
  for (let i = 1; i < PASSAGE.curve; i++) {
    const t = i / PASSAGE.curve;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const e = t * t * t;
    out.push({ x: a * p.x + b * c1.x + c * c2.x + e * q.x, y: a * p.y + b * c1.y + c * c2.y + e * q.y });
  }
  return out;
}

function sink(extent: number, room: number): number {
  return room >= 2 * extent ? extent : Math.max(0, room - extent);
}

export function overlapAt(span: PassageSpan, s: number): number {
  const inside = clamp01((s + span.ein - span.a) / (2 * span.ein));
  const out = clamp01((s + span.eout - span.b) / (2 * span.eout));
  return Math.max(0, inside - out);
}

function smooth(x: number): number {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
}

export function spanLight(span: PassageSpan, s: number): number {
  return span.peak > 0 ? smooth(overlapAt(span, s) / span.peak) : 0;
}

export function buildPassage(input: PassageInput): PassageTrack | null {
  const { path, lines, width, height } = input;
  if (lines.length === 0 || lines.length !== path.length - 1) return null;
  const firstLine = lines[0] as readonly Point[];
  const lastLine = lines[lines.length - 1] as readonly Point[];
  const s0 = firstLine[0] as Point;
  const d0 = along(firstLine, false);
  const e0 = packetExtent(d0, width, height);
  const room0 = input.room(path[0] ?? "", s0, { x: -d0.x, y: -d0.y });
  const sN = lastLine[lastLine.length - 1] as Point;
  const dN = along(lastLine, true);
  const eN = packetExtent(dN, width, height);
  const roomN = input.room(path[path.length - 1] ?? "", sN, dN);
  const depth0 = sink(e0, room0);
  const depthN = sink(eN, roomN);
  const plain = assemble(input, depth0, depthN);
  const q = motionCurve(PASSAGE.settle);
  const extra = (q * plain.weighted) / (1 - 2 * q);
  const more0 = Math.max(0, Math.min(extra, room0 - e0 - depth0));
  const moreN = Math.max(0, Math.min(extra, roomN - eN - depthN));
  const track = more0 > 0 || moreN > 0 ? assemble(input, depth0 + more0, depthN + moreN) : plain;
  return { ...track, fadeIn: e0 - depth0, fadeOut: eN - depthN };
}

function assemble(input: PassageInput, depth0: number, depthN: number): PassageTrack {
  const { path, lines, width, height } = input;
  const points: Point[] = [];
  let total = 0;
  const push = (p: Point) => {
    const last = points[points.length - 1];
    if (last) {
      const step = Math.hypot(p.x - last.x, p.y - last.y);
      if (step < 1e-6) return;
      total += step;
    }
    points.push(p);
  };
  const lengthSoFar = () => total;

  const firstLine = lines[0] as readonly Point[];
  const s0 = firstLine[0] as Point;
  const d0 = along(firstLine, false);
  const e0 = packetExtent(d0, width, height);
  push({ x: s0.x - d0.x * depth0, y: s0.y - d0.y * depth0 });
  const exits: { p: Point; d: Point; at: number }[] = [];
  const entries: { p: Point; d: Point; at: number }[] = [];
  lines.forEach((line, i) => {
    const start = line[0] as Point;
    const end = line[line.length - 1] as Point;
    if (i > 0) {
      const prev = exits[i - 1] as { p: Point; d: Point };
      const dout = along(line, false);
      const depth = PASSAGE.turn * Math.max(packetExtent(prev.d, width, height), packetExtent(dout, width, height));
      const turning = prev.d.x * dout.x + prev.d.y * dout.y < -0.5;
      for (const p of bridge(prev.p, prev.d, start, dout, turning ? depth : 0)) push(p);
    }
    push(start);
    entries.push({ p: start, d: along(line, false), at: lengthSoFar() });
    for (const p of line) push(p);
    exits.push({ p: end, d: along(line, true), at: lengthSoFar() });
  });
  const lastExit = exits[exits.length - 1] as { p: Point; d: Point; at: number };
  const en = packetExtent(lastExit.d, width, height);
  push({ x: lastExit.p.x + lastExit.d.x * depthN, y: lastExit.p.y + lastExit.d.y * depthN });
  const line = new Polyline(points);
  const start = 0;
  const end = line.length;

  const spans: PassageSpan[] = [];
  const firstEntry = entries[0] as { at: number };
  spans.push({ node: path[0] ?? "", a: -PASSAGE.far, b: firstEntry.at, ein: e0, eout: e0, peak: 1, first: true, last: false });
  for (let i = 1; i < path.length - 1; i++) {
    const exit = exits[i - 1] as { d: Point; at: number };
    const entry = entries[i] as { d: Point; at: number };
    spans.push({ node: path[i] ?? "", a: exit.at, b: entry.at, ein: packetExtent(exit.d, width, height), eout: packetExtent(entry.d, width, height), peak: 1, first: false, last: false });
  }
  spans.push({ node: path[path.length - 1] ?? "", a: lastExit.at, b: PASSAGE.far, ein: en, eout: en, peak: 1, first: false, last: true });
  for (const span of spans) {
    let peak = 0;
    const lo = Math.max(start, span.a - span.ein);
    const hi = Math.min(end, span.b + span.eout);
    for (let s = lo; s <= hi; s += 1) peak = Math.max(peak, overlapAt(span, s));
    peak = Math.max(peak, overlapAt(span, hi));
    span.peak = peak;
  }

  const cuts: { from: number; to: number }[] = [];
  for (const span of spans) {
    if (span.first || span.last) continue;
    const from = span.a + span.ein;
    const to = span.b - span.eout;
    if (to > from) cuts.push({ from, to });
  }
  const stretches: Stretch[] = [];
  let cursor = start;
  let weighted = 0;
  for (const cut of cuts) {
    if (cut.from > cursor) {
      stretches.push({ from: cursor, to: cut.from, weight: 1, at: weighted });
      weighted += cut.from - cursor;
    }
    stretches.push({ from: cut.from, to: cut.to, weight: PASSAGE.inside, at: weighted });
    weighted += (cut.to - cut.from) * PASSAGE.inside;
    cursor = cut.to;
  }
  if (end > cursor) {
    stretches.push({ from: cursor, to: end, weight: 1, at: weighted });
    weighted += end - cursor;
  }
  return { line, start, end, spans, stretches, weighted, fadeIn: 0, fadeOut: 0 };
}

export function passagePosition(track: PassageTrack, fraction: number): number {
  const target = clamp01(fraction) * track.weighted;
  let found = track.stretches[0];
  for (const stretch of track.stretches) if (target >= stretch.at - 1e-9) found = stretch;
  if (!found) return track.start;
  return Math.min(found.to, found.from + (target - found.at) / found.weight);
}

export function passageAt(track: PassageTrack, fraction: number, lead: number, tail: number): PassageAt {
  const s = passagePosition(track, fraction);
  const lights = new Map<string, number>();
  for (const span of track.spans) {
    let value = spanLight(span, s);
    if (span.first) value *= clamp01(lead);
    if (span.last && tail < 1) value = clamp01(tail);
    if (value > (lights.get(span.node) ?? 0)) lights.set(span.node, value);
  }
  let opacity = 1;
  if (tail < 1) opacity = 0;
  else {
    if (track.fadeIn > 0) opacity = Math.min(opacity, clamp01((s - track.start) / track.fadeIn));
    if (track.fadeOut > 0) opacity = Math.min(opacity, clamp01((track.end - s) / track.fadeOut));
  }
  const len = track.line.length;
  return { point: track.line.at(len > 0 ? s / len : 0).point, opacity, lights };
}
