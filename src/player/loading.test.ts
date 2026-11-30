import assert from "node:assert/strict";
import { test } from "node:test";
import { loadingView, preparingNote } from "./loading.js";

const NONE = { total: 0, settled: 0, ready: true };

test("while snapshots load, the view counts the loaded snapshots", () => {
  assert.deepEqual(loadingView({ total: 8, settled: 2, ready: false }, { total: 5, settled: 5, ready: true }), { text: "Loading snapshots 2 of 8", share: 0.25 });
});

test("snapshots are counted first even when the narration is still loading too", () => {
  assert.deepEqual(loadingView({ total: 4, settled: 1, ready: false }, { total: 6, settled: 0, ready: false }), { text: "Loading snapshots 1 of 4", share: 0.25 });
});

test("once the snapshots are in, the view counts the loaded narration", () => {
  assert.deepEqual(loadingView({ total: 4, settled: 4, ready: true }, { total: 10, settled: 7, ready: false }), { text: "Loading the narration 7 of 10", share: 0.7 });
});

test("a show without narration only counts snapshots", () => {
  assert.deepEqual(loadingView({ total: 3, settled: 0, ready: false }, NONE), { text: "Loading snapshots 0 of 3", share: 0 });
});

test("nothing to count fills the bar instead of dividing by zero", () => {
  assert.equal(loadingView(NONE, NONE).share, 1);
});

test("at the end of what is prepared, the view names the point the show waits for", () => {
  const points = [{ start: 0, end: 4000 }, { start: 4000, end: 4000 }, { start: 4000, end: 9000 }, { start: 9000, end: 12000 }];
  const chapters = [{ pointIndex: 0, number: 1 }, { pointIndex: 2, number: 2 }, { pointIndex: 3, number: 3 }];
  assert.equal(preparingNote({ prepared: 4000, points }, chapters), "Point 2 is still being prepared");
  assert.equal(preparingNote({ prepared: 9000, points }, chapters), "Point 3 is still being prepared");
  assert.equal(preparingNote({ prepared: 12000, points }, chapters), "The rest of the show is still being prepared");
});
