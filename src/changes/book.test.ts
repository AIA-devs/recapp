import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { Moment } from "../ask/types.js";
import { ChangeBook, CHANGES_FILE, parseStoredChanges, STOPPED, STOPPED_RUN } from "./book.js";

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
  assert.deepEqual(first, { id: first.id, text: "Make the button green", at, picture: null, questionId: "aaaaaaaaaaaa", notedAt: "2026-11-28T01:00:00.000Z", status: "noted", result: null });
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

test("marks work that a stopped RECAPP left behind as failed, so it can be sent again", async () => {
  const dir = await folder();
  const { book } = await ChangeBook.open(dir);
  const noted = book.add("Stays noted", at, null);
  const sent = book.add("Was sent", at, null);
  const working = book.add("Was being carried out", at, null);
  sent.status = "sent";
  working.status = "working";
  const run = book.startRun([sent.id, working.id], new Date("2026-11-28T01:00:00Z"));
  run.text = "I changed the";
  run.running = { pid: 4242, copyId: "copy-1", owner: 77 };
  assert.equal(book.active(), true);
  await book.save();

  const reopened = await ChangeBook.open(dir, new Date("2026-11-28T01:05:00Z"));
  assert.deepEqual(reopened.survivor, { pid: 4242, copyId: "copy-1", owner: 77 });
  const after = reopened.book;
  assert.equal(after.get(noted.id)?.status, "noted");
  for (const id of [sent.id, working.id]) {
    assert.equal(after.get(id)?.status, "failed");
    assert.equal(after.get(id)?.result, STOPPED);
  }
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
