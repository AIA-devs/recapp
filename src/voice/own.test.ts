import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { sampleRecap } from "../ask/testing.js";
import { libraryDescribe, type Describe } from "../ask/visual.js";
import type { Presentation, SceneVisual } from "../presentation.js";
import type { Recap } from "../recap.js";
import { fakeVoice } from "./fake.js";
import { insideLine, pickedLine } from "./guide.js";
import { guideTexts, keptOwnLines, ownTexts, pickedTexts, recordAllOwnLines } from "./own.js";
import type { VoiceProvider } from "./types.js";

const roots: string[] = [];
after(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))));

function drawn(narrated = true): Recap {
  const recap = sampleRecap();
  const point = recap.presentation?.points[1];
  assert.ok(point);
  point.scene = {
    visual: {
      template: "flow",
      data: { nodes: [{ id: "board", label: "Idea board" }, { id: "api", label: "Votes API → Store", inside: { nodes: [{ id: "limit", label: "Rate limit" }], edges: [{ from: "limit", to: "limit", label: "retry" }] } }], edges: [{ id: "vote", from: "board", to: "api" }], groups: [{ id: "server", label: "Server" }] },
      steps: [{}],
    },
    stepMs: [800],
  };
  if (narrated) recap.narration = { provider: "fake", model: "tone", voiceId: "river", characters: 10, clips: [{ pointIndex: 0, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 900 }] };
  return recap;
}

test("the lines about a visual are one for every object the viewer can pick and one for every node they can go into, at every level", () => {
  assert.deepEqual(guideTexts(drawn().presentation), [
    pickedLine("Idea board"),
    insideLine("Votes API to Store"),
    pickedLine("Rate limit"),
    pickedLine("retry"),
    pickedLine("Idea board to Votes API to Store"),
    pickedLine("Server"),
  ]);
  assert.deepEqual(guideTexts(sampleRecap().presentation), []);
  assert.deepEqual(ownTexts(drawn()), guideTexts(drawn().presentation), "the agent records only the lines about the visuals, nothing to fill the wait for an answer");
  assert.deepEqual(ownTexts(sampleRecap()), []);
});

test("the agent's own lines are made once in the narration's voice and kept, and none without a narration or in another voice", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-own-"));
  roots.push(home);
  const said: string[] = [];
  const counting: VoiceProvider = {
    ...fakeVoice({}, "river"),
    async speak(text, options) {
      said.push(text);
      return fakeVoice({}, "river").speak(text, options);
    },
  };
  const recap = drawn();
  const first = await recordAllOwnLines(recap, counting, { home });
  const texts = ownTexts(recap);
  assert.equal(first.made, texts.length + 4);
  assert.equal(said.length, texts.length + 4);
  assert.equal(first.characters, said.reduce((sum, text) => sum + text.length, 0));
  assert.ok(keptOwnLines(recap, texts).every((line) => line !== null));
  assert.equal(recap.bridge?.lines.length, 4);
  assert.deepEqual(await recordAllOwnLines(recap, counting, { home }), { made: 0, characters: 0 });
  assert.equal(said.length, texts.length + 4);

  const silent = drawn(false);
  assert.deepEqual(await recordAllOwnLines(silent, counting, { home }), { made: 0, characters: 0 });
  const other = drawn();
  assert.deepEqual(await recordAllOwnLines(other, { ...counting, name: "elevenlabs" }, { home }), { made: 0, characters: 0 });
  assert.equal(said.length, texts.length + 4);
});

function catalogVisual(template: "sequence" | "pipeline" | "table"): SceneVisual {
  const { example } = JSON.parse(readFileSync(new URL(`../../visuals/catalog/${template}.json`, import.meta.url), "utf8")) as { example: { data: Record<string, unknown>; steps: Record<string, unknown>[] } };
  return { template, data: example.data, steps: example.steps } as SceneVisual;
}

const ofVisual = (visual: SceneVisual) => ({ points: [{ scene: { visual, stepMs: [] } }] }) as unknown as Presentation;

test("a pick in a sequence, a pipeline or a table has its line, worked out with the library's own description of the stored visual", async () => {
  const describe = await libraryDescribe();
  assert.ok(describe, "the library's bundle describes elements on the server");
  const sequence = guideTexts(ofVisual(catalogVisual("sequence")), describe);
  assert.ok(sequence.includes(pickedLine("Auth service")), "a participant");
  assert.ok(sequence.includes(pickedLine("POST /login")), "a message");
  assert.ok(sequence.includes("You picked is it revoked? What do you want to know about it?"), "a label that ends in a question mark keeps it");
  const pipeline = guideTexts(ofVisual(catalogVisual("pipeline")), describe);
  assert.ok(pipeline.includes(pickedLine("Copy the thread")), "a stage");
  assert.ok(pipeline.includes(pickedLine("recapp")), "a lane");
  const table = guideTexts(ofVisual(catalogVisual("table")), describe);
  for (const text of [pickedLine("orders"), pickedLine("customer"), pickedLine("orders row 2"), pickedLine("orders row 2, total"), pickedLine("status"), pickedLine("order_status_history row 1, to")]) assert.ok(table.includes(text), text);
  assert.deepEqual(guideTexts(ofVisual(catalogVisual("table"))), [], "without the library nothing is guessed");
});

test("every part of a table is asked for, also the rows and columns its steps add, and each label is taken once per step it is drawn at", () => {
  const visual = {
    template: "table",
    data: { tables: [{ id: "t", label: "T", columns: [{ id: "a" }, { id: "b" }], rows: [{ id: "r1" }] }] },
    steps: [{ apply: [{ table: "t", insert: { id: "r2" } }] }, { apply: [{ table: "t", addColumn: { id: "c" } }] }],
  } as unknown as SceneVisual;
  const asked = new Set<string>();
  const describe: Describe = (_visual, id, step) => {
    asked.add(id);
    if (id === "t#r2" && step < 0) return null;
    return { id, label: id === "t#r1" ? `T row ${step < 1 ? 1 : 2}` : id, type: "x" };
  };
  const texts = guideTexts(ofVisual(visual), describe);
  for (const id of ["t", "t.a", "t.b", "t.c", "t#r1", "t#r2", "t#r1.a", "t#r2.c"]) assert.ok(asked.has(id), id);
  assert.deepEqual(pickedTexts(visual, "t#r1", describe), [pickedLine("T row 1"), pickedLine("T row 2")]);
  assert.equal(texts.filter((text) => text === pickedLine("t#r2")).length, 1);
  assert.deepEqual(pickedTexts(visual, "nowhere", () => null), []);
});
