import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { CONFINED, streamArgs } from "./claude-code.js";
import { defaultModeOf, managedSettingsPath, settingsPaths, WORK_TOOLS, workingMode, workPermissionMode } from "./claude-work.js";

const roots: string[] = [];
after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

test("carries out changes with the person's own mode when it lets the agent edit, and with acceptEdits otherwise", () => {
  assert.equal(workingMode([null, null, "auto", "bypassPermissions"]), "auto");
  assert.equal(workingMode([null, null, null, "bypassPermissions"]), "bypassPermissions");
  assert.equal(workingMode([null, "acceptEdits", null, "auto"]), "acceptEdits");
  assert.equal(workingMode([null, null, null, null]), "acceptEdits");
  for (const mode of ["default", "manual", "plan", "dontAsk", "something new"]) assert.equal(workingMode([mode, null, null, "auto"]), "acceptEdits");
  assert.equal(defaultModeOf('{"permissions":{"defaultMode":"auto"}}'), "auto");
  assert.equal(defaultModeOf('{"permissions":{"allow":["Bash(npm test)"]}}'), null);
  assert.equal(defaultModeOf("not json"), null);
  assert.equal(defaultModeOf(null), null);
});

test("reads the settings Claude Code reads, managed first, then local, project and user", async () => {
  const root = await mkdtemp(join(tmpdir(), "recapp-work-"));
  roots.push(root);
  const project = join(root, "project");
  const config = join(root, "config");
  await mkdir(join(project, ".claude"), { recursive: true });
  await mkdir(config, { recursive: true });
  const paths = settingsPaths(project, config);
  assert.deepEqual(paths, [managedSettingsPath(), join(project, ".claude", "settings.local.json"), join(project, ".claude", "settings.json"), join(config, "settings.json")]);
  const own = [join(root, "managed.json"), ...paths.slice(1)];
  assert.equal(await workPermissionMode(project, own), "acceptEdits");
  await writeFile(join(config, "settings.json"), JSON.stringify({ permissions: { defaultMode: "bypassPermissions" } }));
  assert.equal(await workPermissionMode(project, own), "bypassPermissions");
  await writeFile(join(project, ".claude", "settings.json"), JSON.stringify({ permissions: { defaultMode: "auto" } }));
  assert.equal(await workPermissionMode(project, own), "auto");
  await writeFile(join(project, ".claude", "settings.local.json"), JSON.stringify({ permissions: { defaultMode: "plan" } }));
  assert.equal(await workPermissionMode(project, own), "acceptEdits");
  await writeFile(join(root, "managed.json"), JSON.stringify({ permissions: { defaultMode: "acceptEdits" } }));
  assert.equal(await workPermissionMode(project, own), "acceptEdits");
});

test("the copy gets the tools to change the project only for the work, and nothing can wait for an answer", () => {
  const work = streamArgs({ copyId: "copy-1", work: true, toolServers: {}, model: "sonnet" }, "auto");
  const value = (args: string[], flag: string) => args[args.indexOf(flag) + 1];
  assert.equal(value(work, "--resume"), "copy-1");
  assert.ok(!work.includes("--fork-session"));
  assert.equal(value(work, "--tools"), WORK_TOOLS.join(","));
  assert.ok(WORK_TOOLS.includes("Edit") && WORK_TOOLS.includes("Bash"));
  assert.ok(!WORK_TOOLS.some((tool) => ["WebFetch", "WebSearch", "Agent", "Task", "AskUserQuestion"].includes(tool)));
  assert.equal(value(work, "--permission-mode"), "auto");
  assert.equal(value(work, "--permission-prompts"), "none");
  assert.ok(work.includes("--strict-mcp-config"));
  assert.deepEqual(JSON.parse(value(work, "--mcp-config") ?? ""), { mcpServers: {} });
  assert.ok(!work.includes("--allowedTools"));
  assert.ok(!work.includes("--dangerously-skip-permissions"));
  assert.equal(value(work, "--model"), "sonnet");

  const answer = streamArgs({ copyId: "copy-1", allowedTools: ["mcp__recapp__record_change"] }, "bypassPermissions");
  assert.equal(value(answer, "--tools"), "Read,Grep,Glob");
  assert.deepEqual(answer.slice(answer.indexOf("--permission-mode"), answer.indexOf("--permission-mode") + CONFINED.length), CONFINED);
});
