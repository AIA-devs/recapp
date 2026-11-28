import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";
import { groupsOf, MARK_VARIABLE, markedProcesses, owner, ownerRuns, startTimeOf, stopMarked } from "./processes.js";

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

test("finds what a run started by its mark, even after it left the run's process group, and stops it", async () => {
  const mark = `test.${process.pid}.${Date.now()}`;
  const escaped = spawn("sleep", ["600"], { detached: true, stdio: "ignore", env: { ...process.env, [MARK_VARIABLE]: mark } });
  const other = spawn("sleep", ["600"], { detached: true, stdio: "ignore", env: { ...process.env, [MARK_VARIABLE]: `${mark}-not` } });
  escaped.unref();
  other.unref();
  try {
    const deadline = Date.now() + 5000;
    while (markedProcesses(mark).length === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 50));
    const found = markedProcesses(mark);
    assert.deepEqual(
      found.map((item) => item.pid),
      [escaped.pid],
    );
    assert.deepEqual(groupsOf(found), [{ group: escaped.pid, startTime: startTimeOf(escaped.pid ?? 0) }]);
    assert.equal(await stopMarked(mark, [], 2000), 1);
    const gone = Date.now() + 3000;
    while (startTimeOf(escaped.pid ?? 0) !== null && Date.now() < gone) await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(startTimeOf(escaped.pid ?? 0), null, "the marked process is gone or only waits to be reaped");
    assert.equal(alive(other.pid ?? 0), true);
  } finally {
    try {
      process.kill(other.pid ?? 0, "SIGKILL");
    } catch {}
  }
});

test("tells a RECAPP process that still runs by its start time, not by its process id", () => {
  const me = owner();
  assert.equal(me.pid, process.pid);
  assert.ok(me.startTime !== null);
  assert.equal(ownerRuns(me), false, "this very process is not another owner");
  assert.equal(ownerRuns({ pid: process.ppid, startTime: startTimeOf(process.ppid) }), true);
  assert.equal(ownerRuns({ pid: process.ppid, startTime: "0" }), false, "a reused process id with another start time is not the owner");
  assert.equal(ownerRuns({ pid: 2 ** 22 + 4321, startTime: "1" }), false);
  assert.equal(ownerRuns(null), false);
});
