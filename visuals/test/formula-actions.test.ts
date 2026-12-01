import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import { schedule, TABLE_KINDS, type Action } from "../src/core/timeline.js";
import type { Json } from "./helpers.js";
import { formulaEngine, retryScene, windowScene, withStep } from "./formula-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("formula: the worked timing of section 18", () => {
  it("formula-block-window steps[1]: a value is put in, the result appears", () => {
    expect(stepOf(windowScene(), 1)).toEqual({ rows: ["appear:cap-result [cap-result] 0+800", "focus [] 0+800", "pulse:tb [tb] 0+300", "put:tb [tb] 0+800"], minMs: 800 });
  });

  it("formula-block-window steps[2]: a line appears, a term is struck", () => {
    expect(stepOf(windowScene(), 2)).toEqual({ rows: ["appear:base [base] 0+800", "focus [base,tb] 0+800", "strike:tb [tb] 0+800"], minMs: 800 });
  });

  it("formula-retry-budget steps[5]: a chapter with a struck term and a new line", () => {
    expect(stepOf(retryScene(), 5)).toEqual({ rows: ["appear:fixed [fixed] 0+800", "focus [six-result,fixed] 0+800", "strike:six-result [six-result] 0+800"], minMs: 800 });
  });
});

describe("formula: the action kinds (section 9)", () => {
  it("put and strike come between token and the table kinds, put first", () => {
    const kinds = formulaEngine(windowScene()).kinds;
    expect(kinds.get("put")).toBe((kinds.get("token") ?? -1) + 1);
    expect(kinds.get("strike")).toBe((kinds.get("put") ?? -1) + 1);
    expect(kinds.get(TABLE_KINDS[0])).toBeGreaterThan(kinds.get("strike") ?? Infinity);
  });

  it("each entry of put and strike is an action in the order of the map, at T0, 800 ms; a put sorts before a strike", () => {
    const scene = withStep({ put: { tb: 3 }, strike: { "cap-result": true, tb: true } }, 1);
    const step = stepOf(scene, 1);
    expect(step.rows).toEqual(["appear:cap-result [cap-result] 0+800", "focus [] 0+800", "pulse:tb [tb] 0+300", "put:tb [tb] 0+800", "strike:cap-result [cap-result] 0+800", "strike:tb [tb] 0+800"]);
  });

  it("an entry that changes nothing is still an action; so is one on a term that is not drawn", () => {
    expect(stepOf(withStep({ put: { tb: 2 } }, 2), 2).rows).toContain("put:tb [tb] 0+800");
    const hidden = stepOf(withStep({ strike: { "base-result": true } }, 1), 1);
    expect(hidden.rows).toContain("strike:base-result [base-result] 0+800");
    expect(hidden.minMs).toBe(800);
  });

  it("a step with a camera starts put and strike at T0 = 800", () => {
    const scene = withStep({ camera: ["tb"], put: { tb: 3 } }, 1);
    const step = stepOf(scene, 1);
    expect(step.rows).toContain("camera [tb] 0+800");
    expect(step.rows).toContain("put:tb [tb] 800+800");
    expect(step.minMs).toBe(1600);
  });

  it("with reduced motion every action is 200 ms", () => {
    const engine = formulaEngine(windowScene());
    const timeline = schedule(engine.seeds(2), { motion: "reduced", kinds: engine.kinds });
    expect(timeline.runEnd).toBe(200);
    expect(timeline.actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`)).toEqual(["appear:base 0+200", "focus 0+200", "strike:tb 0+200"]);
  });

  it("a step with nothing to change has no action and minMs 0", () => {
    const plain = { ...windowScene(), steps: [{ say: "One." }, { say: "Two." }, { say: "Three." }, { say: "Four." }] };
    expect(formulaEngine(plain).seeds(1)).toEqual([]);
    expect(stepOf(plain, 1)).toEqual({ rows: [], minMs: 0 });
  });
});
