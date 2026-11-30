import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Point, Rect } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { validateScene } from "../src/scenes.js";
import { grow, overlaps, polylineHitsRect, rectPolylineDistance } from "../src/templates/states/geometry.js";
import { computeStatesLayout, SIZE, type StatesLayout } from "../src/templates/states/layout.js";
import { StatesModel } from "../src/templates/states/model.js";
import type { StatesScene } from "../src/templates/states/types.js";
import { example, examplesDir } from "./helpers.js";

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
