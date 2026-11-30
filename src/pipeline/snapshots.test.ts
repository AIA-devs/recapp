import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat, Point } from "../presentation.js";
import { doBeatAt, repairBeats, shiftedIndex } from "./snapshots.js";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const click = (text: string, query: string): Beat => ({ kind: "do", text, action: "click", find: "role", role: "button", query, value: "" });
const show = (text: string, step: number): Beat => ({ kind: "show", text, action: "", find: "", role: "", query: "", value: "", step });

function pointWith(beats: Beat[], steps: number | null): Point {
  return {
    title: "Taking a vote back",
    relatesTo: [1],
    beats,
    visual: { kind: "none", source: "", caption: "" },
    scene: steps === null ? null : { visual: { template: "flow", data: {}, steps: Array.from({ length: steps }, () => ({})) }, stepMs: Array.from({ length: steps }, () => 800) },
  };
}

test("keeps the steps of the visual that came after a repaired browser step, after the new beats", () => {
  const point = pointWith([say("Votes count once."), show("The vote arrives", 0), click("Take the vote back", "Undo"), show("The vote travels back", 1), say("Done."), show("The count drops", 2)], 3);
  const scene = point.scene;
  const removed = repairBeats(point, 2, [click("Take the vote back", "Take back your vote"), show("Invented by the copy", 0), say("The vote is returned.")]);
  assert.deepEqual(removed, []);
  assert.equal(point.scene, scene);
  assert.deepEqual(point.beats, [
    say("Votes count once."),
    show("The vote arrives", 0),
    click("Take the vote back", "Take back your vote"),
    say("The vote is returned."),
    show("The vote travels back", 1),
    show("The count drops", 2),
  ]);
});

test("drops the visual and every step of it when the kept steps no longer pass", () => {
  const point = pointWith([show("The vote arrives", 0), say("Votes count once."), show("Out of range", 5), click("Take the vote back", "Undo"), show("The vote travels back", 1)], 2);
  const removed = repairBeats(point, 3, [click("Take the vote back", "Take back your vote")]);
  assert.equal(point.scene, null);
  assert.deepEqual(point.beats, [say("Votes count once."), click("Take the vote back", "Take back your vote")]);
  assert.deepEqual(removed, [0, 2]);
  assert.equal(shiftedIndex(1, removed), 0);
  assert.equal(shiftedIndex(3, removed), 1);
});

test("repairs a point without a visual as before", () => {
  const point = pointWith([say("Open the board."), click("Vote", "Vote"), say("Counted.")], null);
  const removed = repairBeats(point, 1, [click("Vote", "Vote for Dark mode"), say("Counted once.")]);
  assert.deepEqual(removed, []);
  assert.equal(point.scene, null);
  assert.deepEqual(point.beats, [say("Open the board."), click("Vote", "Vote for Dark mode"), say("Counted once.")]);
  const bare = pointWith([click("Vote", "Vote")], null);
  delete bare.scene;
  repairBeats(bare, 0, [click("Vote", "Vote for Dark mode")]);
  assert.equal("scene" in bare, false);
  assert.deepEqual(bare.beats, [click("Vote", "Vote for Dark mode")]);
});

test("finds a browser step by its order in the point, wherever the steps of a visual moved it", () => {
  const point = pointWith([say("Votes count once."), click("Vote", "Vote"), say("Done."), click("Take it back", "Undo")], null);
  assert.equal(doBeatAt(point, 0), 1);
  assert.equal(doBeatAt(point, 1), 3);
  assert.equal(doBeatAt(point, 2), -1);
  point.beats.splice(1, 0, show("The vote arrives", 0));
  assert.equal(doBeatAt(point, 0), 2);
  assert.equal(doBeatAt(point, 1), 4);
});
