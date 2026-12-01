import { describe, expect, it } from "vitest";
import { example, type Json } from "./helpers.js";
import { edit, railsScene, trEngine, withSteps } from "./threshold-rails-fixtures.js";
import type { TrEngine } from "../src/templates/threshold-rails/engine.js";

function standings(engine: TrEngine, step: number): string[] {
  return engine.state(step).moment.judgements.map((entry) => `${entry.id} ${entry.applied ?? "-"} ${entry.meets === null ? "gap" : entry.meets ? "meets" : "misses"} ${entry.standing ? "in" : "out"}${entry.carried ? ` ${entry.carried}` : ""}`);
}

function drawn(engine: TrEngine, step: number): string[] {
  return [...engine.state(step).drawn].filter((id) => id.startsWith("n") && id !== "enter");
}

describe("threshold-rails: the standing of section 18", () => {
  const engine = trEngine(example("threshold-rails-price-source"));

  it("price-source with carry false: a failed read resets, n2 and n3 are judged against enter", () => {
    expect(standings(engine, 3)).toEqual(["n0 enter meets in", "n1 - gap out reset", "n2 enter misses out", "n3 enter misses out"]);
  });

  it("price-source with carry true: the gap keeps the standing and n2 and n3 are judged against stay", () => {
    expect(standings(engine, 5)).toEqual(["n0 enter meets in", "n1 - gap in kept", "n2 stay meets in", "n3 stay meets in"]);
  });

  it("every iteration is judged at every step, plotted or not", () => {
    expect(standings(engine, 0)).toHaveLength(4);
    expect(standings(engine, 0)[2]).toBe("n2 enter misses out");
  });

  it("the cursor plots the iterations up to the named one; start plots none, end all", () => {
    expect(drawn(engine, -1)).toEqual([]);
    expect(drawn(engine, 0)).toEqual([]);
    expect(drawn(engine, 1)).toEqual(["n0"]);
    expect(drawn(engine, 3)).toEqual(["n0", "n1", "n2"]);
    expect(drawn(engine, 4)).toEqual(["n0"]);
    expect(drawn(engine, 7)).toEqual(["n0", "n1", "n2", "n3"]);
    const start = trEngine(withSteps([{ upto: "end" }, { upto: "start" }], railsScene()));
    expect(drawn(start, 0)).toHaveLength(4);
    expect(drawn(start, 1)).toEqual([]);
  });

  it("upto and carry last until a step changes them", () => {
    expect(engine.state(2).lasting).toEqual({ carry: false, plotted: 2 });
    expect(engine.state(4).lasting).toEqual({ carry: true, plotted: 1 });
    expect(engine.state(6).lasting).toEqual({ carry: true, plotted: 3 });
    expect(engine.state(7).lasting).toEqual({ carry: true, plotted: 4 });
  });

  it("carry null returns to the carry of the scene", () => {
    const back = trEngine(withSteps([{ carry: true, upto: "end" }, { carry: null }, { say: "Same." }]));
    expect(back.state(0).lasting.carry).toBe(true);
    expect(back.state(1).lasting.carry).toBe(false);
    expect(back.state(2).lasting.carry).toBe(false);
  });

  it("the standing words and start: a scene that starts in", () => {
    const start = trEngine(edit((scene) => (scene["standing"] = { in: "source", out: "no source", start: "in" })));
    expect(standings(start, 3)).toEqual(["n0 stay meets in", "n1 - gap out reset", "n2 enter misses out", "n3 enter misses out"]);
    expect(standings(start, 7)).toEqual(["n0 stay meets in", "n1 - gap in kept", "n2 stay meets in", "n3 stay meets in"]);
  });
});

