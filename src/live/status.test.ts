import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, ASLEEP, type LiveEvent, type LiveStatus } from "./status.js";

function after(events: LiveEvent[], from: LiveStatus = ASLEEP): LiveStatus {
  return events.reduce(advance, from);
}

const ready = after([{ type: "wake" }, { type: "woken" }]);
const atFour = after([{ type: "restoring", fresh: true }, { type: "moved", url: "http://localhost:4000/" }, { type: "reached", snapshotId: 4 }, { type: "restored", warning: null }], ready);

test("a session starts asleep with nothing to report", () => {
  assert.deepEqual(ASLEEP, { state: "asleep", snapshotId: null, offScript: false, url: null, warning: null, error: null });
});

test("waking goes through waking to ready", () => {
  assert.equal(advance(ASLEEP, { type: "wake" }).state, "waking");
  assert.deepEqual(ready, { state: "ready", snapshotId: null, offScript: false, url: null, warning: null, error: null });
});

test("waking a session that is already up changes nothing", () => {
  const waking = advance(ASLEEP, { type: "wake" });
  assert.equal(advance(waking, { type: "wake" }), waking);
  assert.equal(advance(ready, { type: "wake" }), ready);
  assert.equal(advance(atFour, { type: "wake" }), atFour);
});

test("a failed wake keeps the reason and can be tried again", () => {
  const failed = after([{ type: "wake" }, { type: "failed", error: "The product did not answer" }]);
  assert.deepEqual(failed, { state: "failed", snapshotId: null, offScript: false, url: null, warning: null, error: "The product did not answer" });
  assert.deepEqual(advance(failed, { type: "wake" }), { state: "waking", snapshotId: null, offScript: false, url: null, warning: null, error: null });
});

test("a restore reports each snapshot it reaches and ends ready at the last one", () => {
  const restoring = advance(ready, { type: "restoring", fresh: true });
  assert.equal(restoring.state, "restoring");
  const midway = advance(restoring, { type: "reached", snapshotId: 2 });
  assert.deepEqual([midway.state, midway.snapshotId], ["restoring", 2]);
  assert.deepEqual(atFour, { state: "ready", snapshotId: 4, offScript: false, url: "http://localhost:4000/", warning: null, error: null });
});

test("a restore from a clean start forgets the old place, a continued one keeps it", () => {
  assert.deepEqual(advance(atFour, { type: "restoring", fresh: true }), { state: "restoring", snapshotId: null, offScript: false, url: null, warning: null, error: null });
  assert.deepEqual(advance(atFour, { type: "restoring", fresh: false }), { ...atFour, state: "restoring" });
});

test("a restore that cannot be exact ends ready and says so", () => {
  const inexact = after([{ type: "restoring", fresh: true }, { type: "reached", snapshotId: 1 }, { type: "restored", warning: "The live page is not exactly at snapshot 1" }], ready);
  assert.deepEqual([inexact.state, inexact.snapshotId, inexact.warning, inexact.error], ["ready", 1, "The live page is not exactly at snapshot 1", null]);
});

test("the next restore clears the warning of the last one", () => {
  const inexact = after([{ type: "restoring", fresh: true }, { type: "restored", warning: "not exact" }], ready);
  assert.equal(advance(inexact, { type: "restoring", fresh: false }).warning, null);
});

test("the first action after a restore goes off the script, and later ones change nothing", () => {
  const acted = advance(atFour, { type: "acted" });
  assert.deepEqual(acted, { ...atFour, offScript: true });
  assert.equal(advance(acted, { type: "acted" }), acted);
});

test("a restore brings the page back onto the script", () => {
  const acted = advance(atFour, { type: "acted" });
  assert.equal(after([{ type: "restoring", fresh: true }, { type: "reached", snapshotId: 0 }, { type: "restored", warning: null }], acted).offScript, false);
});

test("actions are not counted while the page is not ready", () => {
  const restoring = advance(ready, { type: "restoring", fresh: true });
  assert.equal(advance(restoring, { type: "acted" }), restoring);
  assert.equal(advance(ASLEEP, { type: "acted" }), ASLEEP);
});

test("the address follows the page, and the same address changes nothing", () => {
  const moved = advance(atFour, { type: "moved", url: "http://localhost:4000/about" });
  assert.equal(moved.url, "http://localhost:4000/about");
  assert.equal(advance(moved, { type: "moved", url: "http://localhost:4000/about" }), moved);
  assert.equal(advance(ASLEEP, { type: "moved", url: "http://localhost:4000/" }), ASLEEP);
});

test("sleep forgets everything, from any state", () => {
  for (const status of [ready, atFour, advance(atFour, { type: "acted" }), advance(ready, { type: "restoring", fresh: true }), advance(ASLEEP, { type: "wake" })]) {
    assert.deepEqual(advance(status, { type: "slept" }), ASLEEP);
  }
  assert.equal(advance(ASLEEP, { type: "slept" }), ASLEEP);
});

test("a failure while running loses the page, and nothing fails while asleep", () => {
  assert.deepEqual(advance(atFour, { type: "failed", error: "The browser stopped" }), { state: "failed", snapshotId: null, offScript: false, url: null, warning: null, error: "The browser stopped" });
  assert.equal(advance(ASLEEP, { type: "failed", error: "late" }), ASLEEP);
});

test("events that do not fit the state are ignored", () => {
  assert.equal(advance(ASLEEP, { type: "woken" }), ASLEEP);
  assert.equal(advance(ready, { type: "reached", snapshotId: 3 }), ready);
  assert.equal(advance(ready, { type: "restored", warning: null }), ready);
  const waking = advance(ASLEEP, { type: "wake" });
  assert.equal(advance(waking, { type: "restoring", fresh: true }), waking);
});

test("a restore that takes over from another keeps restoring and forgets the old place only from a clean start", () => {
  const underway = after([{ type: "restoring", fresh: true }, { type: "reached", snapshotId: 2 }], ready);
  assert.deepEqual(advance(underway, { type: "restoring", fresh: false }), { ...underway, warning: null });
  assert.deepEqual(advance(underway, { type: "restoring", fresh: true }), { state: "restoring", snapshotId: null, offScript: false, url: null, warning: null, error: null });
});

test("a restore that failed part way ends ready, off the script, with the reason as a warning and no error", () => {
  const failed = after([{ type: "restoring", fresh: true }, { type: "reached", snapshotId: 1 }, { type: "restored", warning: "Replaying stopped after snapshot 1", offScript: true }], ready);
  assert.deepEqual([failed.state, failed.snapshotId, failed.offScript, failed.warning, failed.error], ["ready", 1, true, "Replaying stopped after snapshot 1", null]);
});

test("something the page was refused becomes a warning while the page is up, and only then", () => {
  const warned = advance(atFour, { type: "warned", warning: "The page tried to go elsewhere" });
  assert.deepEqual(warned, { ...atFour, warning: "The page tried to go elsewhere" });
  assert.equal(advance(warned, { type: "warned", warning: "The page tried to go elsewhere" }), warned);
  assert.equal(advance(warned, { type: "warned", warning: null }).warning, null);
  assert.equal(advance(ASLEEP, { type: "warned", warning: "late" }), ASLEEP);
  const waking = advance(ASLEEP, { type: "wake" });
  assert.equal(advance(waking, { type: "warned", warning: "early" }), waking);
});

test("a failure or sleep clears the warning", () => {
  const warned = advance(atFour, { type: "warned", warning: "The page tried to go elsewhere" });
  assert.equal(advance(warned, { type: "failed", error: "The product stopped" }).warning, null);
  assert.equal(advance(warned, { type: "slept" }).warning, null);
});
