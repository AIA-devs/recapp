import { describe, expect, it } from "vitest";
import { inflate, overlapArea, type Rect } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { computeFlowLayout, type FlowLayout } from "../src/templates/flow/layout.js";
import type { FlowModel } from "../src/templates/flow/model.js";
import { flowEngine } from "./flow-fixtures.js";
import { generateScene } from "../scripts/generate.js";
import { baseScene, clone, example, type Json } from "./helpers.js";
import { readFileSync, readdirSync } from "node:fs";
import { SPACING } from "../src/layout/layered.js";

const MODEL_DIR = new URL("./fixtures/model-written/", import.meta.url);
const MODEL_SCENES: [string, Json][] = readdirSync(MODEL_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => [f, JSON.parse(readFileSync(new URL(f, MODEL_DIR), "utf8")) as Json]);

function layoutOf(input: unknown): { layout: FlowLayout; model: FlowModel } {
  const engine = flowEngine(input);
  return { layout: computeFlowLayout(engine.model, estimateMeasure, 16 / 9), model: engine.model };
}

function contains(outer: Rect, inner: Rect): boolean {
  return inner.x >= outer.x - 0.01 && inner.y >= outer.y - 0.01 && inner.x + inner.width <= outer.x + outer.width + 0.01 && inner.y + inner.height <= outer.y + outer.height + 0.01;
}

function onBorder(rect: Rect, p: { x: number; y: number }): boolean {
  const tol = 0.6;
  const inside = p.x >= rect.x - tol && p.x <= rect.x + rect.width + tol && p.y >= rect.y - tol && p.y <= rect.y + rect.height + tol;
  const depth = Math.min(Math.abs(p.x - rect.x), Math.abs(p.x - rect.x - rect.width), Math.abs(p.y - rect.y), Math.abs(p.y - rect.y - rect.height));
  return inside && depth < Math.max(rect.width, rect.height) / 2;
}

function checkLayout(layout: FlowLayout, model: FlowModel): void {
  for (const [key, level] of layout.levels) {
    const L = level.layout;
    const nodes = [...L.nodes.entries()];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const [a, ra] = nodes[i] as [string, Rect];
        const [b, rb] = nodes[j] as [string, Rect];
        expect(overlapArea(inflate(ra, 6), rb), `nodes ${a} and ${b} overlap on level "${key}"`).toBe(0);
      }
    }
    const labels = [...L.edges.values()].filter((e) => e.label && e.labelAside);
    for (const edge of labels) {
      for (const box of [edge.label, edge.labelAside] as Rect[]) {
        for (const [id, rect] of nodes) expect(overlapArea(box, rect), `label of ${edge.id} sits on node ${id}`).toBe(0);
        for (const other of labels) {
          if (other === edge) continue;
          expect(overlapArea(box, other.label as Rect), `labels of ${edge.id} and ${other.id} overlap`).toBe(0);
        }
      }
    }
    const groups = [...L.groupParts.entries()];
    for (const [gid, parts] of groups) {
      for (const [id, rect] of nodes) {
        const member = model.get(id)?.group === gid;
        if (member) expect(parts.some((frame) => contains(frame, rect)), `${id} outside its group ${gid}`).toBe(true);
        else for (const frame of parts) expect(overlapArea(frame, rect), `${id} inside group ${gid} it does not belong to`).toBe(0);
      }
      for (const [other, otherParts] of groups) {
        if (other === gid) continue;
        for (const frame of parts) for (const rect of otherParts) expect(overlapArea(frame, rect), `groups ${gid} and ${other} overlap`).toBe(0);
      }
    }
    for (const edge of L.edges.values()) {
      const object = model.get(edge.id);
      const from = L.nodes.get(object?.ends?.[0] ?? "");
      const to = L.nodes.get(object?.ends?.[1] ?? "");
      expect(from && onBorder(from, edge.start), `${edge.id} does not start on its node`).toBe(true);
      expect(to && onBorder(to, edge.end), `${edge.id} does not end on its node`).toBe(true);
    }
  }
}

