import assert from "node:assert/strict";
import { test } from "node:test";
import { BEATS_SCHEMA, SHOW_SCHEMA } from "../presentation.js";
import { BRIEF_ANSWER_SCHEMA } from "../pipeline/brief.js";
import { isAutomatic } from "./automatic.js";
import { OUTCOME_SCHEMA } from "../changes/prompt.js";
import { BRIEF_SCHEMA } from "../recap.js";
import { SIGN_IN_STEPS_SCHEMA } from "../pipeline/snapshots.js";
import { ENVELOPE_SCHEMA, enveloped, schemaProblems, shapeRepairPrompt, unsupported, withShape } from "./schema.js";

const brief = {
  notWrittenByPerson: [4],
  title: "Voting",
  summary: "Votes work.",
  items: [{ request: "Add voting", sourceMessages: [1], status: "done", result: "Visitors vote.", evidence: "curl" }],
  decisions: [{ decision: "Three votes", reason: "Asked" }],
  run: {
    kind: "web_app",
    install: "",
    start: "npm start",
    url: "http://localhost:4870",
    portEnv: "PORT",
    reset: "npm run reset",
    notes: "",
    signIn: { account: "a test voter", where: "the local database", prepare: "npm run seed:voter", steps: [{ action: "cookie", find: "", role: "", query: "sid", value: "{{TOKEN}}" }], check: "/vote", cleanup: "" },
  },
  demo: [{ title: "Vote", shows: [1], steps: ["Click vote"] }],
  questions: [],
  risks: [],
};

test("accepts an answer that fits the brief's schema", () => {
  assert.deepEqual(schemaProblems(brief, BRIEF_ANSWER_SCHEMA), []);
});

test("names every way an answer does not fit", () => {
  const wrong: Record<string, unknown> = {
    ...brief,
    extra: true,
    items: [{ ...brief.items[0], status: "finished", sourceMessages: [1.5] }],
    run: { ...brief.run, kind: undefined },
  };
  delete wrong.risks;
  assert.deepEqual(schemaProblems(JSON.parse(JSON.stringify(wrong)), BRIEF_ANSWER_SCHEMA), [
    "answer.risks is missing",
    "answer.items[0].sourceMessages[0] must be integer, not number",
    'answer.items[0].status must be one of "done", "done_differently", "partly_done", "not_done", "not_verified", not "finished"',
    "answer.run.kind is missing",
    "answer.extra is not allowed",
  ]);
  assert.deepEqual(schemaProblems(undefined, BRIEF_ANSWER_SCHEMA), ["answer must be object, not undefined"]);
});

test("checks the keywords the other schemas use", () => {
  const schema = {
    type: "object",
    properties: {
      name: { type: "string", minLength: 2, maxLength: 4, pattern: "^[a-z]+$" },
      count: { type: ["integer", "null"], minimum: 1, maximum: 3 },
      list: { type: "array", minItems: 1, maxItems: 2, items: { const: "x" } },
      either: { anyOf: [{ type: "string" }, { type: "integer" }] },
    },
  };
  assert.deepEqual(schemaProblems({ name: "ab", count: null, list: ["x"], either: 3 }, schema), []);
  assert.deepEqual(schemaProblems({ name: "ABCDE", count: 9, list: [], either: true }, schema), [
    "answer.name must be at most 4 characters",
    "answer.name must match ^[a-z]+$",
    "answer.count must be at most 3",
    "answer.list must have at least 1 entries",
    "answer.either matches none of the shapes allowed for it",
  ]);
});

test("keeps one schema for every call and puts the asked one in the prompt", () => {
  for (const schema of [BRIEF_ANSWER_SCHEMA, SHOW_SCHEMA, BEATS_SCHEMA]) assert.equal(enveloped(schema), true);
  assert.equal(enveloped({ type: "array" }), false);
  assert.deepEqual(ENVELOPE_SCHEMA.required, ["answer"]);
  const prompt = withShape("Now prepare the show.", BEATS_SCHEMA);
  assert.ok(prompt.startsWith("Now prepare the show."));
  assert.ok(prompt.endsWith(`<answer_schema>\n${JSON.stringify(BEATS_SCHEMA)}\n</answer_schema>`));
  const repair = shapeRepairPrompt(["answer.beats is missing"]);
  assert.match(repair, /- answer\.beats is missing/);
  assert.equal(isAutomatic(repair), true);
});