describe("threshold-rails: the rule", () => {
  const rules = (values: (number | null)[], rest: Json = {}): TrEngine => {
    const scene = railsScene();
    scene["ghosts"] = [];
    scene["iterations"] = values.map((value, i) => (value === null ? { id: `i${String(i)}`, label: String(i), failed: "failed" } : { id: `i${String(i)}`, label: String(i), value }));
    scene["steps"] = [{ upto: "end" }];
    return trEngine({ ...scene, ...rest });
  };

  it("a value equal to a rail meets it, with higher and with lower", () => {
    expect(standings(rules([100, 50]), 0)).toEqual(["i0 enter meets in", "i1 stay meets in"]);
    const lower = rules([1, 2, 2.1], { better: "lower", rails: [{ id: "enter", role: "enter", label: "enter", value: 1 }, { id: "stay", role: "stay", label: "stay", value: 2 }] });
    expect(standings(lower, 0)).toEqual(["i0 enter meets in", "i1 stay meets in", "i2 stay misses out"]);
  });

  it("the stay rail applies only while the standing is in", () => {
    expect(standings(rules([60, 130, 60, 60]), 0)).toEqual(["i0 enter misses out", "i1 enter meets in", "i2 stay meets in", "i3 stay meets in"]);
    expect(standings(rules([130, 40, 60]), 0)).toEqual(["i0 enter meets in", "i1 stay misses out", "i2 enter misses out"]);
  });

  it("with one rail every iteration is judged against enter", () => {
    const one = rules([130, 60], { rails: [{ id: "enter", role: "enter", label: "enter", value: 100 }] });
    expect(standings(one, 0)).toEqual(["i0 enter meets in", "i1 enter misses out"]);
  });

  it("a stay rail that is hidden is not applied, and showing it re-judges every plotted iteration", () => {
    const scene = railsScene();
    (scene["rails"] as Json[])[1] = { id: "stay", role: "stay", label: "stay", value: 50, hidden: true };
    scene["ghosts"] = [];
    scene["steps"] = [{ upto: "end", carry: true }, { show: ["stay"] }, { hide: ["stay"] }];
    const engine = trEngine(scene);
    expect(standings(engine, 0)).toEqual(["n0 enter meets in", "n1 - gap in kept", "n2 enter misses out", "n3 enter misses out"]);
    expect(standings(engine, 1)).toEqual(["n0 enter meets in", "n1 - gap in kept", "n2 stay meets in", "n3 stay meets in"]);
    expect(standings(engine, 2)).toEqual(standings(engine, 0));
  });

  it("two gaps in a row, a gap first", () => {
    expect(standings(rules([null, null, 130]), 0)).toEqual(["i0 - gap out reset", "i1 - gap out reset", "i2 enter meets in"]);
    const kept = rules([null, 130, null, null, 60], { carry: true });
    expect(standings(kept, 0)).toEqual(["i0 - gap out kept", "i1 enter meets in", "i2 - gap in kept", "i3 - gap in kept", "i4 stay meets in"]);
  });

  it("the verdict reads the numbers as written, never rounded text", () => {
    const close = rules([99.99999999999999, 100.00000000000001], { rails: [{ id: "enter", role: "enter", label: "enter", value: 100 }] });
    expect(standings(close, 0)).toEqual(["i0 enter misses out", "i1 enter meets in"]);
  });
});

describe("threshold-rails: visibility and references", () => {
  it("an iteration is not visible until the cursor reaches it, a rail and a ghost by show and hide", () => {
    const engine = trEngine(example("threshold-rails-price-source"));
    expect(engine.state(-1).drawn.has("n0")).toBe(false);
    expect(engine.state(0).drawn.has("enter")).toBe(true);
    expect(engine.state(5).drawn.has("lost")).toBe(false);
    expect(engine.state(6).drawn.has("lost")).toBe(true);
    expect(engine.state(7).drawn.has("lost")).toBe(false);
  });

  it("the state of a step does not depend on the steps shown before it", () => {
    const input = example("threshold-rails-price-source");
    const forward = trEngine(input);
    const again = trEngine(input);
    for (const step of [7, 2, 5, -1, 4, 0, 6, 3, 1]) {
      expect(again.state(step).lasting).toEqual(forward.state(step).lasting);
      expect([...again.state(step).drawn]).toEqual([...forward.state(step).drawn]);
      expect(standings(again, step)).toEqual(standings(forward, step));
    }
  });
});
