import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { recordFileName, type Model, type ModelAnswer, type ModelRequest } from "../src/model/types.js";
import { loadRubric } from "../src/rubric.js";
import type { OutlineVisual, WorkContext } from "../src/types.js";
import { writeJson } from "../src/util.js";

export async function tempDir(prefix = "visuals-gen-"): Promise<string> {
  return mkdtemp(join(tmpdir(), prefix));
}

export async function record(dir: string, key: string, data: unknown): Promise<void> {
  await writeJson(join(dir, recordFileName(key)), { key, answer: { data, durationMs: 0 } });
}

export class ScriptedModel implements Model {
  readonly name = "scripted";
  readonly requests: ModelRequest[] = [];
  private readonly answers: Map<string, unknown>;

  constructor(answers: Record<string, unknown>) {
    this.answers = new Map(Object.entries(answers));
  }

  async ask(request: ModelRequest): Promise<ModelAnswer> {
    this.requests.push(request);
    if (!this.answers.has(request.key)) throw new Error(`no scripted answer for ${request.key}`);
    return { data: this.answers.get(request.key), durationMs: 1 };
  }

  keys(): string[] {
    return this.requests.map((request) => request.key);
  }
}

export class SpyModel implements Model {
  readonly name: string;
  readonly keys: string[] = [];
  readonly prompts = new Map<string, string>();
  private readonly inner: Model;

  constructor(inner: Model) {
    this.inner = inner;
    this.name = inner.name;
  }

  async ask(request: ModelRequest): Promise<ModelAnswer> {
    this.keys.push(request.key);
    this.prompts.set(request.key, request.prompt);
    return this.inner.ask(request);
  }
}

export const OUTLINE_VISUAL: OutlineVisual = {
  id: "main",
  template: "flow",
  title: "How the API reads orders",
  question: "How does the API read an order now?",
  purpose: "Shows the API reading from the database.",
  mustShow: ["the API queries the database"],
  objects: ["Orders API: src/api.ts", "Postgres"],
  beats: ["The API asks the database", "The database answers"],
};

export const OBJECTS = {
  title: "How the API reads orders",
  summary: "The API reads an order from Postgres.",
  nodes: [
    { id: "api", kind: "service", label: "Orders API", ref: [{ file: "src/api.ts", line: 2, symbol: "readOrder" }], change: "changed" },
    { id: "db", kind: "database", label: "Postgres" },
  ],
  edges: [{ from: "api", to: "db", label: "SELECT" }],
};

export const STEPS = {
  steps: [
    { say: "The API reads orders from Postgres." },
    { say: "It asks the database for the order.", send: [{ path: ["api", "db"], label: "query" }], focus: ["api", "db"] },
    { say: "The database answers.", send: [{ path: ["db", "api"], label: "row", tone: "response" }] },
    { say: "The order goes back to the caller.", pulse: ["api"] },
  ],
};

export const CHECK_PASS = { verdicts: [{ point: "T1", verdict: "pass", reason: "Both objects exist." }], fixes: [] };

export const MODEL_POINTS = (await loadRubric()).filter((point) => point.judgedBy.includes("model")).map((point) => point.id);

export function checkWith(fails: Record<string, string> = {}): { verdicts: { point: string; verdict: string; reason: string }[]; fixes: string[] } {
  return { verdicts: MODEL_POINTS.map((point) => (fails[point] ? { point, verdict: "fail", reason: fails[point] as string } : { point, verdict: "pass", reason: "Holds." })), fixes: [] };
}

export const CHECK_FULL = checkWith();

export async function sampleRepo(): Promise<string> {
  const root = await tempDir("visuals-gen-repo-");
  await mkdir(join(root, "src"), { recursive: true });
  await writeFile(join(root, "src", "api.ts"), "import { db } from './db';\nexport async function readOrder(id: string) {\n  return db.query('select * from orders where id = $1', [id]);\n}\n");
  return root;
}

export function sampleContext(root: string): WorkContext {
  return {
    asked: "Make the API read orders.",
    done: "The API now reads orders from Postgres.",
    repo: { root, url: "https://example.com/repo", base: "aaa", head: "bbb" },
    files: [{ path: "src/api.ts", status: "modified", additions: 3, deletions: 1 }],
    diff: "--- a/src/api.ts\n+++ b/src/api.ts\n",
  };
}

export async function fullAnswers(dir: string, extra: Record<string, unknown> = {}): Promise<void> {
  const answers: Record<string, unknown> = {
    outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
    "objects/main": OBJECTS,
    "steps/main": STEPS,
    "check/main": CHECK_FULL,
    ...extra,
  };
  for (const [key, data] of Object.entries(answers)) await record(dir, key, data);
}
