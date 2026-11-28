import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { appendLog, logLines, MAX_ENTRIES, MAX_LINE_BYTES } from "./narration-log.js";

test("keeps the plain fields of each entry, one line each, with the page and the time it came", () => {
  const lines = logLines({ page: "ab12", entries: [{ t: 12.5, kind: "audio-play", file: "41c7d296", placed: false, nested: { no: 1 } }] }, "2026-11-28T12:00:00.000Z");
  assert.deepEqual(lines?.map((line) => JSON.parse(line)), [{ received: "2026-11-28T12:00:00.000Z", page: "ab12", t: 12.5, kind: "audio-play", file: "41c7d296", placed: false }]);
});

test("refuses what is not a log, and leaves out an entry that is too long", () => {
  assert.equal(logLines(null, "x"), null);
  assert.equal(logLines({ page: "a/b", entries: [] }, "x"), null);
  assert.equal(logLines({ page: "a", entries: "no" }, "x"), null);
  assert.equal(logLines({ page: "a", entries: [1] }, "x"), null);
  assert.equal(logLines({ page: "a", entries: Array.from({ length: MAX_ENTRIES + 1 }, () => ({})) }, "x"), null);
  assert.deepEqual(logLines({ page: "a", entries: [{ text: "x".repeat(MAX_LINE_BYTES) }] }, "x"), []);
});

test("appends to the file until it reaches its limit, then keeps nothing more", async () => {
  const dir = await mkdtemp(join(tmpdir(), "recapp-log-"));
  try {
    const path = join(dir, "narration-debug.log");
    assert.deepEqual(await appendLog(path, ["one", "two"], 12), { kept: 2, full: false });
    assert.equal(await readFile(path, "utf8"), "one\ntwo\n");
    assert.equal((await stat(path)).mode & 0o777, 0o600);
    assert.deepEqual(await appendLog(path, ["three"], 12), { kept: 0, full: true });
    assert.equal(await readFile(path, "utf8"), "one\ntwo\n");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
