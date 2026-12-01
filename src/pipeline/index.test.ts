import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { test } from "node:test";
import type { AgentAdapter, AskOptions } from "../agents/types.js";
import type { Recap } from "../recap.js";
import { runPipeline, stages, stoppedBy, type Stage } from "./index.js";

/** A recap as the RECAPP process makes it without links: it has no links step. */
function recap(names: string[] = stages.map((stage) => stage.name).filter((name) => name !== "links")): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-28T04:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: tmpdir() },
    options: { model: null, language: null, reset: false },
    stages: names.map((name) => ({ name, status: "pending", note: null, error: null, startedAt: null, finishedAt: null })),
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

interface Gate {
  open(): void;
  fail(error: Error): void;
  wait: Promise<void>;
}

function gate(): Gate {
  let open = () => {};
  let fail = (_error: Error) => {};
  const wait = new Promise<void>((resolve, reject) => {
    open = resolve;
    fail = reject;
  });
  return { open, fail, wait };
}

function turns(times = 5): Promise<void> {
  return new Promise((resolve) => {
    let left = times;
    const next = () => (--left <= 0 ? resolve() : setImmediate(next));
    setImmediate(next);
  });
}

function staged(log: string[], gates: Record<string, Gate>, name: string, more: Partial<Stage> = {}): Stage {
  return {
    name,
    ...more,
    async run(context) {
      log.push(`start ${name}`);
      const stop = new Promise<never>((_resolve, reject) => context.signal?.addEventListener("abort", () => reject(new Error(`${name} was stopped`)), { once: true }));
      await Promise.race([gates[name]?.wait, stop]);
      log.push(`end ${name}`);
    },
  };
}

test("the stages pass the recap's signal to the copy", async () => {
  const seen: (AbortSignal | undefined)[] = [];
  const controller = new AbortController();
  const state = recap();
  await runPipeline(state, adapter(seen), tmpdir(), async () => {}, controller.signal);
  assert.equal(seen.length, 1);
  assert.equal(state.stages[0]?.status, "failed");
  const [passed] = seen;
  assert.ok(passed);
  assert.equal(passed.aborted, true, "the step that failed stopped the ones beside it");
});

test("stopping the recap stops the step that is running", async () => {
  const controller = new AbortController();
  const gates = { one: gate() };
  const log: string[] = [];
  const state = recap(["one", "two"]);
  const done = runPipeline(state, adapter([]), tmpdir(), async () => {}, controller.signal, null, [staged(log, gates, "one"), staged(log, gates, "two", { after: ["one"] })]);
  await turns();
  controller.abort();
  await done;
  assert.deepEqual(log, ["start one"]);
  assert.equal(state.stages[0]?.error, "one was stopped");
  assert.equal(state.stages[1]?.status, "pending");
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

test("steps that do not need each other run at the same time, and a step waits only for the ones it needs", async () => {
  const gates = { brief: gate(), script: gate(), app: gate(), visuals: gate(), snapshots: gate() };
  const log: string[] = [];
  const state = recap(["brief", "script", "visuals", "app", "snapshots"]);
  const list = [
    staged(log, gates, "brief"),
    staged(log, gates, "script", { after: ["brief"] }),
    staged(log, gates, "visuals", { after: ["script"], optional: true }),
    staged(log, gates, "app", { after: ["brief"], optional: true }),
    staged(log, gates, "snapshots", { after: ["script", "app"] }),
  ];
  const saved: string[][] = [];
  const done = runPipeline(state, adapter([]), tmpdir(), async (now) => void saved.push(now.stages.filter((stage) => stage.status === "running").map((stage) => stage.name)), undefined, null, list);
  await turns();
  assert.deepEqual(log, ["start brief"]);
  gates.brief.open();
  await turns();
  assert.deepEqual(log.slice(2), ["start script", "start app"], "the product starts while the show is written");
  gates.script.open();
  await turns();
  assert.deepEqual(log.slice(4), ["end script", "start visuals"], "the snapshots still wait for the product");
  gates.app.open();
  await turns();
  assert.deepEqual(log.slice(6), ["end app", "start snapshots"], "the snapshots do not wait for the visuals");
  gates.snapshots.open();
  gates.visuals.open();
  await done;
  assert.ok(state.stages.every((stage) => stage.status === "done"));
  assert.ok(
    saved.some((names) => names.includes("visuals") && names.includes("snapshots")),
    "the page is told about both running steps",
  );
});

test("a step that must not fail stops the steps running beside it and starts nothing more", async () => {
  const gates = { one: gate(), beside: gate(), needed: gate() };
  const log: string[] = [];
  const state = recap(["one", "beside", "needed", "last"]);
  const list = [staged(log, gates, "one"), staged(log, gates, "beside", { after: ["one"], optional: true }), staged(log, gates, "needed", { after: ["one"] }), staged(log, gates, "last", { after: ["needed", "beside"] })];
  const done = runPipeline(state, adapter([]), tmpdir(), async () => {}, undefined, null, list);
  gates.one.open();
  await turns();
  gates.needed.fail(new Error("the browser did not start"));
  await done;
  assert.deepEqual(
    state.stages.map((stage) => [stage.name, stage.status, stage.error]),
    [
      ["one", "done", null],
      ["beside", "failed", stoppedBy("needed")],
      ["needed", "failed", "the browser did not start"],
      ["last", "pending", null],
    ],
  );
});

test("a step that may fail lets the steps after it run", async () => {
  const gates = { one: gate(), two: gate() };
  const log: string[] = [];
  const state = recap(["one", "two"]);
  const done = runPipeline(state, adapter([]), tmpdir(), async () => {}, undefined, null, [staged(log, gates, "one", { optional: true }), staged(log, gates, "two", { after: ["one"] })]);
  gates.one.fail(new Error("no voice"));
  gates.two.open();
  await done;
  assert.deepEqual(
    state.stages.map((stage) => stage.status),
    ["failed", "done"],
  );
});

test("a step the recap does not have is passed over, and the steps after it run", async () => {
  const gates = { two: gate() };
  const log: string[] = [];
  const state = recap(["two"]);
  gates.two.open();
  await runPipeline(state, adapter([]), tmpdir(), async () => {}, undefined, null, [staged(log, gates, "one"), staged(log, gates, "two", { after: ["one"] })]);
  assert.deepEqual(log, ["start two", "end two"]);
});

test("the links come first, after the brief the product starts beside the choice and the show, and visuals, snapshots and narration do not wait for each other", () => {
  const needs = Object.fromEntries(stages.map((stage) => [stage.name, stage.after ?? []]));
  assert.deepEqual(needs, { links: [], brief: ["links"], choice: ["brief"], script: ["brief", "choice"], visuals: ["script"], app: ["brief"], snapshots: ["script", "app"], narration: ["script"] });
});

test("recording a show again runs only the steps asked for, and they do not wait for the ones left as they were", async () => {
  const gates = { app: gate(), snapshots: gate() };
  const log: string[] = [];
  const state = recap(["brief", "script", "app", "snapshots"]);
  for (const stage of state.stages) stage.status = "done";
  const list = [staged(log, gates, "brief"), staged(log, gates, "script", { after: ["brief"] }), staged(log, gates, "app", { after: ["brief"] }), staged(log, gates, "snapshots", { after: ["script", "app"] })];
  gates.app.open();
  gates.snapshots.open();
  await runPipeline(state, adapter([]), tmpdir(), async () => {}, undefined, ["app", "snapshots"], list);
  assert.deepEqual(log, ["start app", "end app", "start snapshots", "end snapshots"]);
});
