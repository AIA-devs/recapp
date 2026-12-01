import assert from "node:assert/strict";
import { chmod, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { askArgs, claudeCode, findTranscript, streamArgs, transcriptFacts } from "./claude-code.js";
import { markPrompt } from "./mark.js";

const SESSION = "11111111-2222-3333-4444-555555555555";

const roots: string[] = [];

after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function transcript(entries: object[]): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "recapp-test-"));
  roots.push(root);
  const project = join(root, "projects", "-some-project");
  await mkdir(project, { recursive: true });
  await writeFile(join(project, `${SESSION}.jsonl`), entries.map((entry) => JSON.stringify(entry)).join("\n") + "\n");
  process.env.CLAUDE_CONFIG_DIR = root;
}

const user = (content: unknown, extra: object = {}) => ({ type: "user", message: { role: "user", content }, ...extra });
const assistant = (stopReason: string | null) => ({
  type: "assistant",
  message: { role: "assistant", content: [{ type: "text", text: "ok" }], stop_reason: stopReason },
});
const session = { agent: "claude-code", sessionId: SESSION, cwd: "/tmp" };

test("keeps only what the user wrote", async () => {
  await transcript([
    { type: "custom-title", title: "ignored" },
    user("<system-reminder>context</system-reminder>\nBuild a signup page", { timestamp: "2026-01-01T00:00:00Z" }),
    assistant("tool_use"),
    user([{ type: "tool_result", tool_use_id: "t1", content: "done" }], { toolUseResult: {} }),
    user("skill body", { isMeta: true }),
    user("<command-name>/model</command-name><command-args>opus</command-args>"),
    user("<local-command-stdout>Set model</local-command-stdout>"),
    user("[Request interrupted by user]"),
    user("summary of earlier turns", { isCompactSummary: true }),
    user("from a subagent", { isSidechain: true }),
    user([{ type: "text", text: "Make the button blue" }]),
    assistant("end_turn"),
  ]);
  const requests = await claudeCode.userRequests(session);
  assert.deepEqual(
    requests.map((request) => [request.index, request.text]),
    [
      [1, "Build a signup page"],
      [2, "Make the button blue"],
    ],
  );
  assert.equal(requests[0]?.timestamp, "2026-01-01T00:00:00Z");
});

test("reads the first and the latest prompt, the permission mode, the entry point and the name of a transcript", async () => {
  await transcript([
    { type: "custom-title", customTitle: "Build the idea board", sessionId: SESSION },
    user("<system-reminder>context</system-reminder>\nBuild a signup page", { permissionMode: "default", entrypoint: "t3-code" }),
    assistant("end_turn"),
    user("Another Claude session sent a message:\n<cross-session-message>", { isMeta: true, permissionMode: "bypassPermissions", origin: { kind: "peer", msg_id: "m1" } }),
    user([{ type: "tool_result", tool_use_id: "t1", content: "done" }], { toolUseResult: {} }),
    user(markPrompt("RECAPP is preparing a recap of this thread"), { permissionMode: "bypassPermissions", entrypoint: "sdk-cli" }),
    { type: "agent-name", agentName: "Renamed board", sessionId: SESSION },
  ]);
  assert.deepEqual(await transcriptFacts(await findTranscript(SESSION)), {
    first: "Build a signup page",
    last: markPrompt("RECAPP is preparing a recap of this thread"),
    mode: "bypassPermissions",
    entrypoint: "sdk-cli",
    title: "Renamed board",
  });
});

