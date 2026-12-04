import assert from "node:assert/strict";
import { test } from "node:test";
import { restoreTarget, stepsOf, type ShowStep } from "./target.js";

const STEPS: ShowStep[] = [0, 1, 2, 3, 4].map((id) => ({ id, opensPage: id === 0, resizes: false }));

test("a picture taken after an action restores to its own snapshot", () => {
  assert.equal(restoreTarget({ snapshotId: 3, before: false }, STEPS), 3);
  assert.equal(restoreTarget({ snapshotId: 0, before: false }, STEPS), 0);
});

test("a picture taken just before an action restores to the snapshot before it", () => {
  assert.equal(restoreTarget({ snapshotId: 3, before: true }, STEPS), 2);
  assert.equal(restoreTarget({ snapshotId: 4, before: true }, [4, 0, 2].map((id) => ({ id, opensPage: false, resizes: false }))), 2);
});

test("before the first snapshot the page is brought to where the show starts, not to a state not seen yet", () => {
  assert.equal(restoreTarget(null, [2, 1, 3].map((id) => ({ id, opensPage: id === 1, resizes: false }))), 1);
  assert.equal(restoreTarget({ snapshotId: 0, before: true }, STEPS), null);
  const clickFirst = [0, 1].map((id) => ({ id, opensPage: false, resizes: false }));
  assert.equal(restoreTarget(null, clickFirst), null);
  assert.equal(restoreTarget({ snapshotId: 0, before: true }, clickFirst), null);
});

test("a show that sets a size before it opens its first page starts the frame on that page at that size", () => {
  const sized: ShowStep[] = [
    { id: 0, opensPage: false, resizes: true },
    { id: 1, opensPage: true, resizes: false },
    { id: 2, opensPage: false, resizes: false },
  ];
  assert.equal(restoreTarget(null, sized), 0);
  assert.equal(restoreTarget(null, [{ id: 0, opensPage: false, resizes: true }, { id: 1, opensPage: false, resizes: false }]), null);
  assert.equal(restoreTarget(null, [{ id: 0, opensPage: false, resizes: true }]), null);
});

test("a show without snapshots has nothing to restore to", () => {
  assert.equal(restoreTarget(null, []), null);
  assert.equal(restoreTarget({ snapshotId: 2, before: false }, []), null);
});

test("a picture the recap does not list falls back to the nearest snapshot at or before it", () => {
  assert.equal(restoreTarget({ snapshotId: 7, before: false }, STEPS), 4);
  assert.equal(restoreTarget({ snapshotId: 7, before: true }, STEPS), 4);
});

test("the steps of a show know which snapshot opened a page", () => {
  const beat = (action: "goto" | "click" | "viewport") => ({ kind: "do" as const, text: "", action, find: "" as const, role: "", query: "", value: "" });
  const presentation = { points: [{ title: "", relatesTo: [], beats: [beat("viewport"), beat("goto"), beat("click")], visual: { kind: "none" as const, source: "", caption: "" } }] };
  const snapshot = (id: number, beatIndex: number) => ({ id, pointIndex: 0, beatIndex, file: "", url: "", status: null, box: null, before: null });
  assert.deepEqual(stepsOf([snapshot(0, 0), snapshot(1, 1), snapshot(2, 2)], presentation), [
    { id: 0, opensPage: false, resizes: true },
    { id: 1, opensPage: true, resizes: false },
    { id: 2, opensPage: false, resizes: false },
  ]);
});
