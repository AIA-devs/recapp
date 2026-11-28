import assert from "node:assert/strict";
import { test } from "node:test";
import { ChangeList, chosenChanges, hasDone, inProgress, parseChangeMessage, unknownCount, waitingCount, workPhase, type ChangeMessage } from "./list.js";
import type { ChangeRequest } from "./types.js";

const change = (id: string, status: ChangeRequest["status"], notedAt = `2026-11-28T01:0${id.length % 10}:00.000Z`, text = `Change ${id}`): ChangeRequest => ({
  id,
  text,
  at: { time: 4200, pointIndex: 0, beatIndex: 1, snapshotId: 0, url: "http://localhost:4870/" },
  picture: null,
  questionId: null,
  notedAt,
  status,
  result: null,
  attempts: 0,
  uncertain: false,
  agent: null,
});

const put = (data: ChangeRequest): ChangeMessage => ({ event: "change", data });

test("keeps change requests oldest first and updates them by id", () => {
  const list = new ChangeList();
  let calls = 0;
  list.subscribe(() => calls++);
  list.receive(put(change("b", "noted", "2026-11-28T01:02:00.000Z")));
  list.receive(put(change("a", "noted", "2026-11-28T01:01:00.000Z")));
  list.receive(put(change("c", "noted", "2026-11-28T01:03:00.000Z")));
  assert.deepEqual(
    list.getState().changes.map((item) => item.id),
    ["a", "b", "c"],
  );
  list.receive(put({ ...change("b", "sent", "2026-11-28T01:02:00.000Z"), text: "Edited" }));
  assert.equal(list.find("b")?.status, "sent");
  assert.equal(list.find("b")?.text, "Edited");
  assert.deepEqual(
    list.getState().changes.map((item) => item.id),
    ["a", "b", "c"],
  );
  list.receive({ event: "change", data: { ...change("a", "noted"), removed: true } });
  assert.deepEqual(
    list.getState().changes.map((item) => item.id),
    ["b", "c"],
  );
  assert.equal(calls, 5);
  assert.equal("removed" in (list.find("b") ?? {}), false);
});

test("collects the report of a run and closes it", () => {
  const list = new ChangeList();
  list.receive({ event: "work", data: { runId: "r1", delta: "Changed " } });
  list.receive({ event: "work", data: { runId: "r1", delta: "the colour." } });
  list.receive({ event: "work", data: { runId: "r1", delta: "" } });
  assert.deepEqual(list.getState().run, { id: "r1", text: "Changed the colour.", done: null });
  list.receive({ event: "workdone", data: { runId: "r1", ok: true, summary: "Done." } });
  assert.deepEqual(list.getState().run, { id: "r1", text: "Changed the colour.", done: { runId: "r1", ok: true, summary: "Done." } });
  list.receive({ event: "work", data: { runId: "r2", delta: "Next" } });
  assert.deepEqual(list.getState().run, { id: "r2", text: "Next", done: null });
  list.receive({ event: "workdone", data: { runId: "r3", ok: false, summary: "Stopped." } });
  assert.deepEqual(list.getState().run, { id: "r3", text: "", done: { runId: "r3", ok: false, summary: "Stopped." } });
});

test("after a reconnect, drops what is gone and keeps what came in since", () => {
  const list = new ChangeList();
  list.receive(put(change("a", "noted")));
  list.receive(put(change("bb", "noted")));
  list.receive({ event: "work", data: { runId: "r1", delta: "Half a report" } });
  list.opened();
  assert.equal(list.getState().run, null);
  list.receive({ event: "work", data: { runId: "r1", delta: "The whole report" } });
  list.receive(put(change("ccc", "noted")));
  list.reconcile([change("a", "noted"), change("dddd", "noted")]);
  assert.deepEqual(
    list.getState().changes.map((item) => item.id),
    ["a", "ccc", "dddd"],
  );
  assert.equal(list.getState().run?.text, "The whole report");
});

test("does not bring back a change removed while the list was being read", () => {
  const list = new ChangeList();
  list.receive(put(change("a", "noted")));
  list.opened();
  list.receive({ event: "change", data: { ...change("a", "noted"), removed: true } });
  list.reconcile([change("a", "noted")]);
  assert.deepEqual(list.getState().changes, []);
});

test("reads only well formed stream messages", () => {
  const good = change("abcdef123456", "noted");
  const { attempts: _attempts, uncertain: _uncertain, ...older } = good;
  assert.deepEqual(parseChangeMessage("change", JSON.stringify(older)), { event: "change", data: good }, "a request from before attempts were counted reads as never attempted");
  assert.deepEqual(parseChangeMessage("change", JSON.stringify(good)), { event: "change", data: good });
  assert.deepEqual(parseChangeMessage("change", JSON.stringify({ ...good, removed: true })), { event: "change", data: { ...good, removed: true } });
  assert.deepEqual(parseChangeMessage("change", JSON.stringify({ ...good, removed: false })), { event: "change", data: good });
  assert.equal(parseChangeMessage("change", JSON.stringify({ ...good, status: "lost" })), null);
  assert.equal(parseChangeMessage("change", JSON.stringify({ ...good, at: { time: 1 } })), null);
  assert.equal(parseChangeMessage("change", "{"), null);
  assert.deepEqual(parseChangeMessage("work", '{"runId":"r1","delta":"x"}'), { event: "work", data: { runId: "r1", delta: "x" } });
  assert.equal(parseChangeMessage("work", '{"runId":"","delta":"x"}'), null);
  assert.equal(parseChangeMessage("work", '{"runId":"r1","delta":3}'), null);
  assert.deepEqual(parseChangeMessage("workdone", '{"runId":"r1","ok":false,"summary":"No"}'), { event: "workdone", data: { runId: "r1", ok: false, summary: "No" } });
  assert.equal(parseChangeMessage("workdone", '{"runId":"r1","ok":"yes","summary":"No"}'), null);
  assert.equal(parseChangeMessage("question", JSON.stringify(good)), null);
});

test("counts what waits, picks what can be sent, and tells the phase of the work", () => {
  const changes = [change("a", "noted"), change("bb", "failed"), change("ccc", "done"), change("dddd", "noted")];
  assert.equal(waitingCount(changes), 3, "a failed request waits to be sent again, so it counts like a noted one");
  assert.equal(unknownCount(changes), 0);
  assert.equal(unknownCount([...changes, { ...change("e", "failed"), uncertain: true }]), 1);
  assert.deepEqual(
    chosenChanges(changes, new Set(["dddd"])).map((item) => item.id),
    ["a", "bb"],
  );
  assert.deepEqual(inProgress(changes), []);
  assert.equal(workPhase({ changes, run: null }), "idle");
  assert.equal(workPhase({ changes: [change("a", "sent")], run: null }), "waiting");
  assert.equal(workPhase({ changes: [change("a", "working"), change("bb", "sent")], run: { id: "r", text: "", done: null } }), "working");
  assert.equal(workPhase({ changes: [change("a", "done")], run: { id: "r", text: "Done", done: { runId: "r", ok: true, summary: "" } } }), "finished");
  assert.equal(hasDone({ changes, run: null }), true);
  assert.equal(hasDone({ changes: [change("a", "failed")], run: null }), false);
});