test("drops the turns a harness or RECAPP sent and numbers the rest", async () => {
  await transcript([
    user("Build a signup page"),
    assistant("end_turn"),
    user(
      "Delegated task node:delegated-task:command%3Amcp%3A0151610f-020d-4f74-839f-ad341a64cb71%3Adelegate-task%3A8cb9a559-9a34-4c81-bfde-81e128c82aa2 (S1 · Demo project) [completed]:\nS1 is done.",
    ),
    assistant("end_turn"),
    user("RECAPP is preparing a recap of this thread for the person you worked with. They started it themselves from this thread."),
    assistant("end_turn"),
    user(markPrompt("Now prepare the show. RECAPP will play it to the person like a video.")),
    assistant("end_turn"),
    user(markPrompt("Delegated task node:delegated-task:command%3Amcp%3Aabc (S2) [completed]:\nDone.")),
    assistant("end_turn"),
    user("Scheduled check, every 30 minutes. Read docs/PLAN.md and docs/STATUS.md and compare them with what is really happening."),
    assistant("end_turn"),
    user([{ type: "text", text: "Ну че там все в порядке? Работа идет" }]),
    assistant("end_turn"),
  ]);
  const requests = await claudeCode.userRequests(session);
  assert.deepEqual(
    requests.map((request) => [request.index, request.text.slice(0, 20)]),
    [
      [1, "Build a signup page"],
      [2, "Scheduled check, eve"],
      [3, "Ну че там все в поря"],
    ],
  );
});

test("asks every question with one schema and has an answer that does not fit repaired", async () => {
  const root = await mkdtemp(join(tmpdir(), "recapp-claude-"));
  roots.push(root);
  const bin = join(root, "claude");
  const calls = join(root, "calls.jsonl");
  await writeFile(
    bin,
    `#!${process.execPath}
const { appendFileSync, readFileSync } = require("node:fs");
let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  appendFileSync(${JSON.stringify(calls)}, JSON.stringify({ args: process.argv.slice(2), input }) + "\\n");
  const count = readFileSync(${JSON.stringify(calls)}, "utf8").trim().split("\\n").length;
  const answer = count === 1 ? { beats: [{ kind: "say" }] } : { beats: [] };
  process.stdout.write(JSON.stringify({ type: "result", is_error: false, session_id: "copy-7", structured_output: { answer } }) + "\\n");
});
`,
  );
  await chmod(bin, 0o755);
  process.env.RECAPP_CLAUDE_BIN = bin;
  try {
    const schema = {
      type: "object",
      additionalProperties: false,
      required: ["beats"],
      properties: { beats: { type: "array", items: { type: "object", required: ["kind", "text"], properties: { kind: { type: "string" }, text: { type: "string" } } } } },
    };
    const result = await claudeCode.ask<{ beats: unknown[] }>(session, "Give the beats.", schema, { model: "sonnet" });
    assert.deepEqual(result.data, { beats: [] });
    assert.equal(result.copyId, "copy-7");
    const seen = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { args: string[]; input: string });
    assert.equal(seen.length, 2);
    const schemaOf = (args: string[]) => args[args.indexOf("--json-schema") + 1];
    assert.equal(schemaOf(seen[0]?.args ?? []), schemaOf(seen[1]?.args ?? []));
    assert.deepEqual(JSON.parse(schemaOf(seen[0]?.args ?? []) ?? "{}").required, ["answer"]);
    assert.deepEqual(seen[0]?.args.slice(1, 4), ["--resume", SESSION, "--fork-session"]);
    assert.deepEqual(seen[1]?.args.slice(1, 4), ["--resume", "copy-7", "--output-format"]);
    assert.ok(seen[0]?.input.startsWith(markPrompt("Give the beats.")) && seen[0].input.includes(JSON.stringify(schema)));
    assert.ok(seen[1]?.input.startsWith(markPrompt("RECAPP checked your answer")));
    assert.match(seen[1]?.input ?? "", /answer\.beats\[0\]\.text is missing/);

    await writeFile(calls, "");
    await claudeCode.ask<{ beats: unknown[] }>(session, "Give the beats.", schema, { copyId: "copy-7", fork: true });
    const forked = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { args: string[] });
    assert.deepEqual(forked[0]?.args.slice(1, 4), ["--resume", "copy-7", "--fork-session"], "a question beside the others is asked of a copy of the copy");
    assert.deepEqual(forked[1]?.args.slice(1, 4), ["--resume", "copy-7", "--output-format"], "its repair goes on in that copy, which the fake names copy-7 too");
  } finally {
    delete process.env.RECAPP_CLAUDE_BIN;
  }
});

