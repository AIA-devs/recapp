import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import { schedule } from "../src/core/timeline.js";
import type { Action } from "../src/core/timeline.js";
import { example, type Json } from "./helpers.js";
import { engineOf, withSteps } from "./range-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("range: the worked timing of section 18", () => {
  const pool = example("range-pool-gap");
  const timeouts = example("range-request-timeouts");

  it("pool-gap steps[1]: the cursor moves into a gap, 1200 ms", () => expect(stepOf(pool, 1)).toEqual({ rows: ["cursor [] 0+1200"], minMs: 1200 }));

  it("pool-gap steps[3]: a tile appears, the badge goes, and the drain waits for the tile", () =>
    expect(stepOf(pool, 3)).toEqual({ rows: ["appear:t0 [t0] 0+800", "set:ticks [ticks] 0+800", "drain:above [t0] 800+1500"], minMs: 2300 }));

  it("timeouts steps[3]: a side is restored while the cursor moves, and the focus ends", () =>
    expect(stepOf(timeouts, 3)).toEqual({ rows: ["focus [] 0+800", "cursor [] 0+1200", "undrain:above [cut300] 0+800"], minMs: 1200 }));

  it("timeouts steps[1] and [4]: a tile appears and is drained into", () => {
    expect(stepOf(timeouts, 1)).toEqual({ rows: ["appear:cut300 [cut300] 0+800", "drain:above [cut300] 800+1500"], minMs: 2300 });
    expect(stepOf(timeouts, 4)).toEqual({ rows: ["appear:cut800 [cut800] 0+800", "drain:above [cut800] 800+1500"], minMs: 2300 });
  });

  it("a step with no action has no minMs; a step that shows two objects and focuses runs 800 ms", () => {
    expect(stepOf(pool, 0)).toEqual({ rows: [], minMs: 0 });
    expect(stepOf(pool, 5)).toEqual({ rows: ["appear:sum0 [sum0] 0+800", "appear:match0 [match0] 0+800", "focus [t0,sum0,match0] 0+800"], minMs: 800 });
  });
});

describe("range: the action kinds (section 9.2)", () => {
  it("cursor, drain and undrain come after the common kinds and in this order when they start together", () => {
    const steps = [{ show: ["t0", "t1"], drain: { above: "t0" } }, { drain: { above: null, below: "t1" }, focus: ["t1"] }];
    expect(stepOf(withSteps(steps), 1)).toEqual({ rows: ["focus [t1] 0+800", "drain:below [t1] 0+1500", "undrain:above [t0] 0+800"], minMs: 1500 });
  });

  it("within drain and undrain the order is that of the entries of drain", () => {
    const steps = [{ show: ["t0", "t1"], drain: { above: "t0", below: "t1" } }, { drain: { below: null, above: null } }];
    expect(stepOf(withSteps(steps), 0).rows).toEqual(["appear:t0 [t0] 0+800", "appear:t1 [t1] 0+800", "drain:above [t0] 800+1500", "drain:below [t1] 800+1500"]);
    expect(stepOf(withSteps(steps), 1).rows).toEqual(["undrain:below [t1] 0+800", "undrain:above [t0] 0+800"]);
  });

  it("a camera or an appear moves the start of a mover: the cursor starts at T1 after T0 and the appearances", () => {
    expect(stepOf(withSteps([{ cursor: 50, camera: ["a"] }]), 0)).toEqual({ rows: ["camera [a] 0+800", "cursor [] 800+1200"], minMs: 2000 });
    expect(stepOf(withSteps([{ cursor: 50, camera: ["a"], show: ["d"] }]), 0)).toEqual({ rows: ["camera [a] 0+800", "appear:d [d] 800+800", "cursor [] 1600+1200"], minMs: 2800 });
  });

  it("a set, a mark or a pulse on the tile at the step of its drain starts at T0, with the others", () => {
    const steps = [{ show: ["t0"], drain: { above: "t0" }, set: { t0: { badge: "new" } }, pulse: ["t0"] }];
    const out = stepOf(withSteps(steps), 0);
    expect(out.rows).toContain("set:t0 [t0] 0+800");
    expect(out.rows).toContain("pulse:t0 [t0] 0+300");
    expect(out.rows).toContain("drain:above [t0] 800+1500");
  });

  it("a drain into a side restored in the same step is an undrain, and a drain entry that changes nothing makes no action", () => {
    expect(stepOf(withSteps([{ show: ["t0"], drain: { above: "t0" } }, { drain: { above: "t0" } }]), 1)).toEqual({ rows: [], minMs: 0 });
    expect(stepOf(withSteps([{ drain: { above: null } }]), 0)).toEqual({ rows: [], minMs: 0 });
  });

  it("a cursor entry that returns the cursor to the plot's own position moves it", () => {
    expect(stepOf(withSteps([{ cursor: 60 }, { cursor: null }]), 1)).toEqual({ rows: ["cursor [] 0+1200"], minMs: 1200 });
  });

  it("with reduced motion cursor, drain and undrain are 200 ms fades at their start", () => {
    const steps = [{ show: ["t0"], cursor: 50 }, { show: ["t1"], drain: { above: "t0" } }, { drain: { above: null }, cursor: 20 }];
    const engine = engineOf(withSteps(steps));
    const reduced = (index: number) => rows(schedule(engine.seeds(index), { motion: "reduced", kinds: engine.kinds }).actions);
    expect(reduced(0)).toEqual(["appear:t0 [t0] 0+200", "cursor [] 800+200"]);
    expect(reduced(1)).toEqual(["appear:t1 [t1] 0+200", "drain:above [t0] 800+200"]);
    expect(reduced(2)).toEqual(["cursor [] 0+200", "undrain:above [t0] 0+200"]);
    expect(stepOf(withSteps(steps), 2).rows).toEqual(["cursor [] 0+1200", "undrain:above [t0] 0+800"]);
  });

  it("a retimed drain keeps its length and the tile that waits is the one the drain names", () => {
    const engine = engineOf(withSteps([{ show: ["t0"], drain: { above: "t0" } }]));
    const timeline = schedule(engine.seeds(0), { retiming: new Map([["drain:above", 3000]]), kinds: engine.kinds });
    expect(rows(timeline.actions)).toEqual(["appear:t0 [t0] 0+800", "drain:above [t0] 3000+1500"]);
    expect(timeline.runEnd).toBe(4500);
  });
});
