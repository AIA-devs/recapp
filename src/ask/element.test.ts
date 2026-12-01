import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { tableElements, visualElement, type ElementVisual } from "./element.js";
import { candidateIds, libraryDescribe, type Described } from "./visual.js";
import type { SceneVisual } from "../presentation.js";

const CATALOG = new URL("../../visuals/catalog/", import.meta.url);

function catalogVisual(file: string): SceneVisual {
  const { name, example } = JSON.parse(readFileSync(new URL(file, CATALOG), "utf8")) as { name: string; example: { data: Record<string, unknown>; steps: Record<string, unknown>[] } };
  return { template: name, data: example.data, steps: example.steps };
}

const templates = readdirSync(CATALOG)
  .filter((file) => file.endsWith(".json"))
  .map(catalogVisual);

test("the catalog has an example of every template the library draws", () => {
  const names = templates.map((visual) => visual.template);
  for (const template of ["flow", "pipeline", "sequence", "table"]) assert.ok(names.includes(template), template);
});

for (const visual of templates) {
  test(`every element of the ${visual.template} example the library can describe is found with the library's type and label, and nothing else is`, async () => {
    const describe = await libraryDescribe();
    assert.ok(describe, "the library's bundle describes elements on the server");
    const ids = [...new Set([...candidateIds(visual.data), ...tableElements(visual.data, visual.steps).keys(), "nowhere", `${visual.template}-unknown`])];
    let described = 0;
    for (const id of ids) {
      const library: Described[] = [];
      for (let step = -1; step < visual.steps.length; step++) {
        const entry = describe(visual, id, step);
        if (entry) library.push(entry);
      }
      const found = visualElement(visual, id);
      if (library.length === 0) {
        assert.equal(found, null, `${id} is not an element the viewer can pick`);
        continue;
      }
      described += 1;
      assert.ok(found, `${id} is found`);
      assert.equal(found.type, library[0]?.type, `${id} has the library's type`);
      assert.ok(
        library.some((entry) => entry.label === found.label),
        `${id} is labelled "${found.label}", as the library labels it at one of the steps: ${library.map((entry) => entry.label).join(", ")}`,
      );
    }
    assert.ok(described >= 5, `the ${visual.template} example has elements to pick`);
  });
}

test("a pipeline has its stages and lanes, a sequence its participants and messages", () => {
  const pipeline: ElementVisual = { template: "pipeline", data: { lanes: [{ id: "ci", label: "CI" }], stages: [{ id: "build", label: "Build", sublabel: "npm run build", lane: "ci" }] }, steps: [{ at: "build" }] };
  assert.deepEqual(visualElement(pipeline, "build"), { label: "Build", type: "stage" });
  assert.deepEqual(visualElement(pipeline, "ci"), { label: "CI", type: "lane" });
  assert.equal(visualElement(pipeline, "npm run build"), null);
  const sequence: ElementVisual = { template: "sequence", data: { participants: [{ id: "app", kind: "client", label: "App" }], messages: [{ id: "login", from: "app", to: "app", label: "POST /login" }] }, steps: [] };
  assert.deepEqual(visualElement(sequence, "app"), { label: "App", type: "participant" });
  assert.deepEqual(visualElement(sequence, "login"), { label: "POST /login", type: "message" });
  assert.equal(visualElement(sequence, "app->app"), null);
});

test("a table has its tables, columns, rows and cells, also the rows and columns its steps add", () => {
  const visual: ElementVisual = {
    template: "table",
    data: { tables: [{ id: "users", label: "users", columns: [{ id: "email", label: "email" }], rows: [{ id: "u1", cells: { email: "a@b.c" } }] }] },
    steps: [{ apply: [{ table: "users", insert: { id: "u2", cells: {} } }] }, { apply: [{ table: "users", addColumn: { id: "plan", label: "plan" }, fill: "free" }] }],
  };
  assert.deepEqual(visualElement(visual, "users"), { label: "users", type: "table" });
  assert.deepEqual(visualElement(visual, "users.email"), { label: "email", type: "column" });
  assert.deepEqual(visualElement(visual, "users.plan"), { label: "plan", type: "column" });
  assert.deepEqual(visualElement(visual, "users#u2"), { label: "users row 2", type: "row" });
  assert.deepEqual(visualElement(visual, "users#u2.plan"), { label: "users row 2, plan", type: "cell" });
  for (const id of ["email", "u1", "users#u3", "users.name", "users#u1.name"]) assert.equal(visualElement(visual, id), null, id);
});

test("a states diagram has its states and transitions, and names a transition without a label by its two ends", () => {
  const visual: ElementVisual = {
    template: "states",
    data: { states: [{ id: "open", label: "Open" }, { id: "closed", label: "Closed" }], transitions: [{ from: "open", to: "closed" }, { id: "reopen", from: "closed", to: "open", label: "reopen" }] },
    steps: [],
  };
  assert.deepEqual(visualElement(visual, "open"), { label: "Open", type: "state" });
  assert.deepEqual(visualElement(visual, "open->closed"), { label: "Open → Closed", type: "transition" });
  assert.deepEqual(visualElement(visual, "reopen"), { label: "reopen", type: "transition" });
  assert.equal(visualElement(visual, "closed->open"), null);
});

test("a chart has the value of a series in a category once it has a number, also from a step", () => {
  const visual: ElementVisual = {
    template: "chart",
    data: { plot: { id: "latency", label: "Latency", kind: "bar", categories: [{ id: "list", label: "GET /orders" }, { id: "item", label: "GET /orders/:id" }], series: [{ id: "old", label: "Before", values: { list: 820 } }] } },
    steps: [{ values: { "old.item": 340 } }],
  };
  assert.deepEqual(visualElement(visual, "latency"), { label: "Latency", type: "plot" });
  assert.deepEqual(visualElement(visual, "old"), { label: "Before", type: "series" });
  assert.deepEqual(visualElement(visual, "old.list"), { label: "Before, GET /orders", type: "value" });
  assert.deepEqual(visualElement(visual, "old.item"), { label: "Before, GET /orders/:id", type: "value" });
  assert.equal(visualElement({ ...visual, steps: [] }, "old.item"), null);
});

test("a template the server does not know finds an element by its id anywhere in the data", () => {
  const visual: ElementVisual = { template: "radar", data: { states: [{ id: "open", label: "Open" }], moves: [{ id: "close", from: "open", to: "open" }] }, steps: [] };
  assert.deepEqual(visualElement(visual, "open"), { label: "Open", type: "element" });
  assert.deepEqual(visualElement(visual, "close"), { label: "close", type: "element" });
  assert.equal(visualElement(visual, "shut"), null);
  assert.equal(visualElement(null, "open"), null);
  assert.equal(visualElement({ template: "pipeline", data: null }, "open"), null);
});
