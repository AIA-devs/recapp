import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat, Presentation, Snapshot } from "../presentation.js";
import { placeOf, replaySteps } from "./replay.js";

function beat(kind: Beat["kind"], text: string): Beat {
  return { kind, text, action: kind === "do" ? "click" : "", find: kind === "do" ? "text" : "", role: "", query: text, value: "" };
}

function snapshot(id: number, pointIndex: number, beatIndex: number): Snapshot {
  return { id, pointIndex, beatIndex, file: `${String(id).padStart(4, "0")}.png`, url: "http://localhost:4000/", status: 200, box: null, before: null };
}

const show: Presentation = {
  points: [
    { title: "One", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [beat("say", "Hello"), beat("do", "open"), beat("do", "broken"), beat("do", "vote")] },
    { title: "Two", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [beat("do", "post"), beat("say", "Done")] },
  ],
};

test("the steps to replay are the actions that produced snapshots, in snapshot order", () => {
  const steps = replaySteps(show, [snapshot(2, 1, 0), snapshot(0, 0, 1), snapshot(1, 0, 3)]);
  assert.deepEqual(
    steps.map((step) => [step.snapshotId, step.beat.text]),
    [
      [0, "open"],
      [1, "vote"],
      [2, "post"],
    ],
  );
});

test("an action that failed during preparation has no snapshot and is not replayed", () => {
  const steps = replaySteps(show, [snapshot(0, 0, 1), snapshot(1, 0, 3)]);
  assert.ok(!steps.some((step) => step.beat.text === "broken"));
});

test("a snapshot that points at narration or at nothing cannot be replayed", () => {
  assert.throws(() => replaySteps(show, [snapshot(0, 0, 0)]), /Snapshot 0 has no action/);
  assert.throws(() => replaySteps(show, [snapshot(0, 5, 0)]), /Snapshot 0 has no action/);
  assert.throws(() => replaySteps(null, [snapshot(0, 0, 1)]), /Snapshot 0 has no action/);
});

test("a step keeps the size of the window its snapshot was taken at, and a step taken at the desktop's size names none", () => {
  const phone = { width: 390, height: 844 };
  const steps = replaySteps(show, [snapshot(0, 0, 1), { ...snapshot(1, 0, 3), viewport: phone }, { ...snapshot(2, 1, 0), viewport: { width: 1280, height: 800 } }]);
  assert.deepEqual(steps[1]?.viewport, phone);
  assert.equal(steps[0] && "viewport" in steps[0], false);
  assert.equal(steps[2] && "viewport" in steps[2], false);
});

test("the place of an address ignores where the product listens", () => {
  assert.equal(placeOf("http://localhost:4000/ideas?sort=top#first"), "/ideas?sort=top#first");
  assert.equal(placeOf("http://localhost:4000/"), placeOf("http://127.0.0.1:5123/"));
  assert.equal(placeOf("about:blank"), "blank");
  assert.equal(placeOf("not an address"), "not an address");
});
