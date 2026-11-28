import assert from "node:assert/strict";
import { test } from "node:test";
import { overallStatus } from "./daemon.js";
import type { Recap, StageStatus } from "./recap.js";

function recapWith(statuses: StageStatus[]): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-27T22:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: "/tmp" },
    options: { model: null, language: null },
    stages: statuses.map((status, index) => ({ name: `stage${index}`, status, note: null, error: null, startedAt: null, finishedAt: null })),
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

test("a recap is preparing while its pipeline runs, even after an optional stage failed", () => {
  assert.equal(overallStatus(recapWith(["done", "failed", "running"]), true), "preparing");
  assert.equal(overallStatus(recapWith(["done", "failed", "pending"]), true), "preparing");
  assert.equal(overallStatus(recapWith(["done", "done", "done"]), true), "preparing");
});

test("once the pipeline is over a recap is failed or ready", () => {
  assert.equal(overallStatus(recapWith(["done", "failed", "done"]), false), "failed");
  assert.equal(overallStatus(recapWith(["done", "failed", "pending"]), false), "failed");
  assert.equal(overallStatus(recapWith(["done", "done", "done"]), false), "ready");
  assert.equal(overallStatus(recapWith(["pending", "pending"]), false), "preparing");
});
