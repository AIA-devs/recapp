import assert from "node:assert/strict";
import { test } from "node:test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { optionalFlag, optionalLength, optionsFrom, overallStatus, sessionFrom } from "./daemon.js";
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

test("the length of a recap is short, full or left out", () => {
  assert.equal(optionalLength("short"), "short");
  assert.equal(optionalLength("full"), "full");
  assert.equal(optionalLength(undefined), null);
  assert.equal(optionalLength(null), null);
  assert.equal(optionalLength(""), null);
  for (const value of ["long", "Short", 1, true, {}]) assert.throws(() => optionalLength(value), /"length" must be short or full/);
  assert.throws(() => optionsFrom({ length: "medium" }), /"length" must be short or full/);
});

test("the reset permission comes from the request alone, whatever the local process has in its own environment", () => {
  const before = process.env.RECAPP_ALLOW_RESET;
  process.env.RECAPP_ALLOW_RESET = "1";
  try {
    assert.deepEqual(optionsFrom({ model: "sonnet" }), { model: "sonnet", language: null, reset: false });
    assert.deepEqual(optionsFrom({ reset: false }), { model: null, language: null, reset: false });
    assert.deepEqual(optionsFrom({ reset: true, language: "English" }), { model: null, language: "English", reset: true });
    assert.deepEqual(optionsFrom(null), { model: null, language: null, reset: false });
    assert.deepEqual(optionsFrom({ length: "short" }), { model: null, language: null, reset: false, length: "short" });
    assert.deepEqual(optionsFrom({ length: "full", model: "sonnet" }), { model: "sonnet", language: null, reset: false, length: "full" });
    assert.deepEqual(optionsFrom({ length: null }), { model: null, language: null, reset: false });
  } finally {
    if (before === undefined) delete process.env.RECAPP_ALLOW_RESET;
    else process.env.RECAPP_ALLOW_RESET = before;
  }
});

test("a recap request keeps the agent's config directory and refuses one that is not an absolute, existing directory", async () => {
  const cwd = tmpdir();
  const body = (configDir?: unknown) => ({ session: { agent: "claude-code", sessionId: "11111111-2222-3333-4444-555555555555", cwd, configDir } });
  assert.equal((await sessionFrom(body(cwd))).configDir, cwd);
  assert.equal((await sessionFrom(body())).configDir, undefined);
  await assert.rejects(sessionFrom(body("relative/dir")), /must be an absolute path/);
  await assert.rejects(sessionFrom(body(42)), /must be an absolute path/);
  await assert.rejects(sessionFrom(body(join(cwd, "recapp-no-such-config-dir"))), /does not exist/);
});
