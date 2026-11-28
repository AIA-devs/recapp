import assert from "node:assert/strict";
import { test } from "node:test";
import { ASLEEP } from "../live/status.js";
import { restoreProgress, restoreTarget } from "./target.js";

const IDS = [0, 1, 2, 3, 4];

test("a picture taken after an action restores to its own snapshot", () => {
  assert.equal(restoreTarget({ snapshotId: 3, before: false }, IDS), 3);
  assert.equal(restoreTarget({ snapshotId: 0, before: false }, IDS), 0);
});

test("a picture taken just before an action restores to the snapshot before it", () => {
  assert.equal(restoreTarget({ snapshotId: 3, before: true }, IDS), 2);
  assert.equal(restoreTarget({ snapshotId: 4, before: true }, [4, 0, 2]), 2);
  assert.equal(restoreTarget({ snapshotId: 0, before: true }, IDS), 0);
});

test("a title card before any picture restores to the first snapshot", () => {
  assert.equal(restoreTarget(null, [2, 1, 3]), 1);
});

test("a show without snapshots has nothing to restore to", () => {
  assert.equal(restoreTarget(null, []), null);
  assert.equal(restoreTarget({ snapshotId: 2, before: false }, []), null);
});

test("a picture the recap does not list falls back to the nearest snapshot at or before it", () => {
  assert.equal(restoreTarget({ snapshotId: 7, before: false }, IDS), 4);
  assert.equal(restoreTarget({ snapshotId: 7, before: true }, IDS), 4);
});

test("restore progress counts replayed actions up to the target", () => {
  const restoring = { ...ASLEEP, state: "restoring" as const };
  assert.deepEqual(restoreProgress({ ...restoring, snapshotId: null }, 3, IDS), { done: 0, total: 4 });
  assert.deepEqual(restoreProgress({ ...restoring, snapshotId: 1 }, 3, IDS), { done: 2, total: 4 });
  assert.deepEqual(restoreProgress({ ...restoring, snapshotId: 3 }, 3, IDS), { done: 4, total: 4 });
  assert.equal(restoreProgress({ ...restoring, snapshotId: 1 }, null, IDS), null);
  assert.equal(restoreProgress({ ...restoring, snapshotId: 1 }, 9, IDS), null);
  assert.equal(restoreProgress({ ...ASLEEP, state: "ready", snapshotId: 1 }, 3, IDS), null);
  assert.equal(restoreProgress(null, 3, IDS), null);
});