test("marks the messages the copy knows only from a compaction summary", async () => {
  await transcript([
    user("Build a signup page"),
    assistant("end_turn"),
    user("Make the button blue"),
    assistant("end_turn"),
    { type: "system", subtype: "compact_boundary", content: "Conversation compacted", compactMetadata: { trigger: "auto", preTokens: 969799 } },
    user("This session is being continued from a previous conversation.", { isCompactSummary: true }),
    user("Now add a logout link"),
    assistant("end_turn"),
  ]);
  const requests = await claudeCode.userRequests(session);
  assert.deepEqual(
    requests.map((request) => [request.index, request.text, request.summarized ?? false]),
    [
      [1, "Build a signup page", true],
      [2, "Make the button blue", true],
      [3, "Now add a logout link", false],
    ],
  );
});

test("reports a finished turn as idle", async () => {
  await transcript([user("Do it"), assistant("end_turn")]);
  assert.equal(await claudeCode.waitUntilIdle(session, 6000), true);
});

test("does not report a turn that is waiting on a tool as idle", async () => {
  await transcript([user("Do it"), assistant("tool_use")]);
  assert.equal(await claudeCode.waitUntilIdle(session, 3500), false);
});

test("treats a thread whose agent process has exited as idle", async () => {
  await transcript([user("Do it"), assistant("tool_use")]);
  assert.equal(await claudeCode.waitUntilIdle({ ...session, agentPid: 2 ** 22 + 12345 }, 6000), true);
});

test("leaves out every prompt RECAPP sent to the copy", async () => {
  const { markPrompt } = await import("./mark.js");
  await transcript([
    user("Build the idea board"),
    assistant("end_turn"),
    user(markPrompt("RECAPP is preparing a recap of this thread")),
    assistant("tool_use"),
    user([{ type: "text", text: markPrompt("The person is watching the recap") }]),
    assistant("end_turn"),
    user("Make the button green"),
    assistant("end_turn"),
  ]);
  const requests = await claudeCode.userRequests(session);
  assert.deepEqual(
    requests.map((request) => request.text),
    ["Build the idea board", "Make the button green"],
  );
});

async function fakeClaude(body: string): Promise<{ bin: string; root: string }> {
  const root = await mkdtemp(join(tmpdir(), "recapp-claude-"));
  roots.push(root);
  const bin = join(root, "claude");
  await writeFile(bin, `#!${process.execPath}\n${body}\n`);
  await chmod(bin, 0o755);
  return { bin, root };
}

const beatsSchema = { type: "object", additionalProperties: false, required: ["beats"], properties: { beats: { type: "array" } } };

test("all tries of one ask share one time limit", async () => {
  const { bin, root } = await fakeClaude(`
const { appendFileSync } = require("node:fs");
process.stdin.resume();
process.stdin.on("end", () => {
  appendFileSync(process.argv[1] + ".calls", "x");
  setTimeout(() => process.stdout.write(JSON.stringify({ type: "result", is_error: false, session_id: "copy-9", structured_output: { answer: { wrong: true } } }) + "\\n"), 300);
});`);
  process.env.RECAPP_CLAUDE_BIN = bin;
  try {
    const started = Date.now();
    await assert.rejects(claudeCode.ask(session, "Give the beats.", beatsSchema, { timeoutMs: 500 }), /within/);
    assert.ok(Date.now() - started < 1500, `took ${Date.now() - started} ms`);
    const calls = await readFile(`${bin}.calls`, "utf8").catch(() => "");
    assert.ok(calls.length >= 1 && calls.length <= 2, `${calls.length} tries in ${root}`);
  } finally {
    delete process.env.RECAPP_CLAUDE_BIN;
  }
});

