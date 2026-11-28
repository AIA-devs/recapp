import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { claudeCode } from "./claude-code.js";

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
