import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { insideEstimate } from "../src/templates/anatomy/budget.js";
import { layoutOf, type AnLayout } from "../src/templates/anatomy/layout.js";
import { L } from "../src/templates/anatomy/metrics.js";
import { example, type Json } from "./helpers.js";
import { edited, engineOf, invoiceScene, poolScene } from "./anatomy-fixtures.js";

function layoutFor(input: Json): { layout: AnLayout; picture: { w: number; h: number } } {
  const engine = engineOf(input);
  const sk = insideEstimate(engine.scene, engine.scene.steps);
  return { layout: layoutOf({ instance: engine.instance, steps: engine.scene.steps, measure: estimateMeasure }), picture: sk.picture };
}

function fixture(file: string): Json {
  return JSON.parse(readFileSync(`test/fixtures/anatomy/${file}`, "utf8")) as Json;
}

const SCENES: [string, () => Json][] = [
  ["pool", poolScene],
  ["invoice", invoiceScene],
  ["no-rule", () => example("anatomy-pool-uncertain-side") && fixture("readouts-no-rule.json")],
  ...readdirSync("test/fixtures/anatomy").map((file): [string, () => Json] => [file.replace(".json", ""), () => fixture(file)]),
];

function inside(outer: Rect, rect: Rect, by = 0.5): boolean {
  return rect.x >= outer.x - by && rect.y >= outer.y - by && rect.x + rect.width <= outer.x + outer.width + by && rect.y + rect.height <= outer.y + outer.height + by;
}

function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

describe.each(SCENES)("anatomy layout: %s", (_name, make) => {
  const { layout, picture } = layoutFor(make());

  it("is the same picture for the same scene", () => {
    expect(JSON.stringify(layoutFor(make()).layout)).toBe(JSON.stringify(layout));
  });

  it("is no larger than the estimate of the contract, in label sizes", () => {
    expect(layout.size.width / L).toBeLessThanOrEqual(picture.w + 0.5);
    expect(layout.size.height / L).toBeLessThanOrEqual(picture.h + 0.5);
  });

  it("holds every body inside the card, in bands from the top, 1.2 label sizes apart", () => {
    const bodies: Rect[] = [...[...layout.parts.values()].map((part) => part.rect), ...(layout.rule ? [layout.rule.rect] : []), ...[...layout.readouts.values()].map((box) => box.rect), ...(layout.decision ? [layout.decision.rect] : [])];
    for (const body of bodies) expect(inside(layout.card, body)).toBe(true);
    const bands = [[...layout.parts.values()][0]?.rect, layout.rule?.rect, [...layout.readouts.values()][0]?.rect, layout.decision?.rect].filter((rect): rect is Rect => rect !== undefined);
    for (let i = 1; i < bands.length; i++) {
      const above = bands[i - 1] as Rect;
      const below = bands[i] as Rect;
      expect(below.y).toBeGreaterThanOrEqual(above.y + above.height + 1.2 * L - 0.5);
    }
    expect(bands[0]?.y).toBeCloseTo(layout.title.height + 1.2 * L, 5);
  });

  it("stands parts side by side, as wide as the widest, 1.2 apart, each with one line for every figure name", () => {
    const parts = [...layout.parts.values()];
    for (let i = 1; i < parts.length; i++) {
      const a = parts[i - 1];
      const b = parts[i];
      expect(b?.rect.x).toBeCloseTo((a?.rect.x ?? 0) + (a?.rect.width ?? 0) + 1.2 * L, 5);
      expect(b?.rect.width).toBeCloseTo(a?.rect.width ?? 0, 5);
    }
    const names = parts.map((part) => part.lines.map((line) => line.name).join(","));
    expect(new Set(names).size).toBe(1);
    for (const part of parts) for (const line of part.lines) expect(inside(part.rect, line.rect)).toBe(true);
  });

  it("keeps every figure text inside the part, so that none is cut", () => {
    for (const part of layout.parts.values()) for (const line of part.lines) expect(line.right).toBeLessThanOrEqual(part.rect.x + part.rect.width);
    for (const box of layout.readouts.values()) expect(box.right).toBeLessThanOrEqual(box.rect.x + box.rect.width);
  });

  it("puts the terms of the rule inside it, the evaluated row under the symbolic row, aligned on the first equals sign", () => {
    const rule = layout.rule;
    if (!rule) return;
    for (const rect of layout.terms.values()) expect(inside(rule.rect, rect, 2)).toBe(true);
    if (!rule.evaluated) return;
    expect(rule.evaluated.origin.y).toBeGreaterThan(rule.symbolic.origin.y + rule.symbolic.row.h * L - 0.5);
    if (rule.symbolic.row.left !== null && rule.evaluated.row.left !== null) {
      expect(rule.symbolic.origin.x + rule.symbolic.row.left * L).toBeCloseTo(rule.evaluated.origin.x + rule.evaluated.row.left * L, 5);
    }
    expect(inside(rule.rect, { x: rule.evaluated.origin.x, y: rule.evaluated.origin.y, width: rule.evaluated.row.w * L, height: rule.evaluated.row.h * L }, 1)).toBe(true);
  });

  it("stands ghosts in a column right of the card, 1.2 from it, without overlap, inside the picture", () => {
    const ghosts = [...layout.ghosts.values()];
    for (const ghost of ghosts) {
      expect(ghost.x).toBeCloseTo(layout.card.width + 1.2 * L, 5);
      expect(ghost.y).toBeGreaterThanOrEqual(0);
      expect(ghost.y + ghost.height).toBeLessThanOrEqual(layout.size.height + 0.5);
    }
    for (const a of ghosts) for (const b of ghosts) if (a !== b) expect(overlap(a, b)).toBe(false);
  });

  it("keeps the arrows between the bodies they join", () => {
    if (layout.across) expect(layout.across.b.x).toBeGreaterThan(layout.across.a.x);
    if (layout.down) expect(layout.down.b.y).toBeGreaterThan(layout.down.a.y);
  });
});

