import { describe, expect, it } from "vitest";
import { createVizWithHost } from "../src/runtime/viz.js";
import { drawnMark } from "../src/templates/table/frame.js";
import type { TableEngine } from "../src/templates/table/engine.js";
import { example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";
import { tableEngine, tableFixture, withSteps } from "./table-fixtures.js";

interface Snapshot {
  rows: string[];
  deleted: string[];
  columns: string[];
  removed: string[];
  values: Record<string, unknown>;
  marks: Record<string, string>;
  drawn: string[];
  old: Record<string, unknown>;
}

function snapshot(engine: TableEngine, step: number, table: string): Snapshot {
  const state = engine.state(step);
  const data = state.lasting.tables.get(table);
  if (!data) throw new Error(`no table ${table}`);
  const marks: Record<string, string> = {};
  for (const [id, object] of state.objects) if (object.mark !== null && engine.model.get(id)?.table === table) marks[id] = object.mark;
  const old: Record<string, unknown> = {};
  for (const [id, update] of state.moment.updates) if (update.previous && engine.model.get(id)?.table === table) old[id] = update.previous.value;
  return {
    rows: [...data.rows],
    deleted: [...data.deleted.keys()],
    columns: [...data.columns],
    removed: [...data.removed.keys()],
    values: Object.fromEntries(data.values),
    marks,
    drawn: [...state.drawn].filter((id) => engine.model.get(id)?.table === table && engine.model.get(id)?.type !== "cell"),
    old,
  };
}

function truncated(input: Json, count: number): Json {
  return { ...input, steps: (input["steps"] as Json[]).slice(0, count) };
}

describe("table-order-status: the state of every step", () => {
  const engine = tableEngine(example("table-order-status"));

  it("step -1: the tables as defined, history hidden", () => {
    const orders = snapshot(engine, -1, "orders");
    expect(orders.rows).toEqual(["r1", "r2", "r3", "r4"]);
    expect(orders.columns).toEqual(["id", "customer", "total", "paid-at"]);
    expect(orders.values["orders#r2.paid-at"]).toBeNull();
    expect(orders.marks).toEqual({});
    expect(snapshot(engine, -1, "history").drawn).toEqual([]);
    expect(engine.state(-1).objects.get("history")?.mark).toBe("added");
  });

  it("step 0 changes nothing lasting and focuses the paid_at column", () => {
    expect(snapshot(engine, 0, "orders")).toEqual({ ...snapshot(engine, -1, "orders") });
    expect(engine.state(0).emphasis.get("orders#r1.paid-at")).toBe("focused");
    expect(engine.state(0).emphasis.get("orders#r1.total")).toBe("dimmed");
    expect(engine.state(0).emphasis.get("orders")).toBe("focused");
  });

  it("step 1: the status column is added and filled for every row, the deleted one included; r4 is deleted", () => {
    const s = snapshot(engine, 1, "orders");
    expect(s.columns).toEqual(["id", "customer", "total", "paid-at", "status"]);
    expect(s.deleted).toEqual(["r4"]);
    expect(["r1", "r2", "r3", "r4"].map((r) => s.values[`orders#${r}.status`])).toEqual(["new", "new", "new", "new"]);
    expect(s.marks).toEqual({ "orders.status": "added", "orders#r4": "removed" });
    expect(s.drawn).toContain("orders#r4");
  });

  it("step 2: r1 and r3 become paid, each changed cell marked, the old value kept for this step only", () => {
    const s = snapshot(engine, 2, "orders");
    expect(s.values["orders#r1.status"]).toBe("paid");
    expect(s.values["orders#r3.status"]).toBe("paid");
    expect(s.values["orders#r2.status"]).toBe("new");
    expect(s.marks).toEqual({ "orders.status": "added", "orders#r4": "removed", "orders#r1.status": "changed", "orders#r3.status": "changed" });
    expect(s.old).toEqual({ "orders#r1.status": "new", "orders#r3.status": "new" });
  });

  it("step 3: marks are cleared, the history appears, the old values are gone", () => {
    const s = snapshot(engine, 3, "orders");
    expect(s.marks).toEqual({ "orders#r4": "removed" });
    expect(s.old).toEqual({});
    expect(snapshot(engine, 3, "history").drawn).toEqual(["history", "history.order", "history.from", "history.to", "history.at"]);
  });

  it("step 4: r2 pays and one history row is inserted", () => {
    const s = snapshot(engine, 4, "orders");
    expect(s.values["orders#r2.status"]).toBe("paid");
    expect(s.values["orders#r2.paid-at"]).toBe("2026-11-27");
    expect(s.old).toEqual({ "orders#r2.status": "new", "orders#r2.paid-at": null });
    const history = snapshot(engine, 4, "history");
    expect(history.rows).toEqual(["h1"]);
    expect(history.values).toEqual({ "history#h1.order": 102, "history#h1.from": "new", "history#h1.to": "paid", "history#h1.at": "2026-11-27 14:02" });
    expect(history.marks).toEqual({ history: "added", "history#h1": "added" });
    expect(engine.state(4).objects.get("history")?.mark).toBe("added");
  });

  it("a cell is drawn with the mark of its deleted row, whatever it has itself", () => {
    const state = engine.state(4);
    const cell = engine.model.get("orders#r4.status");
    if (!cell) throw new Error("no cell");
    expect(drawnMark(state, cell)).toBe("removed");
    const own = engine.model.get("orders#r2.status");
    if (!own) throw new Error("no cell");
    expect(drawnMark(state, own)).toBe("changed");
    const plain = engine.model.get("orders#r1.status");
    if (!plain) throw new Error("no cell");
    expect(drawnMark(engine.state(1), plain)).toBe("added");
    expect(drawnMark(engine.state(3), plain)).toBeNull();
  });
});

const EVERY = withSteps([
  { apply: [{ table: "orders", insert: { id: "r4", cells: { id: 4, total: "15.00" } } }, { table: "orders", addColumn: { id: "state", label: "state" }, fill: "new" }] },
  { apply: [{ table: "orders", update: "r4", cells: { note: "late", state: "paid" } }, { table: "orders", update: "r1", cells: { state: "paid" } }] },
  { apply: [{ table: "orders", delete: "r4" }, { table: "orders", removeColumn: "state" }, { table: "orders", insert: { id: "r5", cells: { id: 5, note: "after" } } }], mark: { "orders#r1.state": "none" } },
  { apply: [{ table: "orders", update: "r5", cells: { total: 0.1 } }, { table: "orders", addColumn: { id: "flag", label: "flag" } }], mark: { "orders#r5": "none" } },
  { apply: [{ table: "orders", update: "r5", cells: { flag: false } }, { table: "orders", delete: "r1" }] },
]);

describe("every operation, and later operations on the same row and column", () => {
  const engine = tableEngine(EVERY);

  it("insert appends a marked row; addColumn fills every row that exists then", () => {
    const s = snapshot(engine, 0, "orders");
    expect(s.rows).toEqual(["r1", "r2", "r3", "r4"]);
    expect(s.columns).toEqual(["id", "total", "note", "state"]);
    expect(s.values["orders#r4.state"]).toBe("new");
    expect(s.values["orders#r4.note"]).toBeUndefined();
    expect(s.marks).toEqual({ "orders#r4": "added", "orders.state": "added" });
  });

  it("an inserted row can be updated at a later step; the cell gets its own mark and keeps its row's", () => {
    const s = snapshot(engine, 1, "orders");
    expect(s.values["orders#r4.note"]).toBe("late");
    expect(s.values["orders#r4.state"]).toBe("paid");
    expect(s.old).toEqual({ "orders#r4.state": "new", "orders#r1.state": "new" });
    expect(s.marks).toMatchObject({ "orders#r4": "added", "orders#r4.note": "changed", "orders#r4.state": "changed", "orders#r1.state": "changed" });
  });

  it("delete and removeColumn keep the row and the column, marked removed; values stay", () => {
    const s = snapshot(engine, 2, "orders");
    expect(s.rows).toEqual(["r1", "r2", "r3", "r4", "r5"]);
    expect(s.deleted).toEqual(["r4"]);
    expect(s.removed).toEqual(["state"]);
    expect(s.values["orders#r4.state"]).toBe("paid");
    expect(s.marks["orders#r4"]).toBe("removed");
    expect(s.marks["orders.state"]).toBe("removed");
    expect(s.marks["orders#r1.state"]).toBeUndefined();
    expect(s.drawn).toEqual(expect.arrayContaining(["orders#r4", "orders.state", "orders#r5"]));
  });

  it("a row inserted after a column is removed has that cell, missing", () => {
    const state = engine.state(2);
    expect(state.lasting.exists.has("orders#r5.state")).toBe(true);
    expect(state.lasting.tables.get("orders")?.values.has("orders#r5.state")).toBe(false);
  });

  it("a column added later without fill leaves its cells missing, then an update fills one", () => {
    expect(engine.state(3).lasting.tables.get("orders")?.values.has("orders#r5.flag")).toBe(false);
    expect(engine.state(4).lasting.tables.get("orders")?.values.get("orders#r5.flag")).toBe(false);
    expect(engine.state(4).moment.updates.get("orders#r5.flag")?.previous).toBeNull();
  });

  it("marks stay until mark clears them", () => {
    expect(engine.state(3).objects.get("orders#r5")?.mark).toBeNull();
    expect(engine.state(4).objects.get("orders#r4.note")?.mark).toBe("changed");
    expect(engine.state(4).objects.get("orders.state")?.mark).toBe("removed");
    expect(engine.state(4).objects.get("orders#r1")?.mark).toBe("removed");
  });

  it("the rows and columns exist from their insert and addColumn on", () => {
    const exists = (step: number, id: string) => engine.state(step).lasting.exists.has(id);
    expect([-1, 0, 1].map((s) => exists(s, "orders#r4"))).toEqual([false, true, true]);
    expect([-1, 0].map((s) => exists(s, "orders#r1.state"))).toEqual([false, true]);
    expect([1, 2].map((s) => exists(s, "orders#r5"))).toEqual([false, true]);
    expect([2, 3].map((s) => exists(s, "orders.flag"))).toEqual([false, true]);
    expect([-1, 0].map((s) => engine.state(s).drawn.has("orders#r4.total"))).toEqual([false, true]);
  });
});

describe("removeColumn", () => {
  const engine = tableEngine(withSteps([{ apply: [{ table: "orders", removeColumn: "total" }] }, { focus: ["orders.total"] }, { mark: { "orders#r1.total": "added" } }]));

  it("keeps the column, its label and its values, marked removed, and draws its cells removed", () => {
    const state = engine.state(0);
    expect(state.drawn.has("orders.total")).toBe(true);
    expect(state.objects.get("orders.total")).toMatchObject({ mark: "removed", label: "total", sublabel: "numeric" });
    expect(state.lasting.tables.get("orders")?.values.get("orders#r1.total")).toBe("49.00");
    const cell = engine.model.get("orders#r1.total");
    if (!cell) throw new Error("no cell");
    expect(drawnMark(state, cell)).toBe("removed");
    expect(drawnMark(engine.state(2), cell)).toBe("removed");
    expect(engine.state(2).objects.get("orders#r1.total")?.mark).toBe("added");
  });

  it("can be focused at a later step, and its cells are bright with it", () => {
    expect(engine.state(1).emphasis.get("orders#r2.total")).toBe("focused");
    expect(engine.state(1).emphasis.get("orders#r2.note")).toBe("dimmed");
  });
});

describe("a jump to any step equals playing through", () => {
  const scenes: [string, Json][] = [
    ["table-order-status", example("table-order-status")],
    ["every operation", EVERY],
    ["table-marks", tableFixture("table-marks")],
    ["table-three", tableFixture("table-three")],
  ];

  it.each(scenes)("%s: the state of step N does not depend on the steps after it", (_name, input) => {
    const full = tableEngine(input);
    for (let n = 0; n < full.stepCount; n++) {
      const short = tableEngine(truncated(input, n + 1));
      for (const table of full.model.tableIds()) expect(snapshot(short, n, table), `step ${String(n)}`).toEqual(snapshot(full, n, table));
      expect([...short.state(n).emphasis]).toEqual([...full.state(n).emphasis].filter(([id]) => short.model.get(id) !== undefined));
    }
  });

  it.each(scenes)("%s: the picture after a jump is the picture after playing every step", { timeout: 60000 }, (_name, input) => {
    const host = new FakeHost(1280, 720);
    const playedBox = host.container();
    const jumpedBox = host.container();
    const played = createVizWithHost(host, playedBox, input, { step: -1, motion: "full" });
    const jumped = createVizWithHost(host, jumpedBox, input, { step: -1, motion: "full" });
    host.frame();
    const count = played.steps.length;
    for (let n = 0; n < count; n++) {
      void played.next();
      host.run((played.steps[n]?.minMs ?? 0) + 400);
      void jumped.setStep(-1);
      host.frame();
      void jumped.setStep(n, { animate: false });
      host.frame();
      const content = (box: HTMLElement) =>
        picture(box.querySelector(".rv-content") as Element)
          .split("\n")
          .filter((line) => !line.includes("class=rv-ring"))
          .join("\n");
      expect(content(jumpedBox), `step ${String(n)}`).toBe(content(playedBox));
    }
    played.destroy();
    jumped.destroy();
  });
});
