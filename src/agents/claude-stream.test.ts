import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { CONFINED, claudeCode, streamArgs } from "./claude-code.js";
import { markPrompt, PROMPT_MARK } from "./mark.js";
import { ClaudeStreamParser, type StreamEvent } from "./claude-stream.js";

const FIXTURE = fileURLToPath(new URL("../../src/agents/fixtures/claude-stream-tool-call.jsonl", import.meta.url));
const RECORDED = readFileSync(FIXTURE, "utf8").split("\n").filter(Boolean);
const FIRST = "I'll point at the start of the show.";
const SECOND = "The tool reported an error: RECAPP did not start this tool server for an answer, so the player did not move to 0:24.";

function parseAll(lines: string[]): StreamEvent[] {
  const parser = new ClaudeStreamParser();
  return lines.flatMap((line) => parser.line(line));
}

test("reads the answer text, the tool calls and the result from a recorded call", () => {
  const events = parseAll(RECORDED);
  const texts = events.filter((event) => event.type === "text").map((event) => event.delta);
  assert.ok(texts.length >= 4, "the text arrives in pieces");
  assert.equal(texts.join(""), `${FIRST}\n\n${SECOND}`);
  assert.deepEqual(
    events.filter((event) => event.type === "tool"),
    [{ type: "tool", name: "mcp__recapp__point_at_moment" }],
  );
  const result = events[events.length - 1];
  assert.deepEqual(result, { type: "result", text: SECOND, isError: false, sessionId: "ede31869-8f60-455b-9a36-b54a67c140ed" });
  const toolAt = events.findIndex((event) => event.type === "tool");
  assert.equal(events.slice(0, toolAt).filter((event) => event.type === "text").map((event) => (event as { delta: string }).delta).join(""), FIRST);
});

test("ignores what is not the copy's own text", () => {
  const sub = JSON.stringify({
    type: "stream_event",
    parent_tool_use_id: "toolu_1",
    event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "from a subagent" } },
  });
  const thinking = JSON.stringify({
    type: "stream_event",
    parent_tool_use_id: null,
    event: { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "hmm" } },
  });
  const error = JSON.stringify({ type: "result", subtype: "error_during_execution", is_error: true, result: "boom", session_id: "s" });
  assert.deepEqual(parseAll(["", "not json", "{broken", sub, thinking, error]), [{ type: "result", text: "boom", isError: true, sessionId: "s" }]);
});

const roots: string[] = [];
after(async () => {
  delete process.env.RECAPP_CLAUDE_BIN;
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function fakeClaude(body: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "recapp-claude-"));
  roots.push(root);
  const bin = join(root, "claude");
  await writeFile(bin, `#!${process.execPath}\n${body}\n`);
  await chmod(bin, 0o755);
  return bin;
}

const session = { agent: "claude-code", sessionId: "11111111-2222-3333-4444-555555555555", cwd: tmpdir() };

test("streams the text of a real run as it is written", async () => {
  process.env.RECAPP_CLAUDE_BIN = await fakeClaude(`
const { readFileSync, writeFileSync } = require("node:fs");
const lines = readFileSync(${JSON.stringify(FIXTURE)}, "utf8").split("\\n").filter(Boolean);
let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", async () => {
  writeFileSync(process.env.SEEN, JSON.stringify({ input, args: process.argv.slice(2), token: process.env.RECAPP_ASK_TOKEN }));
  for (const line of lines) {
    process.stdout.write(line + "\\n");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
});`);
  const seen = join(roots[roots.length - 1] ?? tmpdir(), "seen.json");
  const pieces: { delta: string; at: number }[] = [];
  const spawned: number[] = [];
  const result = await claudeCode.stream(session, "Where is the vote taken back?", {
    onSpawn: (pid) => spawned.push(pid),
    copyId: "copy-1",
    model: "sonnet",
    toolServers: { recapp: { command: "/usr/bin/node", args: ["/opt/recapp/cli.js", "mcp"] } },
    allowedTools: ["mcp__recapp__look_at_page"],
    env: { SEEN: seen, RECAPP_ASK_TOKEN: "secret" },
    onText: (delta) => pieces.push({ delta, at: Date.now() }),
  });
  assert.equal(result.text, `${FIRST}\n\n${SECOND}`);
  assert.equal(result.copyId, "ede31869-8f60-455b-9a36-b54a67c140ed");
  assert.equal(spawned.length, 1);
  assert.ok((spawned[0] ?? 0) > 0);
  assert.ok(pieces.length >= 4);
  assert.ok((pieces[pieces.length - 1]?.at ?? 0) > (pieces[0]?.at ?? 0), "pieces arrive over time, not at the end");
  const recorded = JSON.parse(readFileSync(seen, "utf8")) as { input: string; args: string[]; token: string };
  assert.equal(recorded.input, markPrompt("Where is the vote taken back?"));
  assert.ok(recorded.input.startsWith(`${PROMPT_MARK}\n\n`));
  assert.equal(recorded.token, "secret");
  assert.deepEqual(recorded.args, streamArgs({ copyId: "copy-1", model: "sonnet", toolServers: { recapp: { command: "/usr/bin/node", args: ["/opt/recapp/cli.js", "mcp"] } }, allowedTools: ["mcp__recapp__look_at_page"] }));
});

