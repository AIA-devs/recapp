import { describe, expect, it } from "vitest";
import { listSteps, type StepInfo } from "../src/scenes.js";
import { schedule, type Action } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { tableEngine, withSteps } from "./table-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step: StepInfo | undefined = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("table-order-status: every step", () => {
  const steps = listSteps(example("table-order-status"));
  const at = (i: number) => ({ rows: rows(steps[i]?.actions ?? []), minMs: steps[i]?.minMs });

  it("step 0: the focus only", () => expect(at(0)).toEqual({ rows: ["focus [orders.paid-at] 0+800"], minMs: 800 }));

  it("step 1: addColumn and delete at T0, after the focus, in the order of apply", () =>
    expect(at(1)).toEqual({ rows: ["focus [] 0+800", "addColumn:orders.status [orders.status] 0+800", "delete:orders#r4 [orders#r4] 0+800"], minMs: 800 }));

  it("step 2: one update action for each cell", () =>
    expect(at(2)).toEqual({ rows: ["focus [orders#r1,orders#r3] 0+800", "update:orders#r1.status [orders#r1.status] 0+800", "update:orders#r3.status [orders#r3.status] 0+800"], minMs: 800 }));

  it("step 3: the table appears; clearing marks is three mark actions", () =>
    expect(at(3)).toEqual({
      rows: ["appear:history [history] 0+800", "mark:orders.status [orders.status] 0+800", "mark:orders#r1.status [orders#r1.status] 0+800", "mark:orders#r3.status [orders#r3.status] 0+800", "focus [] 0+800"],
      minMs: 800,
    }));

  it("step 4: updates of two cells of one row and an insert into the other table", () =>
    expect(at(4)).toEqual({
      rows: [
        "focus [orders#r2,history#h1] 0+800",
        "callout:0 [history#h1] 0+300",
        "update:orders#r2.status [orders#r2.status] 0+800",
        "update:orders#r2.paid-at [orders#r2.paid-at] 0+800",
        "insert:history#h1 [history#h1] 0+800",
      ],
      minMs: 800,
    }));
});

