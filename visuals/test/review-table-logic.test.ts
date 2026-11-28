// Review V5 of the table template, round 1: state, time and delivery checked against SPEC.md 0.28.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { schedule } from "../src/core/timeline.js";
import { mountWithHost, validateVisual, type Visual } from "../src/delivery.js";
import { listSteps, validateScene } from "../src/index.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { tableEngine, withSteps } from "./table-fixtures.js";

const ROOT = new URL("../", import.meta.url);

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-table/${name}.json`, ROOT), "utf8")) as Json;
}

function rows(index: number, scene: Json): string[] {
  return (listSteps(scene)[index]?.actions ?? []).map((a) => `${a.id}@${String(a.start)}+${String(a.duration)}`);
}

describe("review V5: state when operations meet (3.3, section 8)", () => {
  const engine = tableEngine(fixture("meet"));
  const values = (step: number) => engine.state(step).lasting.tables.get("t")?.values;

  it("the old value of a second update is the value at the end of the step before, not the defined one", () => {
    expect(engine.state(2).moment.updates.get("t#r1.state")).toEqual({ cell: "t#r1.state", previous: { value: "ok" }, value: "rescheduled-by-operator" });
  });

  it("a row inserted after an addColumn in the same step has no cell value in that column, and its later update shows no old value", () => {
    expect(values(3)?.has("t#r4.tmp")).toBe(false);
    expect(engine.state(4).moment.updates.get("t#r4.tmp")).toEqual({ cell: "t#r4.tmp", previous: null, value: false });
  });

  it("an update in a column removed in the same step is kept, and the cell is drawn removed", () => {
    const frame = engine.frame(4, 800, schedule(engine.seeds(4), { kinds: engine.kinds }), "full");
    expect(frame.cells.get("t#r4.tmp")).toMatchObject({ value: false, struck: 1, ownShare: 0 });
  });

  it("a deleted row that was updated keeps its last values, struck, with its own outline gone", () => {
    const frame = engine.frame(5, 0, schedule(engine.seeds(5), { kinds: engine.kinds }), "full");
    expect(frame.cells.get("t#r2.amount")).toMatchObject({ value: 1, struck: 1, ownShare: 0 });
  });

  it("a jump to every step equals the end of playing through it (same frame function, same values)", () => {
    for (let s = 0; s < engine.stepCount; s++) {
      const end = listSteps(fixture("meet"))[s]?.minMs ?? 0;
      const played = engine.frame(s, end, schedule(engine.seeds(s), { kinds: engine.kinds }), "full");
      const jumped = engine.frame(s, end + 10000, schedule(engine.seeds(s), { kinds: engine.kinds }), "full");
      for (const [id, cell] of played.cells) expect(jumped.cells.get(id), `${String(s)} ${id}`).toEqual(cell);
    }
  });
});

describe("review V5: time (3.8, section 8), computed by hand", () => {
  it("a step with a camera starts every table action at T0 = 800, in the order of apply", () => {
    const scene = withSteps([{ camera: ["orders"], apply: [{ table: "orders", removeColumn: "note" }, { table: "orders", insert: { id: "r4", cells: { id: 4 } } }, { table: "orders", update: "r2", cells: { total: 2, id: 9 } }] }]);
    expect(rows(0, scene)).toEqual(["camera@0+800", "removeColumn:orders.note@800+800", "insert:orders#r4@800+800", "update:orders#r2.total@800+800", "update:orders#r2.id@800+800"]);
    expect(listSteps(scene)[0]?.minMs).toBe(1600);
  });

  it("a table shown with its first row: appear and insert both at T0, focus between them by kind", () => {
    expect(rows(1, fixture("show-insert"))).toEqual(["appear:log@0+800", "set:src@0+800", "insert:log#e1@0+800", "update:src#r1.total@0+800"]);
  });

  it("an update to the value a cell already has has no action and no mark", () => {
    const engine = tableEngine(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "first", total: "50.00" } }] }]));
    expect(engine.seeds(0).map((s) => s.id)).toEqual(["update:orders#r1.total"]);
    expect(engine.state(0).objects.get("orders#r1.note")?.mark ?? null).toBeNull();
  });

  it("with reduced motion every table action is a fade of 200 ms at its start", () => {
    const engine = tableEngine(fixture("meet"));
    const timeline = schedule(engine.seeds(4), { kinds: engine.kinds, motion: "reduced" });
    expect(timeline.actions.map((a) => `${a.id}@${String(a.start)}+${String(a.duration)}`)).toEqual(["update:t#r4.tmp@0+200", "update:t#r4.amount@0+200", "removeColumn:t.tmp@0+200", "delete:t#r2@0+200"]);
  });
});

describe("review V5: delivery (section 12)", () => {
  it("the example passes validateVisual and mounts; goTo reaches every step", () => {
    const { template, steps, version: _v, ...data } = clone(example("table-order-status"));
    const visual: Visual = { template: template as string, data, steps: steps as unknown[] };
    expect(validateVisual(visual).ok).toBe(true);
    const host = new FakeHost(1280, 720);
    const mounted = mountWithHost(host, host.container(), visual, { theme: "light" });
    for (let s = 0; s < (steps as unknown[]).length; s++) mounted.goTo(s, { animate: false });
    host.frame();
    expect(mounted.viz.step).toBe(4);
    mounted.destroy();
  });

  it("the review scenes pass the catalog's JSON schemas and validateScene alike", () => {
    const entry = JSON.parse(readFileSync(new URL("catalog/table.json", ROOT), "utf8")) as { dataSchema: Json; stepSchema: Json };
    const Ajv = createRequire(import.meta.url)("ajv") as new (options: object) => { compile(schema: object): (data: unknown) => boolean; addSchema(schema: object, key: string): void; getSchema(key: string): ((data: unknown) => boolean) | undefined };
    const strip = (schema: Json): Json => {
      const { $schema: _s, ...rest } = clone(schema);
      return rest;
    };
    const ajv = new Ajv({ allErrors: true, unknownFormats: "ignore" });
    ajv.addSchema(strip(entry.stepSchema), "step");
    const data = ajv.compile(strip(entry.dataSchema));
    const steps = ajv.getSchema("step#/$defs/steps");
    for (const name of ["meet", "marks-combined", "show-insert", "limits-stacked", "upper-labels", "wide-chars"]) {
      const scene = fixture(name);
      expect(validateScene(scene).ok, name).toBe(true);
      const { template: _t, steps: sceneSteps, version: _v, id: _id, ...rest } = scene;
      expect(data(rest), name).toBe(true);
      expect(steps?.(sceneSteps), name).toBe(true);
    }
  });
});