describe("layout of the examples", () => {
  for (const name of ["flow-order-emails", "flow-two-databases", "deck-catalog-cache"]) {
    it(`${name}: nothing overlaps, frames hold exactly their members, edges end on their nodes`, () => {
      const { layout, model } = layoutOf(example(name));
      checkLayout(layout, model);
    });
  }

  for (const [name, scene] of MODEL_SCENES) {
    it(`model-written ${name}: nothing overlaps, frames hold exactly their members, edges end on their nodes`, () => {
      const { layout, model } = layoutOf(scene);
      checkLayout(layout, model);
    });
  }

  it("is deterministic", () => {
    const a = layoutOf(example("flow-order-emails")).layout;
    const b = layoutOf(example("flow-order-emails")).layout;
    expect(JSON.stringify([...a.levels.values()].map((l) => [[...l.layout.nodes], [...l.layout.edges], [...l.layout.groups]]))).toBe(
      JSON.stringify([...b.levels.values()].map((l) => [[...l.layout.nodes], [...l.layout.edges], [...l.layout.groups]])),
    );
  });

  it("places hidden objects too, so nothing moves when they appear", () => {
    const shown = clone(example("flow-two-databases"));
    for (const list of ["nodes", "edges"]) for (const item of shown[list] as Json[]) delete item["hidden"];
    const a = layoutOf(example("flow-two-databases")).layout.levels.get("")?.layout;
    const b = layoutOf(shown).layout.levels.get("")?.layout;
    expect([...(a?.nodes ?? [])]).toEqual([...(b?.nodes ?? [])]);
    expect([...(a?.edges ?? [])]).toEqual([...(b?.edges ?? [])]);
  });

  it("sizes a node for the longest label it has at any step", () => {
    const short = baseScene();
    const long = clone(short);
    (long["steps"] as Json[])[2] = { set: { db: { label: "A much longer database label" } } };
    const a = layoutOf(short).layout.nodes.get("db");
    const b = layoutOf(long).layout.nodes.get("db");
    expect((b?.width ?? 0) > (a?.width ?? 0)).toBe(true);
  });

  it("gives an open node a frame that holds its inner flow at full size, centred on the node", () => {
    const { layout } = layoutOf(example("flow-order-emails"));
    const inner = layout.levels.get("api");
    const node = layout.rects.get("api");
    const frame = layout.frames.get("api");
    expect(inner && node && frame).toBeTruthy();
    if (!inner || !node || !frame) return;
    expect(contains(frame.rect, { x: inner.x, y: inner.y, width: inner.layout.width, height: inner.layout.height })).toBe(true);
    expect(Math.abs(frame.rect.x + frame.rect.width / 2 - (node.x + node.width / 2))).toBeLessThan(0.5);
    expect(Math.abs(frame.rect.y + frame.rect.height / 2 - (node.y + node.height / 2))).toBeLessThan(0.5);
    for (const [edge, stubs] of layout.stubs) {
      const stub = stubs.get("api");
      if (!stub) continue;
      expect(overlapArea(stub.nameRect, frame.rect), `the name on the stub of ${edge} sits on the frame`).toBe(0);
    }
  });
});

describe("layout of generated scenes", () => {
  const cases: [string, Parameters<typeof generateScene>[0]][] = [];
  for (let seed = 1; seed <= 12; seed++) cases.push([`seed ${String(seed)}, right`, { nodes: 4 + ((seed * 7) % 20), edges: 3 + ((seed * 11) % 30), groups: seed % 5, seed, direction: "right" }]);
  for (let seed = 13; seed <= 20; seed++) cases.push([`seed ${String(seed)}, down`, { nodes: 4 + ((seed * 5) % 16), edges: 3 + ((seed * 3) % 24), groups: seed % 4, seed, direction: "down" }]);
  cases.push(["hard limits, right", { nodes: 30, edges: 60, groups: 8, seed: 99, direction: "right" }]);
  cases.push(["hard limits, down", { nodes: 30, edges: 60, groups: 8, seed: 98, direction: "down" }]);
  it.each(cases)("%s", (_name, options) => {
    const { layout, model } = layoutOf(generateScene(options));
    checkLayout(layout, model);
  });
});

function allCases(): [string, unknown][] {
  const cases: [string, unknown][] = [["flow-order-emails", example("flow-order-emails")], ["flow-two-databases", example("flow-two-databases")], ["deck-catalog-cache", example("deck-catalog-cache")]];
  for (const [name, scene] of MODEL_SCENES) cases.push([`model ${name}`, scene]);
  for (let seed = 1; seed <= 10; seed++) cases.push([`generated ${String(seed)}`, generateScene({ nodes: 6 + seed, edges: 8 + seed, groups: 1 + (seed % 4), seed: 500 + seed, direction: seed % 3 === 0 ? "down" : "right" })]);
  return cases;
}

