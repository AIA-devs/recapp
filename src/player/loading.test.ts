import assert from "node:assert/strict";
import { test } from "node:test";
import { loadingView } from "./loading.js";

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
