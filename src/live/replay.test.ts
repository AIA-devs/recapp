import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat, Presentation, Snapshot } from "../presentation.js";
import { exactness, matchesRecording, placeOf, planReplay, replaySteps } from "./replay.js";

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

const order = [0, 1, 2, 3, 4];

test("a page with no known place is replayed from a clean start", () => {
  assert.deepEqual(planReplay(order, 2, null), { fresh: true, play: [0, 1, 2] });
  assert.deepEqual(planReplay(order, 0, null), { fresh: true, play: [0] });
});

test("a page at an earlier snapshot plays only the actions that are missing", () => {
  assert.deepEqual(planReplay(order, 3, 2), { fresh: false, play: [3] });
  assert.deepEqual(planReplay(order, 4, 1), { fresh: false, play: [2, 3, 4] });
});

test("a page already at the snapshot has nothing to play", () => {
  assert.deepEqual(planReplay(order, 2, 2), { fresh: false, play: [] });
});

test("going back starts again from a clean start", () => {
  assert.deepEqual(planReplay(order, 1, 3), { fresh: true, play: [0, 1] });
});

test("a place the show does not know starts again from a clean start", () => {
  assert.deepEqual(planReplay(order, 1, 9), { fresh: true, play: [0, 1] });
});

test("snapshot ids need not be consecutive", () => {
  assert.deepEqual(planReplay([0, 2, 5, 7], 5, 0), { fresh: false, play: [2, 5] });
  assert.deepEqual(planReplay([0, 2, 5, 7], 2, 5), { fresh: true, play: [0, 2] });
});

test("a snapshot the show does not have is refused", () => {
  assert.throws(() => planReplay(order, 7, null), /no snapshot 7/);
});

test("the place of an address ignores where the product listens", () => {
  assert.equal(placeOf("http://localhost:4000/ideas?sort=top#first"), "/ideas?sort=top#first");
  assert.equal(placeOf("http://localhost:4000/"), placeOf("http://127.0.0.1:5123/"));
  assert.equal(placeOf("about:blank"), "blank");
  assert.equal(placeOf("not an address"), "not an address");
});

const same = {
  snapshotId: 4,
  recordedUrl: "http://localhost:4000/ideas",
  url: "http://localhost:5123/ideas",
  recordedContent: '- heading "Ideas"\n- link "Home":\n  - /url: http://localhost:4000/\n',
  content: '- heading "Ideas"\n- link "Home":\n  - /url: http://localhost:5123/',
  dataChanged: false,
};

test("a page with the recorded address and content is exact, whatever port the product has now", () => {
  assert.equal(exactness(same), null);
});

test("a page that matches the recording is exact even when the product's data is known to have changed", () => {
  assert.equal(exactness({ ...same, dataChanged: true }), null);
});

test("content that differs from the recording is said, with the limit of replaying", () => {
  const note = exactness({ ...same, content: '- heading "Ideas"\n- text: 1 vote' });
  assert.match(note ?? "", /not exactly at snapshot 4/);
  assert.match(note ?? "", /its content is not what was recorded/);
  assert.match(note ?? "", /cannot undo changes to the data/);
});

test("another address is said", () => {
  const note = exactness({ ...same, url: "http://localhost:5123/login" });
  assert.match(note ?? "", /it is at \/login instead of \/ideas/);
});

test("both differences are said together", () => {
  const note = exactness({ ...same, url: "http://localhost:5123/login", content: "- text: Sign in" });
  assert.match(note ?? "", /it is at \/login instead of \/ideas, and its content is not what was recorded/);
});

const unrecorded = { ...same, recordedContent: null, content: null };

test("without recorded content the page cannot be called exact, and that is said", () => {
  const note = exactness(unrecorded);
  assert.match(note ?? "", /could not be checked against snapshot 4/);
  assert.match(note ?? "", /not known whether the page is exactly as recorded/);
  assert.doesNotMatch(note ?? "", /requests that change its data/);
});

test("without recorded content, known changes to the product's data are said too", () => {
  const note = exactness({ ...unrecorded, dataChanged: true });
  assert.match(note ?? "", /could not be checked against snapshot 4/);
  assert.match(note ?? "", /requests that change its data/);
});

test("without recorded content another address is still said", () => {
  assert.match(exactness({ ...unrecorded, url: "http://localhost:5123/" }) ?? "", /it is at \/ instead of \/ideas/);
});

test("a replayed step matches its recording when the place and the content are the same, whatever the product's address", () => {
  const recorded = "- heading \"Counter\"\n- link \"Home\":\n  - /url: http://localhost:4000/\n- text: \"Count: 1\"";
  const live = recorded.replace("http://localhost:4000", "http://localhost:5123");
  assert.equal(matchesRecording(recorded, "http://localhost:4000/", live, "http://localhost:5123/"), true);
  assert.equal(matchesRecording(recorded, "http://localhost:4000/", live.replace("Count: 1", "Count: 2"), "http://localhost:5123/"), false);
  assert.equal(matchesRecording(recorded, "http://localhost:4000/", live, "http://localhost:5123/other"), false);
  assert.equal(matchesRecording(null, "http://localhost:4000/", live, "http://localhost:5123/"), false);
  assert.equal(matchesRecording("", "http://localhost:4000/", "", "http://localhost:5123/"), false);
  assert.equal(matchesRecording(recorded, "http://localhost:4000/", null, "http://localhost:5123/"), false);
});
