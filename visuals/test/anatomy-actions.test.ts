import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import type { Action } from "../src/core/timeline.js";
import type { Json } from "./helpers.js";
import { edited, engineOf, invoiceScene, poolScene, withStep } from "./anatomy-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("anatomy: the worked timing of section 18", () => {
  it("pool steps[3]: the rule is evaluated", () =>
    expect(stepOf(poolScene(), 3)).toEqual({ rows: ["focus [rule,total] 0+800", "evaluate:rule [rule] 0+800"], minMs: 800 }));

  it("pool steps[4]: a decision and a verdict", () =>
    expect(stepOf(poolScene(), 4)).toEqual({ rows: ["set:floor [floor] 0+800", "focus [decision,stored] 0+800", "decide:decision [decision] 0+800"], minMs: 800 }));

  it("invoice steps[4]: three figures change in the chapter After", () =>
    expect(stepOf(invoiceScene(), 4)).toEqual({
      rows: ["set:calls [calls] 0+800", "focus [calls,total] 0+800", "figure:calls.price [calls.price] 0+800", "figure:calls.value [calls.value] 0+800", "figure:total [total] 0+800"],
      minMs: 800,
    }));
});

describe("anatomy: the actions of a step", () => {
  it("figure, evaluate and decide come after token and before the table kinds, in this order", () => {
    const kinds = engineOf(poolScene()).kinds;
    const rank = (kind: string) => kinds.get(kind) ?? -1;
    expect(rank("figure")).toBeGreaterThan(rank("token"));
    expect(rank("figure")).toBeLessThan(rank("evaluate"));
    expect(rank("evaluate")).toBeLessThan(rank("decide"));
    expect(rank("decide")).toBeLessThan(rank("insert"));
  });

  it("an entry that changes nothing is still an action", () => {
    const step = stepOf(withStep(1, { figures: { "a.price": "$612" } }), 1);
    expect(step.rows).toContain("figure:a.price [a.price] 0+800");
  });

  it("evaluate and decide start together", () => {
    const both = stepOf(withStep(3, { decide: { decision: "skip" } }), 3);
    expect(both.rows.filter((row) => row.startsWith("evaluate") || row.startsWith("decide")).map((row) => row.split(" ").slice(-1)[0])).toEqual(["0+800", "0+800"]);
  });

  it("a step with a camera starts the figures at 800", () => {
    const step = stepOf(withStep(3, { camera: ["rule"] }), 3);
    expect(step.rows).toContain("evaluate:rule [rule] 800+800");
    expect(step.minMs).toBe(1600);
  });

  it("the engine reports one action for each entry, in the order of the map", () => {
    const scene = edited(invoiceScene(), (s) => (((s["steps"] as Json[])[4] as Json)["figures"] = { total: "$1", "calls.price": "$2" }));
    const engine = engineOf(scene);
    const ids = engine.seeds(4).filter((seed) => seed.kind === "figure").map((seed) => seed.id);
    expect(ids).toEqual(["figure:total", "figure:calls.price"]);
  });

  it("every step of the examples can be listed", () => {
    for (const scene of [poolScene(), invoiceScene()]) expect(listSteps(scene).length).toBe((scene["steps"] as unknown[]).length);
  });
});
