import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { test } from "node:test";
import type { AgentAdapter, AskOptions } from "../agents/types.js";
import type { Recap } from "../recap.js";
import { runPipeline, stages } from "./index.js";

function recap(): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-28T04:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: tmpdir() },
    options: { model: null, language: null, reset: false },
    stages: stages.map((stage) => ({ name: stage.name, status: "pending", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: null,
    copyId: null,
    presentation: null,
    product: null,
    snapshots: [],
    failures: [],
    timeline: null,
  } as Recap;
}

function adapter(seen: (AbortSignal | undefined)[]): AgentAdapter {
  return {
    name: "fake",
    detect: () => null,
    userRequests: async () => [{ index: 1, text: "Build it", timestamp: null }],
    waitUntilIdle: async () => true,
    ask: async (_session: unknown, _prompt: string, _schema: object, options: AskOptions = {}) => {
      seen.push(options.signal);
      throw new Error("stopped by the test");
    },
    stream: async () => {
      throw new Error("not used");
    },
  } as unknown as AgentAdapter;
}

test("the stages pass the recap's signal to the copy", async () => {
  const seen: (AbortSignal | undefined)[] = [];
  const controller = new AbortController();
  const state = recap();
  await runPipeline(state, adapter(seen), tmpdir(), async () => {}, controller.signal);
  assert.equal(seen.length, 1);
  assert.equal(seen[0], controller.signal);
  assert.equal(state.stages[0]?.status, "failed");
});

test("an aborted recap starts no further stage", async () => {
  const seen: (AbortSignal | undefined)[] = [];
  const controller = new AbortController();
  controller.abort();
  const state = recap();
  await runPipeline(state, adapter(seen), tmpdir(), async () => {}, controller.signal);
  assert.equal(seen.length, 0);
  assert.ok(state.stages.every((stage) => stage.status === "pending"));
});
