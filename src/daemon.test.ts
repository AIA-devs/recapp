import assert from "node:assert/strict";
import { test } from "node:test";
import { optionalFlag, optionsFrom, overallStatus } from "./daemon.js";
import type { Recap, StageStatus } from "./recap.js";

function recapWith(statuses: StageStatus[]): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-27T22:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: "/tmp" },
    options: { model: null, language: null, reset: false },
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

test("the reset permission in a request is true, false or left out", () => {
  assert.equal(optionalFlag(true, "reset"), true);
  assert.equal(optionalFlag(false, "reset"), false);
  assert.equal(optionalFlag(undefined, "reset"), false);
  assert.equal(optionalFlag(null, "reset"), false);
  for (const value of ["true", 1, "", {}]) assert.throws(() => optionalFlag(value, "reset"), /"reset" must be true or false/);
});

test("the reset permission comes from the request alone, whatever the local process has in its own environment", () => {
  const before = process.env.RECAPP_ALLOW_RESET;
  process.env.RECAPP_ALLOW_RESET = "1";
  try {
    assert.deepEqual(optionsFrom({ model: "sonnet" }), { model: "sonnet", language: null, reset: false });
    assert.deepEqual(optionsFrom({ reset: false }), { model: null, language: null, reset: false });
    assert.deepEqual(optionsFrom({ reset: true, language: "English" }), { model: null, language: "English", reset: true });
    assert.deepEqual(optionsFrom(null), { model: null, language: null, reset: false });
  } finally {
    if (before === undefined) delete process.env.RECAPP_ALLOW_RESET;
    else process.env.RECAPP_ALLOW_RESET = before;
  }
});
