import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { AgentAdapter } from "../agents/types.js";
import type { Beat, ShowAnswer } from "../presentation.js";
import type { Recap } from "../recap.js";
import { runtimeFor, stages, type Runtime, type StageContext } from "../pipeline/index.js";
import { script } from "../pipeline/script.js";
import { visuals } from "../pipeline/visuals.js";
import { readIndex } from "./figure-index.js";
import { saveFigureRequests } from "./store.js";
import { rawRequest, validRequest } from "./testing.js";

const roots: string[] = [];

after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function temporary(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "recapp-figure-stages-"));
  roots.push(root);
  return root;
}

async function inFolder<T>(dir: string, run: () => Promise<T>): Promise<T> {
  const before = process.env.RECAPP_FIGURE_REQUESTS_DIR;
  process.env.RECAPP_FIGURE_REQUESTS_DIR = dir;
  try {
    return await run();
  } finally {
    if (before === undefined) delete process.env.RECAPP_FIGURE_REQUESTS_DIR;
    else process.env.RECAPP_FIGURE_REQUESTS_DIR = before;
  }
}

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const show = (step: number): Beat => ({ kind: "show", text: `Step ${step}`, action: "", find: "", role: "", query: "", value: "", step });
const none = { kind: "none", source: "", caption: "" } as const;
const data = {
  title: "Posting is limited",
  nodes: [
    { id: "browser", kind: "client", label: "Browser" },
    { id: "limit", kind: "function", label: "Rate limit" },
  ],
  edges: [{ from: "browser", to: "limit", label: "POST /api/ideas" }],
};
const steps = [{ send: [{ path: ["browser", "limit"], label: "idea" }] }, { focus: ["limit"] }];

function showAnswer(template: string, figureRequests?: unknown[]): ShowAnswer {
  return { points: [{ title: "Limit", relatesTo: [1], beats: [say("Posting is limited.")], visual: none, template }], visuals: [], ...(figureRequests ? { figureRequests } : {}) };
}

function visualAnswer(figureRequests?: unknown[]): ShowAnswer {
  return { points: [], visuals: [{ point: 1, template: "flow", data, steps, beats: [say("Posting is limited."), show(0), show(1)] }], ...(figureRequests ? { figureRequests } : {}) };
}

function recapOf(): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-30T04:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: tmpdir() },
    options: { model: null, language: null, reset: false },
    stages: stages.map((stage) => ({ name: stage.name, status: "pending", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: null,
    copyId: "copy-1",
    presentation: null,
    product: null,
    snapshots: [],
    failures: [],
    timeline: null,
  } as Recap;
}

function copy(answer: ShowAnswer, prompts: string[]): AgentAdapter {
  return {
    name: "fake",
    detect: () => null,
    userRequests: async () => [],
    waitUntilIdle: async () => true,
    ask: async (_session: unknown, prompt: string) => {
      prompts.push(prompt);
      return { data: answer, copyId: "copy-1", durationMs: 3000 };
    },
    stream: async () => {
      throw new Error("not used");
    },
  } as unknown as AgentAdapter;
}

function contextOf(recap: Recap, adapter: AgentAdapter, runtime: Runtime, notes: string[]): StageContext {
  return {
    recap,
    adapter,
    runtime,
    note: async (text) => {
      notes.push(text);
    },
  };
}

test("the show call lists the figures already asked for and keeps its requests, in its note and on disk", async () => {
  const dir = await temporary();
  await saveFigureRequests(dir, [validRequest(rawRequest("graph-walk", { summary: "A graph walked step by step." }), "aaaa1111")], "2026-11-29");
  const recap = recapOf();
  const prompts: string[] = [];
  const notes: string[] = [];
  const answer = showAnswer("", [rawRequest("range"), rawRequest("graph-walk", { fallbackUsed: "flow" }), { slug: "bad" }]);
  await inFolder(dir, () => script.run(contextOf(recap, copy(answer, prompts), runtimeFor(recap, dir), notes)));
  assert.equal(recap.presentation?.points.length, 1);
  assert.match(prompts[0] ?? "", /\n\nFigures already requested:\n- graph-walk: A graph walked step by step\.$/);
  assert.match(notes.at(-1) ?? "", /^1 points, 1 beats, written in 3 s, 2 figure requests \(range, graph-walk\); figure request "bad" was dropped: "name" is missing$/);
  const index = await readIndex(dir);
  assert.deepEqual(index["graph-walk"]?.recaps, ["aaaa1111", "0123abcd"]);
  assert.deepEqual([index["graph-walk"]?.count, index.range?.count], [2, 1]);
  assert.equal(JSON.parse(await readFile(join(dir, "range.json"), "utf8")).example.recap, "0123abcd");
});

test("a show with no request keeps its note as it was, and writes nothing", async () => {
  const dir = join(await temporary(), "figure-requests");
  const notes: string[] = [];
  const recap = recapOf();
  await inFolder(dir, () => script.run(contextOf(recap, copy(showAnswer(""), []), runtimeFor(recap, dir), notes)));
  assert.equal(notes.at(-1), "1 points, 1 beats, written in 3 s");
  assert.deepEqual(await readdir(join(dir, "..")), []);
});

test("a folder that cannot be written does not stop the show or the visuals, and the notes say so", async () => {
  const root = await temporary();
  await writeFile(join(root, "file"), "not a folder");
  const dir = join(root, "file", "figure-requests");
  const recap = recapOf();
  const runtime = runtimeFor(recap, root);
  const notes: string[] = [];
  await inFolder(dir, async () => {
    await script.run(contextOf(recap, copy(showAnswer("flow", [rawRequest("range")]), []), runtime, notes));
    assert.equal(recap.presentation?.points[0]?.template, "flow");
    assert.match(notes.at(-1) ?? "", /, figure requests were not saved: .+/);
    await visuals.run(contextOf(recap, copy(visualAnswer([rawRequest("other")]), []), runtime, notes));
  });
  assert.equal(recap.presentation?.points[0]?.scene?.visual.template, "flow");
  assert.match(notes.at(-1) ?? "", /^1 visual drawn in \d+ s: point 1 \(flow, 2 steps\)\. Figure requests were not saved: .+\.$/);
});

test("the show and the visuals share the five requests a recap may keep", async () => {
  const dir = await temporary();
  const recap = recapOf();
  const runtime = runtimeFor(recap, dir);
  const notes: string[] = [];
  const names = (slugs: string[]) => slugs.map((slug) => rawRequest(slug));
  await inFolder(dir, async () => {
    await script.run(contextOf(recap, copy(showAnswer("flow", names(["a", "b", "c"])), []), runtime, notes));
    assert.match(notes.at(-1) ?? "", /3 figure requests \(a, b, c\)$/);
    const prompts: string[] = [];
    await visuals.run(contextOf(recap, copy(visualAnswer(names(["d", "e", "f"])), prompts), runtime, notes));
    assert.match(prompts[0] ?? "", /Figure requests, optional/);
    assert.match(prompts[0] ?? "", /Figures already requested:\n- a: Bars of a quantity over a range with a cursor\.\n- b: /);
  });
  assert.match(notes.at(-1) ?? "", /1 visual drawn in \d+ s: point 1 \(flow, 2 steps\)\. 2 figure requests \(d, e\); figure request "f" was dropped: a recap keeps at most 5\.$/);
  assert.deepEqual(Object.keys(await readIndex(dir)).sort(), ["a", "b", "c", "d", "e"]);
  assert.equal(recap.presentation?.points[0]?.scene?.stepMs.length, 2);
});
