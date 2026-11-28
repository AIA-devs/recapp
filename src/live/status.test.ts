import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, ASLEEP, type LiveEvent, type LiveStatus } from "./status.js";

function after(events: LiveEvent[], from: LiveStatus = ASLEEP): LiveStatus {
  return events.reduce(advance, from);
}

const ready = after([{ type: "wake" }, { type: "woken" }]);

test("a session starts asleep with nothing to report", () => {
  assert.deepEqual(ASLEEP, { state: "asleep", error: null });
});

test("waking goes through waking to ready", () => {
  assert.equal(advance(ASLEEP, { type: "wake" }).state, "waking");
  assert.deepEqual(ready, { state: "ready", error: null });
});

test("waking a session that is already up changes nothing", () => {
  const waking = advance(ASLEEP, { type: "wake" });
  assert.equal(advance(waking, { type: "wake" }), waking);
  assert.equal(advance(ready, { type: "wake" }), ready);
});

test("a failed wake keeps the reason and can be tried again", () => {
  const failed = after([{ type: "wake" }, { type: "failed", error: "The product did not answer" }]);
  assert.deepEqual(failed, { state: "failed", error: "The product did not answer" });
  assert.deepEqual(advance(failed, { type: "wake" }), { state: "waking", error: null });
});

test("sleep forgets everything, from any state", () => {
  for (const status of [ready, advance(ASLEEP, { type: "wake" }), after([{ type: "wake" }, { type: "failed", error: "late" }])]) {
    assert.deepEqual(advance(status, { type: "slept" }), ASLEEP);
  }
  assert.equal(advance(ASLEEP, { type: "slept" }), ASLEEP);
});

test("a failure while running keeps the reason, and nothing fails while asleep", () => {
  assert.deepEqual(advance(ready, { type: "failed", error: "The product stopped" }), { state: "failed", error: "The product stopped" });
  assert.equal(advance(ASLEEP, { type: "failed", error: "late" }), ASLEEP);
});

test("events that do not fit the state are ignored", () => {
  assert.equal(advance(ASLEEP, { type: "woken" }), ASLEEP);
  assert.equal(advance(ready, { type: "woken" }), ready);
});
