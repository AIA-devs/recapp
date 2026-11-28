import assert from "node:assert/strict";
import { test } from "node:test";
import { BATCH_SIZE, FLUSH_EVERY_MS, LogBatch, MAX_BATCH, MAX_WAITING, narrationDebugAsked } from "./narrationLog.js";

test("the narration log is on only when the address or the tab asks for it", () => {
  assert.equal(narrationDebugAsked("?debug=narration", null), true);
  assert.equal(narrationDebugAsked("?t=4000&debug=narration", null), true);
  assert.equal(narrationDebugAsked("", "narration"), true);
  assert.equal(narrationDebugAsked("", null), false);
  assert.equal(narrationDebugAsked("?debug=other", null), false);
});

test("entries are sent in batches, when enough have gathered or some time has passed", () => {
  const batch = new LogBatch(0);
  batch.add({ t: 1, kind: "play" });
  assert.equal(batch.take(10), null);
  assert.deepEqual(batch.take(FLUSH_EVERY_MS), [{ t: 1, kind: "play" }]);
  for (let index = 0; index < BATCH_SIZE; index++) batch.add({ t: index, kind: "clock" });
  assert.equal(batch.take(FLUSH_EVERY_MS + 1)?.length, BATCH_SIZE);
  batch.add({ t: 5, kind: "pause" });
  assert.equal(batch.take(FLUSH_EVERY_MS + 2, true)?.length, 1);
  assert.equal(batch.take(FLUSH_EVERY_MS * 10, true), null);
});

test("a batch is limited, what waits is limited, and what was dropped is said", () => {
  const batch = new LogBatch(0);
  for (let index = 0; index < MAX_WAITING + 3; index++) batch.add({ t: index, kind: "clock" });
  const first = batch.take(0, true);
  assert.equal(first?.length, MAX_BATCH + 1);
  assert.deepEqual(first?.[0], { t: 3, kind: "dropped", count: 3 });
  batch.close();
  batch.add({ t: 1, kind: "play" });
  assert.equal(batch.take(0, true), null);
  assert.equal(batch.waiting, 0);
});