test("an aborted ask stops the Claude Code process it started", async () => {
  const { bin } = await fakeClaude(`
require("node:fs").writeFileSync(process.argv[1] + ".pid", String(process.pid));
process.stdin.resume();
setInterval(() => {}, 1000);`);
  process.env.RECAPP_CLAUDE_BIN = bin;
  try {
    const controller = new AbortController();
    const asked = claudeCode.ask(session, "Give the beats.", beatsSchema, { signal: controller.signal });
    let pid = 0;
    for (let waited = 0; pid === 0 && waited < 5000; waited += 50) {
      pid = Number(await readFile(`${bin}.pid`, "utf8").catch(() => "0"));
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.ok(pid > 0);
    controller.abort();
    await assert.rejects(asked, /stopped/);
    let alive = true;
    for (let waited = 0; alive && waited < 3000; waited += 50) {
      try {
        process.kill(pid, 0);
        await new Promise((resolve) => setTimeout(resolve, 50));
      } catch {
        alive = false;
      }
    }
    assert.equal(alive, false);
  } finally {
    delete process.env.RECAPP_CLAUDE_BIN;
  }
});

test("a question to the copy in a recap with links carries RECAPP's tool server, its tool names and the merged folder", () => {
  const server = { command: "/usr/bin/node", args: ["/r/dist/cli.js", "pr-tools"], env: { RECAPP_PR_LINKS: "[]" } };
  const args = askArgs("session-1", { type: "object" }, { toolServers: { "recapp-pr": server }, allowedTools: ["mcp__recapp-pr__pr_files"], addDirs: ["/home/me/.recapp/recaps/x/pr-53"] });
  const config = JSON.parse(args[args.indexOf("--mcp-config") + 1] ?? "{}") as { mcpServers: Record<string, unknown> };
  assert.deepEqual(config.mcpServers["recapp-pr"], { type: "stdio", command: "/usr/bin/node", args: ["/r/dist/cli.js", "pr-tools"], env: { RECAPP_PR_LINKS: "[]" } });
  assert.equal(args[args.indexOf("--allowedTools") + 1], "mcp__recapp-pr__pr_files");
  assert.ok(args.includes("--add-dir=/home/me/.recapp/recaps/x/pr-53"));
  assert.ok(args.indexOf("--add-dir=/home/me/.recapp/recaps/x/pr-53") < args.indexOf("--tools"));
  assert.deepEqual(args.slice(0, 4), ["-p", "--resume", "session-1", "--fork-session"], "the copy is still resumed in its own folder");
  const plain = askArgs("session-1", { type: "object" }, {});
  assert.equal(plain[plain.indexOf("--mcp-config") + 1], JSON.stringify({ mcpServers: {} }));
  assert.ok(!plain.includes("--allowedTools"));
  assert.ok(!plain.some((arg) => arg.startsWith("--add-dir")));
  assert.ok(streamArgs({ copyId: "c", addDirs: ["/m"] }).includes("--add-dir=/m"));
});

test("counts the turns tools sent, apart from what the person typed and from /recapp itself", async () => {
  await transcript([
    user("<command-message>recapp</command-message><command-name>/recapp</command-name><command-args>https://github.com/acme/shop/pull/12</command-args>"),
    user("skill body", { isMeta: true }),
    assistant("end_turn"),
  ]);
  assert.equal(await claudeCode.toolTurns?.(session), 0, "a thread with nothing but /recapp has no tool turns");
  await transcript([
    user("Delegated task node:delegated-task:abc (Fix it) [running]:\nDo the thing"),
    user(markPrompt("Make the Post idea button green")),
    assistant("end_turn"),
    user("<command-name>/recapp</command-name><command-args>https://github.com/acme/shop/pull/12</command-args>"),
  ]);
  assert.equal(await claudeCode.toolTurns?.(session), 2);
  assert.deepEqual(await claudeCode.userRequests(session), []);
});
