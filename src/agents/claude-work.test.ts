import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { CONFINED, streamArgs } from "./claude-code.js";
import { defaultModeOf, managedSettingsPath, settingsPaths, validSettings, WORK_TOOLS, workingMode, workPermissions } from "./claude-work.js";

const roots: string[] = [];
after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

test("works in the person's mode only when it is auto or acceptEdits, never in bypassPermissions", () => {
  assert.equal(workingMode([null, null, "auto", "bypassPermissions"]).mode, "auto");
  assert.equal(workingMode([null, "acceptEdits", null, "auto"]).mode, "acceptEdits");
  assert.equal(workingMode([null, null, null, null]).mode, "acceptEdits");
  for (const mode of ["bypassPermissions", "default", "manual", "plan", "dontAsk"]) assert.equal(workingMode([mode, null, null, "auto"]).mode, "acceptEdits");
});

test("says truthfully which mode it chose, why, and what that mode lets the copy do", () => {
  const auto = workingMode([null, null, null, "auto"]).summary;
  assert.match(auto, /^An agent RECAPP starts or continues works in auto mode, your default in Claude Code\./);
  assert.match(auto, /run commands/);
  assert.match(auto, /refuses the ones it finds risky/);
  assert.match(auto, /Nothing waits for an approval/);
  const bypass = workingMode(["bypassPermissions", null, null, null]).summary;
  assert.match(bypass, /^Your default in Claude Code is bypassPermissions, which RECAPP never uses for changes, so an agent RECAPP starts or continues works in acceptEdits mode\./);
  assert.match(bypass, /only where your Claude Code settings allow that command/);
  assert.match(workingMode(["plan", null, null, null]).summary, /^Your default in Claude Code is plan, which does not let it change files, so an agent RECAPP starts or continues works in acceptEdits mode\./);
  assert.match(workingMode([null, null, null, null]).summary, /^Your Claude Code settings name no default permission mode, so an agent RECAPP starts or continues works in acceptEdits mode\./);
});

test("skips a settings file that Claude Code would skip because it fails validation", () => {
  assert.equal(defaultModeOf('{"permissions":{"defaultMode":"auto"}}'), "auto");
  assert.equal(defaultModeOf('{"permissions":{"allow":["Bash(npm test)"]}}'), null);
  assert.equal(defaultModeOf("not json"), null);
  assert.equal(defaultModeOf(null), null);
  assert.equal(validSettings('{"permissions":{"defaultMode":"auto","allow":"Bash"}}'), null);
  assert.equal(validSettings('{"permissions":{"defaultMode":"fast"}}'), null);
  assert.equal(validSettings('{"permissions":"auto"}'), null);
  assert.equal(validSettings("[1]"), null);
  assert.equal(defaultModeOf('{"permissions":{"defaultMode":"auto","deny":[3]}}'), null);
  assert.deepEqual(validSettings('{"model":"opus"}'), { model: "opus" });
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
  assert.equal((await workPermissions(project, own)).mode, "acceptEdits");
  await writeFile(join(config, "settings.json"), JSON.stringify({ permissions: { defaultMode: "auto" } }));
  assert.equal((await workPermissions(project, own)).mode, "auto");
  await writeFile(join(project, ".claude", "settings.json"), JSON.stringify({ permissions: { defaultMode: "bypassPermissions" } }));
  assert.equal((await workPermissions(project, own)).mode, "acceptEdits");
  await writeFile(join(project, ".claude", "settings.local.json"), JSON.stringify({ permissions: { defaultMode: "auto", allow: "everything" } }));
  assert.equal((await workPermissions(project, own)).mode, "acceptEdits", "an invalid local file is skipped, so the project's bypassPermissions applies and is capped");
  await writeFile(join(root, "managed.json"), JSON.stringify({ permissions: { defaultMode: "auto" } }));
  assert.equal((await workPermissions(project, own)).mode, "auto");
});

test("the copy gets the tools to change the project only for the work, and nothing can wait for an answer", () => {
  const work = streamArgs({ copyId: "copy-1", work: { mode: "auto" }, toolServers: {}, model: "sonnet" });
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

  const answer = streamArgs({ copyId: "copy-1", allowedTools: ["mcp__recapp__record_change"] });
  assert.equal(value(answer, "--tools"), "Read,Grep,Glob");
  assert.deepEqual(answer.slice(answer.indexOf("--permission-mode"), answer.indexOf("--permission-mode") + CONFINED.length), CONFINED);
});