describe("what the picture must read like", () => {
  it.each(MODEL_SCENES)("%s: a group that calls another lies before it in the main direction", (_name, scene) => {
    const { layout, model } = layoutOf(scene);
    const level = layout.levels.get("")?.layout;
    if (!level) throw new Error("no top level");
    const right = level.direction === "right";
    const pairs = new Map<string, number>();
    for (const object of model.objects.values()) {
      if (object.type !== "edge" || !object.ends || object.level !== null) continue;
      const a = model.get(object.ends[0])?.group;
      const b = model.get(object.ends[1])?.group;
      if (!a || !b || a === b) continue;
      pairs.set(`${a}>${b}`, (pairs.get(`${a}>${b}`) ?? 0) + 1);
    }
    for (const [key, count] of pairs) {
      const [a, b] = key.split(">") as [string, string];
      if ((pairs.get(`${b}>${a}`) ?? 0) >= count) continue;
      const ra = level.groups.get(a) as Rect;
      const rb = level.groups.get(b) as Rect;
      const end = right ? ra.x + ra.width : ra.y + ra.height;
      const start = right ? rb.x : rb.y;
      expect(end, `${a} should end before ${b} starts`).toBeLessThanOrEqual(start);
    }
  });

  it.each(allCases())("%s: frames wrap their members with an even margin", (_name, input) => {
    const { layout, model } = layoutOf(input);
    for (const level of layout.levels.values()) {
      const L = level.layout;
      const right = L.direction === "right";
      for (const [id, frame] of [...L.groupParts.entries()].flatMap(([gid, parts]) => parts.map((part) => [gid, part] as const))) {
        const members = [...L.nodes.entries()].filter(([node, r]) => model.get(node)?.group === id && contains(frame, r)).map(([, r]) => r);
        if (members.length === 0) continue;
        const box = members.reduce((acc, r) => ({ x: Math.min(acc.x, r.x), y: Math.min(acc.y, r.y), right: Math.max(acc.right, r.x + r.width), bottom: Math.max(acc.bottom, r.y + r.height) }), { x: Infinity, y: Infinity, right: -Infinity, bottom: -Infinity });
        const left = box.x - frame.x;
        const rightMargin = frame.x + frame.width - box.right;
        const top = box.y - frame.y;
        const bottom = frame.y + frame.height - box.bottom;
        const across = right ? [top - SPACING.groupHeader, bottom] : [left, rightMargin];
        const along = right ? [left, rightMargin] : [top - SPACING.groupHeader, bottom];
        for (const margin of [...across, ...along]) expect(margin).toBeGreaterThanOrEqual(SPACING.groupPad - 0.5);
        // What the layout holds today: 32.1 px at most (model api-created-at, Backend).
        if (right) expect(Math.abs((across[0] ?? 0) - (across[1] ?? 0)), `${id}: margins across differ`).toBeLessThan(SPACING.groupPad * 3 + 3);
        expect(Math.min(...along), `${id}: frame much wider than its nodes`).toBeLessThan(SPACING.groupPad * 3 + 60);
      }
    }
  });

  it.each(allCases())("%s: nodes outside a frame keep node clearance from it", (_name, input) => {
    const { layout, model } = layoutOf(input);
    for (const level of layout.levels.values()) {
      for (const [id, parts] of level.layout.groupParts) {
        for (const frame of parts) {
          for (const [node, rect] of level.layout.nodes) {
            if (model.get(node)?.group === id) continue;
            expect(overlapArea(inflate(frame, SPACING.frameClear - 0.5), rect), `${node} too close to frame ${id}`).toBe(0);
          }
        }
      }
    }
  });

  it.each(allCases())("%s: edges of one node leave from separate points", (_name, input) => {
    const { layout } = layoutOf(input);
    for (const level of layout.levels.values()) {
      const starts = new Map<string, { x: number; y: number }[]>();
      for (const edge of level.layout.edges.values()) {
        for (const p of [edge.start, edge.end]) {
          const key = `${Math.round(p.x)}|${Math.round(p.y)}`;
          starts.set(key, [...(starts.get(key) ?? []), p]);
        }
      }
      for (const [key, list] of starts) expect(list.length, `two edges meet a node at ${key}`).toBe(1);
    }
  });

  it.each(allCases())("%s: an edge runs straight under the whole width of its label", (_name, input) => {
    const { layout } = layoutOf(input);
    for (const level of layout.levels.values()) {
      for (const edge of level.layout.edges.values()) {
        if (!edge.label) continue;
        const horizontal = edge.axis === "horizontal";
        const label = edge.label;
        const straight = edge.segments.some((s) => {
          const flat = horizontal ? s.every((p) => Math.abs(p.y - (s[0]?.y ?? 0)) < 0.01) : s.every((p) => Math.abs(p.x - (s[0]?.x ?? 0)) < 0.01);
          if (!flat) return false;
          const lo = Math.min(...s.map((p) => (horizontal ? p.x : p.y)));
          const hi = Math.max(...s.map((p) => (horizontal ? p.x : p.y)));
          return horizontal ? lo <= label.x + 0.5 && hi >= label.x + label.width - 0.5 : lo <= label.y + 0.5 && hi >= label.y + label.height - 0.5;
        });
        expect(straight, `${edge.id} bends under its label`).toBe(true);
      }
    }
  });
});
