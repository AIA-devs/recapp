import assert from "node:assert/strict";
import { test } from "node:test";
import type { Recap, StageState, StageStatus } from "./recap.js";
import { markInterrupted } from "./store.js";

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
