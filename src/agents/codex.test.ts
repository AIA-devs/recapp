import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { codex } from "./codex.js";
import { adapterFor, detectSession, namedSession } from "./index.js";
import { PROMPT_MARK } from "./mark.js";

const ORIGIN = "01999f24-8c30-7123-8422-44d6816bfa12";
const COPY = "01999f24-8c30-7123-8422-44d6816bfa13";
const TIME = "2026-10-19T13:29:00.000Z";
const event = (type: string, extra: object = {}) => ({ type: "event_msg", timestamp: TIME, payload: { type, ...extra } });
const userItem = (text: string) => event("item_completed", { item: { type: "UserMessage", content: [{ type: "text", text }] } });

async function temporary(t: TestContext): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-codex-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test("selects Codex by thread id, with support for the older session variable and an explicit agent", () => {
  const env = { CODEX_THREAD_ID: ORIGIN, CODEX_SESSION_ID: COPY, CODEX_HOME: "/tmp/custom-codex" };
  assert.equal(adapterFor("codex"), codex);
  assert.deepEqual(detectSession(env, "/tmp/project"), { agent: "codex", sessionId: ORIGIN, cwd: "/tmp/project", configDir: env.CODEX_HOME });
  assert.equal(detectSession({ ...env, CODEX_THREAD_ID: "not-an-id" }, "/tmp/project")?.sessionId, COPY);
  assert.equal(detectSession({ ...env, CLAUDE_CODE_SESSION_ID: "claude-thread" }, "/tmp/project", "codex")?.sessionId, ORIGIN);
  assert.equal(namedSession(ORIGIN, "codex", null, "/tmp/project", env).configDir, env.CODEX_HOME);
});

test("reads Codex requests from both rollout formats and waits for the current turn", async (t) => {
  const home = await temporary(t);
  const path = join(home, "sessions", "2026", "10", "19", `rollout-2026-10-19T13-29-00-${ORIGIN}.jsonl`);
  await mkdir(dirname(path), { recursive: true });
  const records = [
    event("task_started", { turn_id: "one" }),
    event("user_message", { message: "Add an export button" }),
    userItem("Add an export button"),
    { type: "response_item", payload: { role: "user", type: "message", content: [{ type: "input_text", text: "Injected context" }] } },
    event("task_complete", { turn_id: "one" }),
    { type: "compacted", payload: {} },
    event("task_started", { turn_id: "two" }),
    userItem("Only export visible rows"),
    userItem(`${PROMPT_MARK}\nInternal question`),
    event("user_message", { message: "$recapp short" }),
    event("task_complete", { turn_id: "one" }),
  ];
  await writeFile(path, records.map((record) => JSON.stringify(record)).join("\n") + "\n{bad line\n");
  const session = { agent: "codex", sessionId: ORIGIN, cwd: home, configDir: home };
  assert.deepEqual(await codex.userRequests(session), [
    { index: 1, text: "Add an export button", timestamp: TIME, summarized: true },
    { index: 2, text: "Only export visible rows", timestamp: TIME },
  ]);
  const past = new Date(Date.now() - 5000);
  await utimes(path, past, past);
  assert.equal(await codex.waitUntilIdle(session, 50), false);
  await appendFile(path, JSON.stringify(event("turn_aborted", { turn_id: "two" })) + "\n");
  await utimes(path, past, past);
  assert.equal(await codex.waitUntilIdle(session, 100), true);
});

test("forks the original, repairs structured output on the copy, and resumes it for questions", async (t) => {
  const home = await temporary(t);
  const bin = join(home, "fake-codex");
  await writeFile(bin, `#!${process.execPath}
const assert = require("node:assert/strict");
const args = process.argv.slice(2);
const chunks = [];
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => chunks.push(chunk));
process.stdin.on("end", () => {
  const prompt = chunks.join("");
  const write = (event) => console.log(JSON.stringify(event));
  assert.equal(process.env.CODEX_HOME, ${JSON.stringify(home)});
  assert.equal(process.env.CODEX_THREAD_ID, undefined);
  assert.ok(prompt.startsWith(${JSON.stringify(PROMPT_MARK)}));
  assert.ok(args.includes('sandbox_mode="read-only"'));
  assert.ok(args.includes('approval_policy="never"'));
  assert.equal(args[0], "exec");
  assert.equal(args.at(-1), "-");
  const fork = args[1] === "fork";
  assert.equal(args.at(-2), fork ? ${JSON.stringify(ORIGIN)} : ${JSON.stringify(COPY)});
  write({ type: "thread.started", thread_id: ${JSON.stringify(COPY)} });
  const message = (text) => write({ type: "item.completed", item: { type: "agent_message", text } });
  if (fork) {
    const config = args.find((arg) => arg.startsWith('mcp_servers={"recapp-pr"={'));
    assert.ok(config?.includes('enabled_tools=["pr_files"]'));
    assert.ok(config?.includes('env={"RECAPP_PR_CACHE"="/tmp/fixture-cache"}'));
    message("invalid JSON");
  }
  else if (prompt.includes("checked your answer")) message(JSON.stringify({answer: { title: "Export visible rows" }}));
  else {
    const config = args.find((arg) => arg.startsWith('mcp_servers={"recapp"={'));
    assert.ok(config?.includes('enabled_tools=["look_at_page"]'));
    write({ type: "item.started", item: { type: "mcp_tool_call", server: "recapp", tool: "look_at_page" } });
    message("The export button is visible.");
  }
  write({ type: "turn.completed" });
});
`, { mode: 0o755 });
  const session = { agent: "codex", sessionId: ORIGIN, cwd: home, configDir: home, agentBin: bin };
  const schema = { type: "object", properties: { title: { type: "string" } }, required: ["title"] };
  const answer = await codex.ask<{ title: string }>(session, "Write a brief", schema, {
    toolServers: { "recapp-pr": { command: "node", args: ["recapp", "pr-tools"], env: { RECAPP_PR_CACHE: "/tmp/fixture-cache" } } },
    allowedTools: ["mcp__recapp-pr__pr_files"],
  });
  assert.deepEqual(answer.data, { title: "Export visible rows" });
  assert.equal(answer.copyId, COPY);
  const text: string[] = [];
  const tools: string[] = [];
  await codex.stream(session, "Where is the button?", {
    copyId: COPY,
    toolServers: { recapp: { command: "node", args: ["recapp", "mcp"] } },
    allowedTools: ["mcp__recapp__look_at_page"],
    onText: (delta) => text.push(delta),
    onTool: (name) => tools.push(name),
  });
  assert.deepEqual(text, ["The export button is visible."]);
  assert.deepEqual(tools, ["mcp__recapp__look_at_page"]);
  await assert.rejects(codex.ask(session, "Write a brief", schema, { copyId: ORIGIN }), /needs a copy/);
});
