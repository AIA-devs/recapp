import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { Moment } from "../ask/types.js";
import { ChangeBook, CHANGES_FILE, parseStoredChanges, STOPPED_QUEUED, STOPPED_RUN, STOPPED_WORKING } from "./book.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };
const roots: string[] = [];
after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function folder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "recapp-changes-book-"));
  roots.push(root);
  return root;
}

test("keeps change requests with the recap, oldest first", async () => {
  const dir = await folder();
  const { book, problem, survivor } = await ChangeBook.open(dir);
  assert.equal(problem, null);
  assert.equal(survivor, null);
  const first = book.add("Make the button green", at, "aaaaaaaaaaaa", new Date("2026-11-28T01:00:00Z"));
  const second = book.add("Bigger title", { ...at, snapshotId: null, url: null }, null, new Date("2026-11-28T01:01:00Z"));
  assert.match(first.id, /^[a-f0-9]{12}$/);
  assert.notEqual(first.id, second.id);
  assert.deepEqual(first, { id: first.id, text: "Make the button green", at, picture: null, questionId: "aaaaaaaaaaaa", notedAt: "2026-11-28T01:00:00.000Z", status: "noted", result: null, attempts: 0, uncertain: false, agent: null });
  await book.save();
  const again = (await ChangeBook.open(dir)).book;
  assert.deepEqual(again.list(), [first, second]);
  assert.equal(again.active(), false);
  assert.equal(again.remove(first.id)?.id, first.id);
  assert.equal(again.remove(first.id), null);
  assert.deepEqual(
    again.list().map((change) => change.id),
    [second.id],
  );
});

test("after a stop, a request that was only queued was not attempted, and one that was being worked on may be done in part", async () => {
  const dir = await folder();
  const { book } = await ChangeBook.open(dir);
  const noted = book.add("Stays noted", at, null);
  const sent = book.add("Was queued", at, null);
  const working = book.add("Was being carried out", at, null);
  sent.status = "sent";
  working.status = "working";
  working.attempts = 1;
  const run = book.startRun([sent.id, working.id], new Date("2026-11-28T01:00:00Z"));
  run.text = "I changed the";
  run.running = { pid: 4242, startTime: "123", copyId: "copy-1", mark: "abcd1234.0badc0de", owner: { pid: 77, startTime: "9" }, groups: [{ group: 4300, startTime: "124" }] };
  assert.equal(book.active(), true);
  await book.save();

  const reopened = await ChangeBook.open(dir, new Date("2026-11-28T01:05:00Z"));
  assert.deepEqual(reopened.survivor, { pid: 4242, startTime: "123", copyId: "copy-1", mark: "abcd1234.0badc0de", owner: { pid: 77, startTime: "9" }, groups: [{ group: 4300, startTime: "124" }] });
  const after = reopened.book;
  assert.equal(after.get(noted.id)?.status, "noted");
  assert.deepEqual(
    [after.get(sent.id)?.status, after.get(sent.id)?.uncertain, after.get(sent.id)?.attempts, after.get(sent.id)?.result],
    ["failed", false, 0, STOPPED_QUEUED],
  );
  assert.deepEqual(
    [after.get(working.id)?.status, after.get(working.id)?.uncertain, after.get(working.id)?.attempts, after.get(working.id)?.result],
    ["failed", true, 1, STOPPED_WORKING],
  );
  assert.match(STOPPED_QUEUED, /nothing was done/);
  assert.match(STOPPED_WORKING, /may be done in whole or in part/);
  const last = after.lastRun();
  assert.equal(last?.id, run.id);
  assert.equal(last?.finishedAt, "2026-11-28T01:05:00.000Z");
  assert.equal(last?.ok, false);
  assert.equal(last?.summary, STOPPED_RUN);
  assert.equal(last?.running, null);
  assert.equal(last?.text, "I changed the");
  assert.equal(after.active(), false);
  const stored = JSON.parse(await readFile(join(dir, CHANGES_FILE), "utf8")) as { changes: { status: string }[] };
  assert.deepEqual(
    stored.changes.map((change) => change.status),
    ["noted", "failed", "failed"],
  );
  assert.equal((await ChangeBook.open(dir)).survivor, null);
});

