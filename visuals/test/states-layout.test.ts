import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Point, Rect } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { validateScene } from "../src/scenes.js";
import { grow, overlaps, polylineHitsRect, rectPolylineDistance } from "../src/templates/states/geometry.js";
import { computeStatesLayout, SIZE, type LineGeo, type StatesLayout } from "../src/templates/states/layout.js";
import { StatesModel } from "../src/templates/states/model.js";
import type { StatesScene } from "../src/templates/states/types.js";
import { example, examplesDir } from "./helpers.js";
import type { Json } from "./helpers.js";

const fixtures = join(examplesDir, "..", "test", "fixtures", "states");

function load(name: string): StatesScene {
  const input = name.startsWith("states-") ? example(name) : (JSON.parse(readFileSync(join(fixtures, `${name}.json`), "utf8")) as unknown);
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value as StatesScene;
}

const NAMES = ["states-order-payment", "states-live-socket", ...readdirSync(fixtures).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")).sort()];

function shrink(r: Rect, by: number): Rect {
  return grow(r, -by);
}

function insidePill(p: Point, rect: Rect, radius: number, tolerance: number): boolean {
  const cy = rect.y + rect.height / 2;
  const x = Math.max(rect.x + radius, Math.min(rect.x + rect.width - radius, p.x));
  return Math.hypot(p.x - x, p.y - cy) < radius - tolerance;
}

function throughPill(samples: readonly Point[], rect: Rect, radius: number): boolean {
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1] as Point;
    const b = samples[i] as Point;
    for (let k = 0; k <= 4; k++) if (insidePill({ x: a.x + ((b.x - a.x) * k) / 4, y: a.y + ((b.y - a.y) * k) / 4 }, rect, radius, 1)) return true;
  }
  return false;
}

function violations(model: StatesModel, layout: StatesLayout): string[] {
  const out: string[] = [];
  const states = [...layout.states.entries()];
  const lines = [...layout.lines.values()];
  for (const line of lines) {
    for (const [id, geo] of states) {
      const own = id === line.from || id === line.to;
      if (throughPill(line.samples, geo.rect, geo.radius)) out.push(`${line.id} runs through the state ${id}`);
      if (polylineHitsRect(line.samples, geo.token)) out.push(`${line.id} runs through the token place of ${id}`);
      if (!own && rectPolylineDistance(geo.rect, line.samples) < SIZE.halo) out.push(`${line.id} passes within the halo of ${id}`);
      for (const sign of geo.signs) if (!own && polylineHitsRect(line.samples, sign)) out.push(`${line.id} runs through a sign of ${id}`);
    }
    for (const other of lines) if (other !== line && polylineHitsRect(line.samples, shrink(other.plate.rect, 0.5))) out.push(`${line.id} runs through the plate of ${other.id}`);
    if (layout.entry && polylineHitsRect(line.samples, shrink(layout.entry.rect, 1)) && line.to !== model.scene.start) out.push(`${line.id} runs through the entry arrow`);
  }
  for (const [id, geo] of states) {
    for (const [other, g] of states) {
      if (other === id) continue;
      if (overlaps(geo.token, g.token)) out.push(`token places of ${id} and ${other} overlap`);
      if (overlaps(geo.token, g.rect)) out.push(`token place of ${id} covers ${other}`);
      if (overlaps(geo.rect, g.rect)) out.push(`${id} and ${other} overlap`);
    }
    for (const line of lines) if (overlaps(geo.token, line.plate.rect)) out.push(`token place of ${id} overlaps the plate of ${line.id}`);
  }
  for (const line of lines) {
    for (const [id, geo] of states) if (overlaps(line.plate.rect, geo.rect)) out.push(`the plate of ${line.id} covers ${id}`);
    for (const other of lines) if (other !== line && overlaps(line.plate.rect, other.plate.rect)) out.push(`the plates of ${line.id} and ${other.id} overlap`);
    if (layout.entry && overlaps(line.plate.rect, layout.entry.rect)) out.push(`the plate of ${line.id} covers the entry arrow`);
  }
  return out;
}

function ends(layout: StatesLayout): Map<string, Point[]> {
  const out = new Map<string, Point[]>();
  for (const line of layout.lines.values()) {
    const first = line.corners[0] as Point;
    const last = line.corners[line.corners.length - 1] as Point;
    out.set(line.from, [...(out.get(line.from) ?? []), first]);
    out.set(line.to, [...(out.get(line.to) ?? []), last]);
  }
  return out;
}

