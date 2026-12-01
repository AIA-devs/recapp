import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgentAdapter, AskOptions, AskResult } from "../agents/types.js";
import type { Beat, Point, ShowAnswer, VisualEntry } from "../presentation.js";
import type { Recap } from "../recap.js";
import { runtimeFor } from "./index.js";
import { doBeatMoves, placeFill, visuals } from "./visuals.js";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const show = (step: number, text = `Step ${step}`): Beat => ({ kind: "show", text, action: "", find: "", role: "", query: "", value: "", step });
const open: Beat = { kind: "do", text: "Open the board", action: "goto", find: "", role: "", query: "", value: "/" };
const none = { kind: "none", source: "", caption: "" } as const;

const data = {
  title: "Posting is limited",
  nodes: [
    { id: "browser", kind: "client", label: "Browser" },
    { id: "limit", kind: "function", label: "Rate limit", change: "added" },
    { id: "store", kind: "file", label: "ideas.json" },
  ],
  edges: [
    { from: "browser", to: "limit", label: "POST /api/ideas" },
    { from: "limit", to: "store", label: "save" },
  ],
};
const steps = [
  { send: [{ path: ["browser", "limit", "store"], label: "idea" }] },
  { set: { limit: { badge: "3 of 3" } }, focus: ["limit"] },
  { send: [{ path: ["browser", "limit"], label: "idea" }, { path: ["limit", "browser"], label: "429", tone: "error" }] },
];
const told = [say("Posting is now limited."), open, say("A fourth idea in a minute is refused.")];
const drawn = [say("Posting is now limited."), show(0), { ...open }, say("The first ideas go through."), show(1), show(2), say("A fourth idea in a minute is refused.")];

function point(title: string, template: string): Point {
  return { title, relatesTo: [1], beats: told.map((beat) => ({ ...beat })), visual: none, template };
}

function entry(pointNumber: number, change: Partial<VisualEntry> = {}): VisualEntry {
  return { point: pointNumber, template: "flow", data: structuredClone(data), steps: structuredClone(steps), beats: drawn.map((beat) => ({ ...beat })), ...change };
}

