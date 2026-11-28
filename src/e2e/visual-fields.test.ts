import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import type { Point, VisualEntry } from "../presentation.js";
import { beatIssues, entryIssues } from "../visuals/fill.js";
import { LIBRARY_ROOT, openLibrary } from "../visuals/library.js";
import { expectedStates, fieldPresentation, FIELD_VISUALS, stepFields } from "./visual-fields.js";

const REFUSED: Record<string, string[]> = { pipeline: ["hide", "show"] };

async function offered(template: string): Promise<string[]> {
  const file = JSON.parse(await readFile(join(LIBRARY_ROOT, "catalog", `${template}.json`), "utf8")) as { stepSchema: { properties: Record<string, unknown> } };
  return Object.keys(file.stepSchema.properties).sort();
}

test("there is a hand-made visual for every template in the catalog", async () => {
  const library = await openLibrary();
  assert.ok(library);
  assert.deepEqual(FIELD_VISUALS.map((field) => field.name).sort(), library.templates.map((entry) => entry.name).sort());
});

test("each hand-made visual uses every step field its template offers, and passes the library and the show's own checks", async () => {
  const library = await openLibrary();
  assert.ok(library);
  for (const field of FIELD_VISUALS) {
    const refused = REFUSED[field.name] ?? [];
    assert.deepEqual(stepFields(field.visual), (await offered(field.name)).filter((name) => !refused.includes(name)), field.name);
    const checked = library.validate(field.visual);
    assert.deepEqual(checked.issues, [], field.name);
    const point: Point | undefined = fieldPresentation(field, library.stepMs(field.visual)).points[0];
    assert.ok(point?.scene);
    assert.deepEqual(beatIssues(point.beats, field.visual.steps.length), [], field.name);
    const entry: VisualEntry = { point: 1, template: field.name, data: field.visual.data, steps: field.visual.steps, beats: point.beats };
    assert.deepEqual(entryIssues(entry, library, point.beats).issues, [], field.name);
  }
});

test("the fields a template's schema offers but the library refuses are still refused", async () => {
  const library = await openLibrary();
  assert.ok(library);
  for (const [name, fields] of Object.entries(REFUSED)) {
    const field = FIELD_VISUALS.find((candidate) => candidate.name === name);
    assert.ok(field);
    const stage = String(((field.visual.data.stages as { id: string }[])[0] as { id: string }).id);
    for (const key of fields) {
      const steps: Record<string, unknown>[] = [...field.visual.steps, { [key]: [stage] }];
      assert.equal(library.validate({ ...field.visual, steps }).ok, false, `${name} ${key}`);
    }
  }
});

test("the expected state follows open, camera, hide, show, mark and badges step by step", () => {
  const flow = FIELD_VISUALS.find((field) => field.name === "flow");
  assert.ok(flow);
  const states = expectedStates(flow.visual);
  assert.deepEqual(states.map((state) => state.open), [null, null, "api", "api", null, null]);
  assert.deepEqual(states.map((state) => state.camera), ["all", ["form", "api"], "all", "all", "all", "all"]);
  assert.deepEqual(states[2]?.inner, ["validate", "limit", "save"]);
  assert.ok(states[4]?.hidden.includes("admin"));
  assert.ok(!states[5]?.hidden.includes("admin") && states[5]?.hidden.includes("mail"));
  assert.equal(states[3]?.marks.limit, "added");
  assert.equal(states[4]?.marks.mail, "removed");
  assert.equal(states[3]?.badges.limit, "4th in a day");
  assert.equal(states[3]?.title, "The fourth request is refused");
  assert.equal(states[4]?.title, null);
});
