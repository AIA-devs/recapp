import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { claudeCode, configDirOf } from "./claude-code.js";
import { namedSession } from "./index.js";
import type { SessionRef } from "./types.js";

const SESSION = "135354c6-cd9b-4a76-836d-224b6c27c2a3";
const roots: string[] = [];
let serverConfig = "";
let threadConfig = "";
let project = "";

async function scratch(prefix: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), prefix));
  roots.push(root);
  return root;
}

before(async () => {
  serverConfig = await scratch("recapp-server-config-");
  threadConfig = await scratch("recapp-thread-config-");
  project = await scratch("recapp-project-");
  const dir = join(threadConfig, "projects", "-home-someone-project");
  await mkdir(dir, { recursive: true });
  const entries = [
    { type: "user", message: { role: "user", content: "Recap merge request 53" }, timestamp: "2026-12-01T00:00:00Z" },
    { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "ok" }], stop_reason: "end_turn" } },
  ];
  await writeFile(join(dir, `${SESSION}.jsonl`), entries.map((entry) => JSON.stringify(entry)).join("\n") + "\n");
  process.env.CLAUDE_CONFIG_DIR = serverConfig;
});

after(async () => {
  delete process.env.CLAUDE_CONFIG_DIR;
  delete process.env.RECAPP_CLAUDE_BIN;
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

const thread = (): SessionRef => ({ agent: "claude-code", sessionId: SESSION, cwd: project, configDir: threadConfig });

async function fakeClaude(): Promise<string> {
  const root = await scratch("recapp-fake-claude-");
  const bin = join(root, "claude");
  const seen = join(root, "seen.jsonl");
  await writeFile(
    bin,
    `#!${process.execPath}
const { appendFileSync } = require("node:fs");
let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  appendFileSync(${JSON.stringify(seen)}, JSON.stringify({ args: process.argv.slice(2), configDir: process.env.CLAUDE_CONFIG_DIR ?? null }) + "\\n");
  const stream = process.argv.includes("stream-json");
  const result = stream ? { type: "result", is_error: false, result: "done", session_id: "copy-1" } : { type: "result", is_error: false, session_id: "copy-1", structured_output: { answer: { ok: true } } };
  process.stdout.write(JSON.stringify(result) + "\\n");
});
`,
  );
  await chmod(bin, 0o755);
  process.env.RECAPP_CLAUDE_BIN = bin;
  return seen;
}

async function configDirsSeen(seen: string): Promise<(string | null)[]> {
  return (await readFile(seen, "utf8"))
    .trim()
    .split("\n")
    .map((line) => (JSON.parse(line) as { configDir: string | null }).configDir);
}

test("reads a thread from the config directory its agent runs with, not the one the server was started with", async () => {
  const requests = await claudeCode.userRequests(thread());
  assert.deepEqual(
    requests.map((request) => request.text),
    ["Recap merge request 53"],
  );
  assert.equal(await claudeCode.waitUntilIdle(thread(), 5000), true);
  const { configDir: _configDir, ...withoutDir } = thread();
  await assert.rejects(claudeCode.userRequests(withoutDir), new RegExp(`not found under ${serverConfig}/projects`), "a session without its own directory falls back to the server's");
});

test("runs Claude Code with the thread's config directory, so it can resume that thread", async () => {
  const seen = await fakeClaude();
  await claudeCode.ask(thread(), "Recap it.", { type: "object" });
  await claudeCode.stream(thread(), "Answer.", { copyId: "copy-1", onText: () => {} });
  const { configDir: _configDir, ...withoutDir } = thread();
  await claudeCode.ask(withoutDir, "Recap it.", { type: "object" });
  assert.deepEqual(await configDirsSeen(seen), [threadConfig, threadConfig, serverConfig]);
});

test("a step's own environment still wins over the thread's config directory", async () => {
  const seen = await fakeClaude();
  await claudeCode.stream(thread(), "Answer.", { copyId: "copy-1", env: { CLAUDE_CONFIG_DIR: "/elsewhere" }, onText: () => {} });
  assert.deepEqual(await configDirsSeen(seen), ["/elsewhere"]);
});

test("detects the config directory of the thread it is run from", () => {
  const env = { CLAUDE_CODE_SESSION_ID: SESSION, CLAUDE_CONFIG_DIR: threadConfig };
  assert.equal(claudeCode.detect(env, project)?.configDir, threadConfig);
  assert.equal(claudeCode.detect({ CLAUDE_CODE_SESSION_ID: SESSION }, project)?.configDir, undefined);
  assert.equal(configDirOf({ CLAUDE_CONFIG_DIR: "relative/dir" }), undefined, "a relative directory is not sent to the server");
  assert.equal(configDirOf({ CLAUDE_CONFIG_DIR: "" }), undefined);
});

test("a thread named with --session keeps the config directory of the shell it is started from", () => {
  assert.equal(namedSession(SESSION, undefined, null, project, { CLAUDE_CONFIG_DIR: threadConfig }).configDir, threadConfig);
  const detected: SessionRef = { agent: "claude-code", sessionId: "other", cwd: project, configDir: "/detected", agentBin: "/bin/claude" };
  assert.deepEqual(namedSession(SESSION, undefined, detected, project, { CLAUDE_CONFIG_DIR: threadConfig }), {
    agent: "claude-code",
    sessionId: SESSION,
    cwd: project,
    agentBin: "/bin/claude",
    configDir: "/detected",
  });
  assert.equal(namedSession(SESSION, undefined, null, project, {}).configDir, undefined);
  assert.equal(namedSession(SESSION, "other-agent", null, project, { CLAUDE_CONFIG_DIR: threadConfig }).configDir, undefined);
});