function recapOf(): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-30T10:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: "/tmp" },
    options: { model: "sonnet", language: null, reset: false },
    stages: ["brief", "script", "visuals", "app", "snapshots", "narration"].map((name) => ({ name, status: "pending", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: null,
    copyId: "copy",
    presentation: { points: [point("Where it stands", ""), point("The limit", "flow"), point("The store", "flow")] },
    product: null,
    snapshots: [{ id: 0, pointIndex: 1, beatIndex: 1, file: "0000.png", url: "http://localhost:4870/", status: 200, box: null, before: null }],
    failures: [{ pointIndex: 2, beatIndex: 1, message: "No such page" }],
    timeline: null,
  };
}

interface Asked {
  prompt: string;
  copyId: string | undefined;
  fork: boolean | undefined;
}

function copy(answers: (asked: Asked, count: number) => ShowAnswer | Promise<ShowAnswer>): AgentAdapter & { asked: Asked[] } {
  const asked: Asked[] = [];
  return {
    name: "fake",
    asked,
    detect: () => null,
    userRequests: async () => [],
    waitUntilIdle: async () => true,
    async ask<T>(_session: unknown, prompt: string, _schema: object, options: AskOptions = {}): Promise<AskResult<T>> {
      const one = { prompt, copyId: options.copyId, fork: options.fork };
      asked.push(one);
      const data = await answers(one, asked.length);
      return { data: data as T, copyId: options.fork ? `fork-${asked.indexOf(one) + 1}` : (options.copyId ?? "copy"), durationMs: 1 };
    },
    stream: async () => {
      throw new Error("not used");
    },
  };
}

test("each visual is drawn in a copy of its own, all at the same time, and the snapshots keep pointing at their steps", async () => {
  const recap = recapOf();
  const runtime = runtimeFor(recap, "/tmp");
  runtime.progress.showWritten();
  let release = () => {};
  const both = new Promise<void>((resolve) => (release = resolve));
  const adapter = copy(async (_asked, count) => {
    if (count === 2) release();
    await both;
    return { points: [], visuals: [entry(2), entry(3)] };
  });
  const notes: string[] = [];
  await visuals.run({ recap, adapter, runtime, note: async (text) => void notes.push(text) });

  assert.deepEqual(
    adapter.asked.map((asked) => [asked.copyId, asked.fork]),
    [
      ["copy", true],
      ["copy", true],
    ],
    "both are asked of a copy forked from the one that wrote the show",
  );
  assert.match(adapter.asked[0]?.prompt ?? "", /<point number="2"/);
  assert.doesNotMatch(adapter.asked[0]?.prompt ?? "", /<point number="3"/);
  assert.match(adapter.asked[1]?.prompt ?? "", /<point number="3"/);
  const points = recap.presentation?.points ?? [];
  assert.ok(points[1]?.scene && points[2]?.scene);
  assert.deepEqual(points[1]?.beats.map((beat) => beat.kind), ["say", "show", "do", "say", "show", "show", "say"]);
  assert.equal(recap.snapshots[0]?.beatIndex, 2, "the snapshot taken before the visual came follows its step");
  assert.equal(recap.failures[0]?.beatIndex, 2);
  assert.equal(runtime.progress.awaitsVisual(1), false);
  assert.equal(runtime.progress.awaitsVisual(2), false);
  assert.match(notes[0] ?? "", /drawing 2 visuals, each in a copy of its own/);
  assert.match(notes[notes.length - 1] ?? "", /^2 visuals drawn in \d+ s: point 2 \(flow, 3 steps\), point 3 \(flow, 3 steps\)\.$/);
});

test("a visual is repaired in the copy that drew it, while the other one is already in the show", async () => {
  const recap = recapOf();
  const runtime = runtimeFor(recap, "/tmp");
  runtime.progress.showWritten();
  let repairedAfterTheOther = false;
  const adapter = copy(async (asked) => {
    if (/<point number="2"/.test(asked.prompt)) return { points: [], visuals: [entry(2, { steps: [] })] };
    if (/<point number="3"/.test(asked.prompt)) return { points: [], visuals: [entry(3)] };
    while (runtime.progress.awaitsVisual(2)) await new Promise((resolve) => setImmediate(resolve));
    repairedAfterTheOther = runtime.progress.awaitsVisual(1);
    return { points: [], visuals: [entry(2)] };
  });
  await visuals.run({ recap, adapter, runtime, note: async () => {} });
  assert.equal(repairedAfterTheOther, true, "the third point is in the show while the second is still being repaired");
  assert.deepEqual(
    adapter.asked.filter((asked) => asked.fork).map((asked) => asked.copyId),
    ["copy", "copy"],
  );
  const drewSecond = adapter.asked.findIndex((asked) => asked.fork && /<point number="2"/.test(asked.prompt));
  assert.deepEqual(
    adapter.asked.filter((asked) => !asked.fork).map((asked) => asked.copyId),
    [`fork-${drewSecond + 1}`],
    "the repair goes on in the copy that drew the visual",
  );
  assert.ok(recap.presentation?.points[1]?.scene);
});

test("a visual that could not be drawn stops holding its point back", async () => {
  const recap = recapOf();
  const runtime = runtimeFor(recap, "/tmp");
  runtime.progress.showWritten();
  const adapter = copy(() => {
    throw new Error("the copy is gone");
  });
  const notes: string[] = [];
  await visuals.run({ recap, adapter, runtime, note: async (text) => void notes.push(text) });
  assert.equal(runtime.progress.awaitsVisual(1), false);
  assert.equal(recap.presentation?.points[1]?.scene, null);
  assert.match(notes[notes.length - 1] ?? "", /No visual could be drawn/);
});

test("browser steps are matched by their order when a visual puts its steps between the beats", () => {
  assert.deepEqual([...doBeatMoves(told, drawn)], [[1, 2]]);
  const recap = recapOf();
  const presentation = recap.presentation;
  assert.ok(presentation);
  placeFill(recap, presentation, { filled: [], dropped: [{ pointIndex: 1, template: "flow", issues: [], repairs: 2 }], asks: 3, error: null, figureRequests: [] });
  assert.equal(recap.snapshots[0]?.beatIndex, 1, "a point that keeps its beats keeps its snapshots where they were");
});
