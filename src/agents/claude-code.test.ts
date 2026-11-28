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