describe("the table kinds in the schedule of 3.8", () => {
  it("each kind targets its one object and starts at T0 with 800 ms", () => {
    const scene = withSteps([{ apply: [{ table: "orders", insert: { id: "r4", cells: {} } }, { table: "orders", update: "r1", cells: { note: "x" } }, { table: "orders", delete: "r2" }, { table: "orders", addColumn: { id: "c", label: "c" } }, { table: "orders", removeColumn: "total" }] }]);
    expect(stepOf(scene, 0)).toEqual({
      rows: ["insert:orders#r4 [orders#r4] 0+800", "update:orders#r1.note [orders#r1.note] 0+800", "delete:orders#r2 [orders#r2] 0+800", "addColumn:orders.c [orders.c] 0+800", "removeColumn:orders.total [orders.total] 0+800"],
      minMs: 800,
    });
  });

  it("the table kinds are one kind: within it the order of apply, and the cells of an update in the order written", () => {
    const scene = withSteps([{ apply: [{ table: "orders", removeColumn: "note" }, { table: "orders", update: "r2", cells: { total: 3, id: 22 } }, { table: "orders", insert: { id: "r4", cells: {} } }, { table: "orders", delete: "r1" }] }]);
    expect(stepOf(scene, 0).rows).toEqual(["removeColumn:orders.note [orders.note] 0+800", "update:orders#r2.total [orders#r2.total] 0+800", "update:orders#r2.id [orders#r2.id] 0+800", "insert:orders#r4 [orders#r4] 0+800", "delete:orders#r1 [orders#r1] 0+800"]);
  });

  it("they come after every common kind with the same start", () => {
    const scene = withSteps([{ apply: [{ table: "orders", delete: "r1" }], show: ["log"], set: { orders: { badge: "x" } }, mark: { "orders#r3": "changed" }, focus: ["orders#r1"], pulse: ["orders#r2"], callout: [{ at: "orders#r1", text: "gone" }], title: "Delete" }]);
    expect(stepOf(scene, 0)).toEqual({
      rows: ["appear:log [log] 0+800", "set:orders [orders] 0+800", "mark:orders#r3 [orders#r3] 0+800", "focus [orders#r1] 0+800", "pulse:orders#r2 [orders#r2] 0+300", "callout:0 [orders#r1] 0+300", "title [] 0+300", "delete:orders#r1 [orders#r1] 0+800"],
      minMs: 800,
    });
  });

  it("they start at T0: after a camera move, and not after what appears", () => {
    expect(stepOf(withSteps([{ camera: ["orders#r1"], apply: [{ table: "orders", update: "r1", cells: { note: "x" } }] }]), 0)).toEqual({ rows: ["camera [orders#r1] 0+800", "update:orders#r1.note [orders#r1.note] 800+800"], minMs: 1600 });
    expect(stepOf(withSteps([{ show: ["log"], apply: [{ table: "log", insert: { id: "e1", cells: { order: 1 } } }] }]), 0)).toEqual({ rows: ["appear:log [log] 0+800", "insert:log#e1 [log#e1] 0+800"], minMs: 800 });
  });

  it("the parts of a table that is shown have no appear of their own, and a row inserted earlier comes with the table", () => {
    const scene = withSteps([{ apply: [{ table: "log", insert: { id: "e1", cells: { order: 1 } } }] }, { show: ["log"] }, { hide: ["log"] }]);
    expect(stepOf(scene, 0)).toEqual({ rows: ["insert:log#e1 [log#e1] 0+800"], minMs: 800 });
    expect(stepOf(scene, 1)).toEqual({ rows: ["appear:log [log] 0+800"], minMs: 800 });
    expect(stepOf(scene, 2)).toEqual({ rows: ["disappear:log [log] 0+800"], minMs: 800 });
  });

  it("an inserted row and an added column have no appear: their own action carries them in", () => {
    const scene = withSteps([{ apply: [{ table: "orders", insert: { id: "r4", cells: {} } }, { table: "orders", addColumn: { id: "c", label: "c" }, fill: 1 }] }]);
    expect(stepOf(scene, 0).rows.filter((r) => r.startsWith("appear"))).toEqual([]);
  });

  it("an update that gives a cell the value it has makes no action and no mark", () => {
    const scene = withSteps([{ apply: [{ table: "orders", update: "r2", cells: { note: null, total: 7 } }] }]);
    expect(stepOf(scene, 0).rows).toEqual(["update:orders#r2.total [orders#r2.total] 0+800"]);
    expect(tableEngine(scene).state(0).objects.get("orders#r2.note")?.mark).toBeNull();
  });

  it("a mark entry on an updated cell is its own action beside the update", () => {
    const scene = withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "x" } }], mark: { "orders#r1.note": "none" } }]);
    expect(stepOf(scene, 0).rows).toEqual(["mark:orders#r1.note [orders#r1.note] 0+800", "update:orders#r1.note [orders#r1.note] 0+800"]);
    expect(tableEngine(scene).state(0).objects.get("orders#r1.note")?.mark).toBeNull();
  });

  it("with reduced motion every table action is a fade of 200 ms at its start", () => {
    const engine = tableEngine(withSteps([{ camera: ["orders"], apply: [{ table: "orders", delete: "r1" }, { table: "orders", insert: { id: "r4", cells: {} } }] }]));
    const timeline = schedule(engine.seeds(0), { kinds: engine.kinds, motion: "reduced" });
    expect(rows(timeline.actions)).toEqual(["camera [orders] 0+200", "delete:orders#r1 [orders#r1] 800+200", "insert:orders#r4 [orders#r4] 800+200"]);
    expect(timeline.runEnd).toBe(1000);
  });

  it("retime moves one table action and nothing else", () => {
    const engine = tableEngine(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "x" } }, { table: "orders", delete: "r2" }] }]));
    const timeline = schedule(engine.seeds(0), { kinds: engine.kinds, retiming: new Map([["update:orders#r1.note", 1000]]) });
    expect(rows(timeline.actions)).toEqual(["delete:orders#r2 [orders#r2] 0+800", "update:orders#r1.note [orders#r1.note] 1000+800"]);
    expect(timeline.runEnd).toBe(1800);
  });

  it("a step with nothing but say has no actions", () => {
    expect(stepOf(withSteps([{ say: "Only words." }]), 0)).toEqual({ rows: [], minMs: 0 });
  });

  it("the old value of an update leaves at the next step without an action of its own", () => {
    const scene = withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "x" } }] }, { say: "Next." }]);
    expect(stepOf(scene, 1)).toEqual({ rows: [], minMs: 0 });
  });
});

describe("a table scene inside a deck", () => {
  const flowScene = { ...example("flow-two-databases"), id: "flow" };
  const tableScene = { ...withSteps([{ apply: [{ table: "orders", delete: "r1" }] }, { apply: [{ table: "orders", update: "r2", cells: { note: "x" } }] }]), id: "rows" };
  delete (flowScene as Json)["version"];
  delete (tableScene as Json)["version"];
  const deck = { version: 1, title: "Flow then rows", scenes: [flowScene, tableScene] };

  it("its first step cross-fades from the scene before and runs its actions from T0 = 800", () => {
    const steps = listSteps(deck);
    const first = steps.findIndex((s) => s.sceneId === "rows");
    expect(rows(steps[first]?.actions ?? [])).toEqual(["scene [] 0+800", "delete:orders#r1 [orders#r1] 800+800"]);
    expect(steps[first]?.minMs).toBe(1600);
    expect(rows(steps[first + 1]?.actions ?? [])).toEqual(["update:orders#r2.note [orders#r2.note] 0+800"]);
  });

  it("plays through the cross-fade in both directions without an error", () => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, deck, { step: -1 });
    const errors: Error[] = [];
    viz.on("error", (error) => errors.push(error));
    host.frame();
    const first = viz.steps.findIndex((s) => s.sceneId === "rows");
    void viz.setStep(first - 1);
    host.frame();
    void viz.setStep(first);
    host.run(1700);
    expect(container.querySelector('[data-id="orders#r1"]')).toBeTruthy();
    void viz.setStep(first - 1, { animate: false });
    host.frame();
    expect(errors).toEqual([]);
    viz.destroy();
  });
});