test("does not let an inherited name pass as a field", () => {
  const schema = { type: "object", additionalProperties: false, required: ["toString"], properties: { title: { type: "string" } } };
  assert.deepEqual(schemaProblems(JSON.parse('{"title":"t","constructor":1}'), schema), ["answer.toString is missing", "answer.constructor is not allowed"]);
});

test("every schema RECAPP sends to the copy uses only keywords the check understands", () => {
  const sent = { ENVELOPE_SCHEMA, BRIEF_SCHEMA, BRIEF_ANSWER_SCHEMA, BEATS_SCHEMA, OUTCOME_SCHEMA, SHOW_SCHEMA, SIGN_IN_STEPS_SCHEMA };
  for (const [name, schema] of Object.entries(sent)) assert.deepEqual(unsupported(schema, name), []);
  assert.deepEqual(unsupported({ type: "object", allOf: [], properties: { a: { $ref: "#/x" }, b: { type: "date" }, c: { items: { uniqueItems: true } } } }), [
    "schema.allOf",
    "schema.properties.a.$ref",
    'schema.properties.b.type "date"',
    "schema.properties.c.items.uniqueItems",
  ]);
});

const beat = { kind: "say", text: "Hello", action: "", find: "", role: "", query: "", value: "", step: 0 };
const shownBeat = { kind: "show", text: "A post arrives", action: "", find: "", role: "", query: "", value: "", step: 0 };
const writtenPoint = { title: "Limit", relatesTo: [4], beats: [beat], visual: { kind: "none", source: "", caption: "", images: [] }, template: "flow" };
const visualEntry = { point: 1, template: "flow", data: { title: "Limit", nodes: [{ id: "api", kind: "service", label: "API" }] }, steps: [{ focus: ["api"] }], beats: [beat, shownBeat] };

test("the show, its visuals and their repairs fit the checker, and a wrong answer to each is named", () => {
  assert.deepEqual(schemaProblems({ points: [writtenPoint], visuals: [] }, SHOW_SCHEMA), []);
  assert.deepEqual(schemaProblems({ points: [], visuals: [visualEntry] }, SHOW_SCHEMA), []);
  assert.deepEqual(schemaProblems({ beats: [{ kind: "do", text: "Open", action: "goto", find: "", role: "", query: "", value: "/" }] }, BEATS_SCHEMA), []);
  assert.ok(schemaProblems({ points: [{ ...writtenPoint, template: 3 }], visuals: [] }, SHOW_SCHEMA).length > 0);
  assert.ok(schemaProblems({ points: [writtenPoint] }, SHOW_SCHEMA).length > 0);
  assert.ok(schemaProblems({ points: [], visuals: [{ ...visualEntry, data: "nodes" }] }, SHOW_SCHEMA).length > 0);
  assert.ok(schemaProblems({ points: [], visuals: [{ ...visualEntry, beats: [{ ...shownBeat, kind: "pause" }] }] }, SHOW_SCHEMA).length > 0);
  assert.ok(schemaProblems({ points: [], visuals: [{ ...visualEntry, steps: ["focus"] }] }, SHOW_SCHEMA).length > 0);
  assert.ok(schemaProblems({ beats: [{ ...shownBeat }] }, BEATS_SCHEMA).length > 0);
});

test("the show takes figure requests without them being able to fail the answer, and without them it is as before", () => {
  const request = { slug: "range", name: "Range", summary: "Bars over a range.", whatItShows: "Bars.", fallbackUsed: "table", lostByFallback: "The cursor.", priority: 2 };
  assert.deepEqual(schemaProblems({ points: [], visuals: [visualEntry], figureRequests: [request] }, SHOW_SCHEMA), []);
  assert.deepEqual(schemaProblems({ points: [], visuals: [], figureRequests: [] }, SHOW_SCHEMA), []);
  assert.deepEqual(schemaProblems({ points: [], visuals: [], figureRequests: [{ slug: "Not A Slug", summary: "x".repeat(300), priority: 9 }] }, SHOW_SCHEMA), []);
  assert.ok(schemaProblems({ points: [], visuals: [], figureRequests: "range" }, SHOW_SCHEMA).length > 0);
  assert.deepEqual(SHOW_SCHEMA.required, ["points", "visuals"]);
  assert.equal("figureRequests" in (BEATS_SCHEMA.properties as object), false);
});
