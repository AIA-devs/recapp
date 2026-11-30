import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Recap, StageState, StageStatus } from "./recap.js";
import { markInterrupted, RecapStore } from "./store.js";

function stage(name: string, status: StageStatus, error: string | null = null): StageState {
  return { name, status, note: null, error, startedAt: null, finishedAt: null };
}

function recapWith(stages: StageState[]): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-27T22:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: "/tmp" },
    options: { model: null, language: null, reset: false },
    stages,
    requests: [],
    brief: null,
    copyId: null,
    presentation: null,
    product: null,
    snapshots: [],
    failures: [],
    timeline: null,
  };
}

test("a restart fails the step that was running and leaves the ones after it waiting", () => {
  const recap = recapWith([stage("brief", "done"), stage("script", "running"), stage("app", "pending")]);
  assert.equal(markInterrupted(recap), true);
  assert.deepEqual(
    recap.stages.map((entry) => [entry.status, entry.error]),
    [
      ["done", null],
      ["failed", "RECAPP was restarted before this step finished"],
      ["pending", null],
    ],
  );
});

test("a restart between steps fails the next step", () => {
  const recap = recapWith([stage("brief", "done"), stage("script", "pending")]);
  assert.equal(markInterrupted(recap), true);
  assert.equal(recap.stages[1]?.status, "failed");
});

test("a recap that already failed keeps the steps that never ran as they were", () => {
  const recap = recapWith([stage("brief", "done"), stage("app", "failed", "did not start"), stage("snapshots", "pending")]);
  assert.equal(markInterrupted(recap), false);
  assert.deepEqual(
    recap.stages.map((entry) => [entry.status, entry.error]),
    [
      ["done", null],
      ["failed", "did not start"],
      ["pending", null],
    ],
  );
});

test("a step still running after an optional one failed is failed too", () => {
  const recap = recapWith([stage("brief", "failed", "optional step broke"), stage("script", "running"), stage("app", "pending")]);
  assert.equal(markInterrupted(recap), true);
  assert.deepEqual(
    recap.stages.map((entry) => entry.status),
    ["failed", "failed", "pending"],
  );
});

test("a finished recap is left alone", () => {
  const recap = recapWith([stage("brief", "done"), stage("script", "done")]);
  assert.equal(markInterrupted(recap), false);
});

test("saves of one recap that overlap all land and leave one whole file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "recapp-store-"));
  try {
    const store = new RecapStore(dir);
    const recap = recapWith([stage("narration", "running")]);
    const saves: Promise<void>[] = [];
    for (let index = 1; index <= 20; index++) {
      const state = recap.stages[0];
      if (state) state.note = `Spoken ${index} of 20`;
      saves.push(store.save(recap));
    }
    await Promise.all(saves);
    const saved = JSON.parse(await readFile(join(dir, recap.id, "recap.json"), "utf8")) as Recap;
    assert.match(saved.stages[0]?.note ?? "", /^Spoken \d+ of 20$/);
    assert.deepEqual(await readdir(join(dir, recap.id)), ["recap.json"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a restart while only the first part of a show was ready leaves no half of a show behind", () => {
  const recap = recapWith([stage("brief", "done"), stage("script", "done"), stage("visuals", "running"), stage("snapshots", "running")]);
  recap.timeline = { duration: 9000, viewport: { width: 1280, height: 800 }, segments: [], points: [{ start: 0, end: 4000 }, { start: 4000, end: 9000 }], prepared: 4000 };
  assert.equal(markInterrupted(recap), true);
  assert.equal(recap.timeline, null);
  assert.deepEqual(
    recap.stages.map((entry) => entry.status),
    ["done", "done", "failed", "failed"],
  );

  const whole = recapWith([stage("brief", "done"), stage("narration", "running")]);
  whole.timeline = { duration: 9000, viewport: { width: 1280, height: 800 }, segments: [], points: [{ start: 0, end: 9000 }] };
  markInterrupted(whole);
  assert.ok(whole.timeline, "a show that was whole stays");
});