test("reads requests kept before attempts were counted as never attempted", async () => {
  const dir = await folder();
  await writeFile(
    join(dir, CHANGES_FILE),
    JSON.stringify({ changes: [{ id: "aaaaaaaaaaaa", text: "Green", at, picture: null, questionId: null, notedAt: "2026-11-28T01:00:00.000Z", status: "noted", result: null }], runs: [] }),
  );
  const { book, problem } = await ChangeBook.open(dir);
  assert.equal(problem, null);
  assert.deepEqual(book.get("aaaaaaaaaaaa"), { id: "aaaaaaaaaaaa", text: "Green", at, picture: null, questionId: null, notedAt: "2026-11-28T01:00:00.000Z", status: "noted", result: null, attempts: 0, uncertain: false, agent: null });
});

test("a change handed to a running agent stays handed after a stop, with what RECAPP needs to follow the reply", async () => {
  const dir = await folder();
  const { book } = await ChangeBook.open(dir);
  const handed = book.add("Green button", at, null);
  const queued = book.add("Bigger title", at, null);
  const agent = { id: "peer-session", name: "Style the board", kind: "running" as const };
  handed.status = "handed";
  handed.agent = agent;
  queued.status = "sent";
  queued.agent = { id: "new-session", name: "recapp: Bigger title", kind: "new" };
  const run = book.startRun([handed.id, queued.id]);
  run.handoffs = [
    { agent, ids: [handed.id], text: "the text", holds: true, state: "handed", msgId: "msg-1", seen: true, until: "2026-11-28T02:00:00.000Z" },
    { agent: queued.agent, ids: [queued.id], text: "other text", holds: false, state: "queued", msgId: null, seen: false, until: null },
  ];
  await book.save();
  const after = (await ChangeBook.open(dir)).book;
  assert.deepEqual([after.get(handed.id)?.status, after.get(handed.id)?.agent], ["handed", agent]);
  assert.deepEqual([after.get(queued.id)?.status, after.get(queued.id)?.result], ["failed", STOPPED_QUEUED]);
  assert.deepEqual(after.lastRun()?.handoffs, [
    { agent, ids: [handed.id], text: "the text", holds: true, state: "handed", msgId: "msg-1", seen: true, until: "2026-11-28T02:00:00.000Z" },
    { agent: queued.agent, ids: [queued.id], text: "other text", holds: false, state: "failed", msgId: null, seen: false, until: null },
  ]);
  assert.equal(after.active(), false, "a change with an agent that works on it in its own session does not hold up the next send");
});

test("reads a run kept before changes went to agents, without hand-offs, and refuses an agent of an unknown kind", async () => {
  const dir = await folder();
  const change = { id: "aaaaaaaaaaaa", text: "Green", at, picture: null, questionId: null, notedAt: "2026-11-28T01:00:00.000Z", status: "done", result: "Done.", attempts: 1, uncertain: false };
  await writeFile(join(dir, CHANGES_FILE), JSON.stringify({ changes: [change], runs: [{ id: "0badc0de", ids: [change.id], startedAt: "2026-11-28T01:00:00.000Z", finishedAt: "2026-11-28T01:01:00.000Z", text: "", ok: true, summary: "Done.", recapId: null, running: null }] }));
  const { book, problem } = await ChangeBook.open(dir);
  assert.equal(problem, null);
  assert.deepEqual(book.lastRun()?.handoffs, []);
  assert.equal(book.get(change.id)?.agent, null);
  assert.equal(parseStoredChanges(JSON.stringify({ changes: [{ ...change, agent: { id: "x", name: "y", kind: "robot" } }], runs: [] }))?.complete, false);
});

test("moves a file it cannot read aside instead of writing over it", async () => {
  const dir = await folder();
  await writeFile(join(dir, CHANGES_FILE), '{"changes": [{"id": "x"}], "runs": []}');
  const { book, problem } = await ChangeBook.open(dir, new Date("2026-11-28T01:00:00Z"));
  assert.match(problem ?? "", /could not be read, so it was moved to/);
  assert.deepEqual(book.list(), []);
  const files = await readdir(dir);
  assert.ok(files.some((file) => file.startsWith(`${CHANGES_FILE}.unreadable-2026-11-28T01-00-00-000Z`)));
  assert.equal(parseStoredChanges("not json"), null);
  assert.equal(parseStoredChanges("[]"), null);
});