describe("states: the layout meets the requirements of section 7.2 that a picture can be checked for", () => {
  it.each(NAMES)("%s: nothing is run through, places and plates stay clear (requirements 1 to 3, 12)", (name) => {
    const model = new StatesModel(load(name));
    const layout = computeStatesLayout(model, estimateMeasure);
    expect(layout.misses).toEqual([]);
    expect(violations(model, layout)).toEqual([]);
  });

  it.each(NAMES)("%s: ends on one state are at least 6 px apart (requirement 9)", (name) => {
    const layout = computeStatesLayout(new StatesModel(load(name)), estimateMeasure);
    for (const [id, points] of ends(layout)) {
      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          const a = points[i] as Point;
          const b = points[j] as Point;
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${name} ${id}`).toBeGreaterThanOrEqual(6);
        }
      }
    }
  });

  it.each(NAMES)("%s: layers read in the direction and keep their breadth-first order (section 7.1)", (name) => {
    const model = new StatesModel(load(name));
    const layout = computeStatesLayout(model, estimateMeasure);
    const along = (id: string) => (model.direction === "right" ? layout.states.get(id)?.rect.x : layout.states.get(id)?.rect.y) ?? 0;
    const across = (id: string) => (model.direction === "right" ? layout.states.get(id)?.rect.y : layout.states.get(id)?.rect.x) ?? 0;
    model.layers.forEach((layer, l) => {
      const next = model.layers[l + 1];
      for (const id of layer) for (const other of next ?? []) expect(along(id)).toBeLessThan(along(other));
      for (let i = 1; i < layer.length; i++) expect(across(layer[i - 1] as string)).toBeLessThan(across(layer[i] as string));
    });
  });

  it("the token's place is on the token side of its state, outside its pointing halo", () => {
    for (const name of ["states-order-payment", "states-live-socket"]) {
      const model = new StatesModel(load(name));
      const layout = computeStatesLayout(model, estimateMeasure);
      for (const geo of layout.states.values()) {
        if (model.direction === "right") {
          expect(geo.token.y - (geo.rect.y + geo.rect.height)).toBe(SIZE.gap);
          expect(geo.token.x + geo.token.width / 2).toBeCloseTo(geo.rect.x + geo.rect.width / 2, 6);
        } else {
          expect(geo.token.x - (geo.rect.x + geo.rect.width)).toBe(SIZE.gap);
          expect(geo.token.y + geo.token.height / 2).toBeCloseTo(geo.rect.y + geo.rect.height / 2, 6);
        }
      }
    }
  });

  it("loops sit on the before side with both ends there, and forward lines leave the forward side (requirements 5 and 7)", () => {
    const model = new StatesModel(load("illustration-right"));
    const layout = computeStatesLayout(model, estimateMeasure);
    const loop = layout.lines.get("c->c");
    const c = layout.states.get("c");
    expect(loop && c).toBeTruthy();
    if (!loop || !c) return;
    expect(loop.corners[0]?.y).toBeCloseTo(c.rect.y, 6);
    expect(loop.corners[loop.corners.length - 1]?.y).toBeCloseTo(c.rect.y, 6);
    expect((loop.corners[0]?.x ?? 0) < (loop.corners[loop.corners.length - 1]?.x ?? 0)).toBe(true);
    const forward = layout.lines.get("a->b");
    const a = layout.states.get("a");
    expect(forward?.corners[0]?.x).toBeGreaterThan((a?.rect.x ?? 0) + (a?.rect.width ?? 0) / 2);
  });

  it("the same scene gives the same picture", () => {
    const one = computeStatesLayout(new StatesModel(load("deploy-right")), estimateMeasure);
    const two = computeStatesLayout(new StatesModel(load("deploy-right")), estimateMeasure);
    expect(JSON.stringify([...two.lines.values()])).toBe(JSON.stringify([...one.lines.values()]));
  });
});

function runLength(a: readonly Point[], b: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < a.length; i++) {
    for (let j = 1; j < b.length; j++) {
      const p = a[i - 1] as Point;
      const q = a[i] as Point;
      const r = b[j - 1] as Point;
      const t = b[j] as Point;
      if (Math.abs(p.y - q.y) < 0.01 && Math.abs(r.y - t.y) < 0.01 && Math.abs(p.y - r.y) < 6) total += Math.max(0, Math.min(Math.max(p.x, q.x), Math.max(r.x, t.x)) - Math.max(Math.min(p.x, q.x), Math.min(r.x, t.x)));
      if (Math.abs(p.x - q.x) < 0.01 && Math.abs(r.x - t.x) < 0.01 && Math.abs(p.x - r.x) < 6) total += Math.max(0, Math.min(Math.max(p.y, q.y), Math.max(r.y, t.y)) - Math.max(Math.min(p.y, q.y), Math.min(r.y, t.y)));
    }
  }
  return total;
}

function sharedRuns(layout: StatesLayout): string[] {
  const lines = [...layout.lines.values()];
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i] as LineGeo;
      const b = lines[j] as LineGeo;
      if (runLength(a.corners, b.corners) > 0) out.push(`${a.id} and ${b.id}`);
    }
  }
  return out;
}

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generated(seed: number): Json {
  const next = seeded(seed);
  const text = (max: number): string => {
    const length = 3 + Math.floor(next() * (max - 2));
    let out = "";
    for (let i = 0; i < length; i++) out += "abcdefghijklmnopqrstuvwxyz"[Math.floor(next() * 26)];
    return length > 7 && next() < 0.5 ? `${out.slice(0, Math.floor(length / 2))} ${out.slice(Math.floor(length / 2) + 1)}` : out;
  };
  const count = 3 + Math.floor(next() * 5);
  const direction = next() < 0.5 ? "right" : "down";
  const states = Array.from({ length: count }, (_, i) => ({ id: `s${String(i)}`, label: text(16), ...(next() < 0.35 ? { sublabel: text(20) } : {}) }));
  const wanted = Math.min(14, count + 2 + Math.floor(next() * (count + 5)));
  const transitions: Json[] = [];
  const used = new Set<string>();
  for (let i = 0; i < wanted; i++) {
    const a = Math.floor(next() * count);
    const b = i < count - 1 ? i + 1 : Math.floor(next() * count);
    const from = i < count - 1 ? Math.min(a, i) : a;
    const key = `${String(from)}-${String(b)}`;
    if (i >= count - 1 && used.has(key)) continue;
    used.add(key);
    transitions.push({ from: `s${String(from)}`, to: `s${String(b)}`, ...(from === b ? { id: `loop-s${String(from)}` } : {}), ...(next() < 0.7 ? { label: text(16) } : {}) });
  }
  return { version: 1, template: "states", title: "T", direction, item: text(16), start: "s0", states, transitions, steps: [{ at: "s0" }, { at: "s1" }, { say: "x" }, { say: "y" }] };
}

describe("states: requirement 4 and the plates hold on every fixture and on generated scenes (section 7.2)", () => {
  it.each(NAMES)("%s: no two lines share a run closer than 6 px", (name) => {
    expect(sharedRuns(computeStatesLayout(new StatesModel(load(name)), estimateMeasure))).toEqual([]);
  });

  it("300 generated scenes of 3 to 8 states and up to 14 transitions: every plate is placed, nothing is run through, no two lines lie on each other", () => {
    let checked = 0;
    const failures: string[] = [];
    for (let seed = 1; seed <= 300; seed++) {
      const result = validateScene(generated(seed));
      if (!result.ok) continue;
      const model = new StatesModel(result.value as StatesScene);
      const layout = computeStatesLayout(model, estimateMeasure);
      checked++;
      const flaws = [...layout.misses.map((id) => `plate of ${id} not placed`), ...violations(model, layout), ...sharedRuns(layout).map((pair) => `${pair} share a run`)];
      if (flaws.length > 0) failures.push(`seed ${String(seed)}: ${flaws.slice(0, 3).join("; ")}`);
    }
    expect(checked).toBeGreaterThan(50);
    expect(failures).toEqual([]);
  }, 180000);
});

describe("states: the joins of the token's path keep clear of the plates of other transitions where a way round exists (section 7.1)", () => {
  it("states-live-socket: the token going round the loop try-again never covers the plate of give-up", () => {
    const layout = computeStatesLayout(new StatesModel(load("states-live-socket")), estimateMeasure);
    const loop = layout.lines.get("try-again");
    const other = layout.lines.get("give-up");
    expect(loop && other).toBeTruthy();
    if (!loop || !other) return;
    expect(polylineHitsRect(loop.travel, grow(other.plate.rect, 14))).toBe(false);
  });
});
