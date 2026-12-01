import { describe, expect, it } from "vitest";
import { mountWithHost } from "../src/delivery.js";
import { validateScene } from "../src/index.js";
import { schedule } from "../src/core/timeline.js";
import { FakeHost } from "./host.js";
import { visualOf } from "./selection-fixtures.js";
import { treeEngine } from "./tree-fixtures.js";
import type { Json } from "./helpers.js";

function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scene(seed: number): Json {
  const rnd = random(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)] as T;
  const ids: string[] = [];
  const parents = new Map<string, string | null>();
  const build = (depth: number, parent: string | null): Json => {
    const id = `n${String(ids.length)}`;
    ids.push(id);
    parents.set(id, parent);
    const out: Json = { id, label: `Node ${id}`, kind: pick(["folder", "file", "module", "component", "function", "generic"]) };
    if (rnd() < 0.4) out["sublabel"] = "sub";
    if (rnd() < 0.15) out["change"] = pick(["added", "changed", "removed"]);
    if (depth < 3 && ids.length < 22) {
      const count = Math.floor(rnd() * 4);
      const children = Array.from({ length: count }, () => (ids.length < 24 ? build(depth + 1, id) : null)).filter((child): child is Json => child !== null);
      if (children.length > 0) {
        out["children"] = children;
        if (rnd() < 0.3) out["collapsed"] = true;
      }
    }
    return out;
  };
  const nodes = Array.from({ length: 1 + Math.floor(rnd() * 2) }, () => build(0, null));
  const parentsOf = (id: string): string[] => {
    const out: string[] = [];
    for (let p = parents.get(id) ?? null; p !== null; p = parents.get(p) ?? null) out.push(p);
    return out;
  };
  const withChildren = ids.filter((id) => [...parents.values()].includes(id));
  const steps: Json[] = Array.from({ length: 6 }, () => {
    const step: Json = {};
    if (withChildren.length > 0 && rnd() < 0.7) {
      const expand = pick(withChildren);
      const collapse = pick(withChildren);
      if (rnd() < 0.5 && expand !== collapse) step["expand"] = [expand];
      if (rnd() < 0.5 && expand !== collapse) step["collapse"] = [collapse];
    }
    if (rnd() < 0.3) step["mark"] = { [pick(ids)]: pick(["added", "removed", "none"]) };
    if (rnd() < 0.3) step["set"] = { [pick(ids)]: { badge: "12", status: pick(["busy", "ok", "error", "off", "active"]) } };
    if (rnd() < 0.2) step["title"] = "A title";
    return step;
  });
  void parentsOf;
  return { version: 1, template: "tree", title: "Random", look: pick(["list", "tree"]), nodes, steps };
}

function expectFinite(root: Element): void {
  for (const el of root.querySelectorAll("*")) {
    for (const name of ["transform", "x", "y", "d", "opacity", "x1", "y1", "x2", "y2"]) {
      const value = el.getAttribute(name);
      if (value !== null) expect(value, `${el.tagName} ${name}`).not.toMatch(/NaN|undefined|Infinity/);
    }
  }
}

describe("tree: random scenes", () => {
  it("every frame of every step, full and reduced, is finite, and a drawn node is never half in the layout", () => {
    let valid = 0;
    for (let seed = 1; seed <= 40 && valid < 16; seed++) {
      const input = scene(seed);
      const result = validateScene(input);
      if (!result.ok) continue;
      valid++;
      const engine = treeEngine(input);
      for (let step = 0; step < engine.stepCount; step++) {
        for (const motion of ["full", "reduced"] as const) {
          const timeline = schedule(engine.seeds(step), { motion, kinds: engine.kinds });
          for (const t of [0, 250, 650, 3000]) {
            const frame = engine.frame(step, t, timeline, motion);
            for (const f of frame.objects.values()) {
              expect(f.visible).toBeGreaterThanOrEqual(0);
              expect(f.visible).toBeLessThanOrEqual(1);
            }
            for (const place of frame.places?.values() ?? []) expect(Number.isFinite(place.y)).toBe(true);
            for (const v of frame.twists.values()) expect(v).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
    expect(valid).toBeGreaterThan(8);
  }, 30000);

  it("mounted, each scene draws finite geometry at every step, played and sought", () => {
    let valid = 0;
    for (let seed = 100; seed <= 140 && valid < 8; seed++) {
      const input = scene(seed);
      if (!validateScene(input).ok) continue;
      valid++;
      const host = new FakeHost(1280, 720);
      const container = host.container();
      const mounted = mountWithHost(host, container, visualOf(input), { theme: "light" });
      host.frame();
      const root = container.querySelector(".rv-root") as Element;
      for (let step = 0; step < 6; step++) {
        mounted.goTo(step, { animate: false });
        for (const t of [0, 300, 700, 5000]) {
          mounted.viz.seek(step, t);
          host.frame();
          expectFinite(root);
        }
      }
      mounted.viz.destroy();
      host.window.close();
    }
    expect(valid).toBeGreaterThan(3);
  }, 30000);
});