test("resumes the copy itself with read-only tools, streaming output and only the given tool servers", () => {
  const args = streamArgs({ copyId: "copy-1", toolServers: { recapp: { command: "node", args: ["cli.js", "mcp"] } }, allowedTools: ["mcp__recapp__point_at_moment"] });
  const value = (flag: string) => args[args.indexOf(flag) + 1];
  assert.equal(value("--resume"), "copy-1");
  assert.ok(!args.includes("--fork-session"));
  assert.equal(value("--output-format"), "stream-json");
  assert.ok(args.includes("--include-partial-messages"));
  assert.ok(args.includes("--verbose"));
  assert.ok(args.includes("--strict-mcp-config"));
  assert.equal(value("--tools"), "Read,Grep,Glob");
  assert.deepEqual(CONFINED, ["--permission-mode", "dontAsk", "--permission-prompts", "none"]);
  assert.deepEqual(args.slice(args.indexOf("--permission-mode"), args.indexOf("--permission-mode") + CONFINED.length), CONFINED);
  assert.ok(!args.includes("--restricted"));
  assert.equal(value("--allowedTools"), "mcp__recapp__point_at_moment");
  assert.deepEqual(JSON.parse(value("--mcp-config") ?? ""), { mcpServers: { recapp: { type: "stdio", command: "node", args: ["cli.js", "mcp"] } } });
  assert.deepEqual(JSON.parse(streamArgs({ copyId: "c" })[streamArgs({ copyId: "c" }).indexOf("--mcp-config") + 1] ?? ""), { mcpServers: {} });
});

test("starts a new named session for a new agent instead of resuming one", () => {
  const args = streamArgs({ copyId: "aaaaaaaa-0000-4000-8000-000000000001", start: { name: "recapp: Make the button green" }, work: { mode: "acceptEdits" } });
  assert.deepEqual(args.slice(0, 5), ["-p", "--session-id", "aaaaaaaa-0000-4000-8000-000000000001", "-n", "recapp: Make the button green"]);
  assert.ok(!args.includes("--resume"));
  assert.ok(!args.includes("--fork-session"));
  assert.equal(args[args.indexOf("--permission-mode") + 1], "acceptEdits");
  const inPlace = streamArgs({ copyId: "11111111-2222-3333-4444-555555555555", work: { mode: "auto" } });
  assert.deepEqual(inPlace.slice(0, 3), ["-p", "--resume", "11111111-2222-3333-4444-555555555555"]);
  assert.ok(!inPlace.includes("--fork-session"), "the thread is continued in place");
});

test("fails with what Claude Code said when there is no result, and stops on abort", async () => {
  process.env.RECAPP_CLAUDE_BIN = await fakeClaude(`process.stderr.write("session not found"); process.exit(1);`);
  await assert.rejects(claudeCode.stream(session, "q", { copyId: "c", onText: () => {} }), /exited with code 1 and no result\. session not found/);

  process.env.RECAPP_CLAUDE_BIN = await fakeClaude(`process.stdin.resume(); setInterval(() => {}, 1000);`);
  const controller = new AbortController();
  const running = claudeCode.stream(session, "q", { copyId: "c", signal: controller.signal, onText: () => {} });
  setTimeout(() => controller.abort(), 100);
  await assert.rejects(running, /The answer was stopped/);

  await assert.rejects(claudeCode.stream(session, "q", { copyId: "c", timeoutMs: 150, onText: () => {} }), /did not finish the answer within 0 s/);
});

test("ends a work run at its result and stops everything left in its process group", async () => {
  const folder = await mkdtemp(join(tmpdir(), "recapp-left-"));
  roots.push(folder);
  const marker = join(folder, "left.pid");
  process.env.RECAPP_CLAUDE_BIN = await fakeClaude(`
const { spawn } = require("node:child_process");
const { writeFileSync } = require("node:fs");
process.stdin.resume();
process.stdin.on("end", () => {
  const left = spawn("sleep", ["600"], { stdio: "ignore" });
  writeFileSync(${JSON.stringify(marker)}, String(left.pid));
  process.stdout.write(JSON.stringify({ type: "stream_event", parent_tool_use_id: null, event: { type: "content_block_start", content_block: { type: "text" } } }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "stream_event", parent_tool_use_id: null, event: { type: "content_block_delta", delta: { type: "text_delta", text: "Done." } } }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "result", result: "Done.", is_error: false, session_id: "copy-9" }) + "\\n");
  setInterval(() => {}, 1000);
});`);
  const started = Date.now();
  const result = await claudeCode.stream(session, "Make it green", { copyId: "copy-9", work: { mode: "auto" }, timeoutMs: 60_000, onText: () => {} });
  assert.equal(result.text, "Done.");
  assert.equal(result.copyId, "copy-9");
  assert.ok(Date.now() - started < 15_000, "the run ends soon after its result instead of waiting for what it left running");
  const left = Number(readFileSync(marker, "utf8"));
  const deadline = Date.now() + 5000;
  const alive = () => {
    try {
      process.kill(left, 0);
      return true;
    } catch {
      return false;
    }
  };
  while (alive() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(alive(), false, "the process the run left in its group was stopped");
});