describe("anatomy layout: particular rules", () => {
  it("a ghost stands level with the middle of its object", () => {
    const { layout } = layoutFor(poolScene());
    const ghost = layout.ghosts.get("zero");
    const decision = layout.decision?.rect;
    expect(ghost && decision ? ghost.y + ghost.height / 2 : 0).toBeCloseTo(decision ? decision.y + decision.height / 2 : 0, 0);
  });

  it("two ghosts that would overlap are moved down, in the order of ghosts", () => {
    const scene = edited(poolScene(), (s) => (s["ghosts"] as Json[]).push({ id: "also", of: "total", label: "also", sublabel: "and a second line", hidden: true }));
    scene["steps"] = [{ say: "x", show: ["zero", "also"] }];
    const { layout } = layoutFor(scene);
    const [a, b] = [layout.ghosts.get("zero"), layout.ghosts.get("also")];
    expect(a && b && overlap(a, b)).toBe(false);
    expect((b?.y ?? 0) >= (a?.y ?? 0) + (a?.height ?? 0)).toBe(true);
  });

  it("the callout margin is kept only when a step has a callout", () => {
    const withMargin = layoutFor(poolScene()).layout;
    const without = layoutFor(edited(poolScene(), (s) => ((s["steps"] as Json[]).forEach((step) => delete (step as Json)["callout"])))).layout;
    expect(withMargin.size.width - without.size.width).toBeCloseTo(16.6 * L, 5);
  });

  it("a rule is reserved its evaluated row from the start, so nothing moves when it is drawn", () => {
    const { layout } = layoutFor(poolScene());
    expect(layout.rule?.evaluated).not.toBeNull();
    expect(layout.decision?.rect.y).toBeGreaterThan((layout.rule?.rect.y ?? 0) + (layout.rule?.rect.height ?? 0));
  });

  it("every object of a model has a region for the camera", () => {
    const engine = engineOf(poolScene());
    const layout = layoutOf({ instance: engine.instance, steps: engine.scene.steps, measure: estimateMeasure });
    expect(layout.figures.size).toBe(6);
    expect(layout.terms.size).toBe(2);
    expect(layout.readouts.size).toBe(3);
  });
});
