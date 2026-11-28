import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { installSkill, isOurs, NotOurs, renderSkill, skillDir, skillText, uninstallSkill } from "./install.js";

const CLI = fileURLToPath(new URL("./cli.js", import.meta.url));
const roots: string[] = [];
after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function temporary(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "recapp-install-"));
  roots.push(root);
  return root;
}

function cli(args: string[], cwd: string, configDir: string): { code: number | null; out: string } {
  const result = spawnSync(process.execPath, [CLI, ...args], { cwd, env: { ...process.env, CLAUDE_CONFIG_DIR: configDir }, encoding: "utf8" });
  return { code: result.status, out: `${result.stdout}${result.stderr}` };
}

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

test("the skill tells the agent to run recapp start, with this RECAPP as the fallback", async () => {
  const text = await skillText();
  assert.ok(isOurs(text));
  assert.match(text, /^---\nname: recapp\n/);
  assert.match(text, /Run `recapp start` in the project directory/);
  assert.ok(text.includes(`\`${process.execPath} ${CLI} start\``));
  assert.equal(renderSkill("run `npx recapp start`.", "/opt/my node/bin/node", "/r/cli.js"), "run `'/opt/my node/bin/node' /r/cli.js start`.");
});

test("puts the skill in the user's folder or the project's", () => {
  assert.equal(skillDir("user", "/home/a/.claude", "/work/p"), "/home/a/.claude/skills/recapp");
  assert.equal(skillDir("project", "/home/a/.claude", "/work/p"), "/work/p/.claude/skills/recapp");
});

test("installs once, is safe to run again, updates an old copy and removes it", async () => {
  const dir = join(await temporary(), "skills", "recapp");
  const text = await skillText();
  assert.equal(await installSkill(dir, text), "installed");
  assert.equal(await readFile(join(dir, "SKILL.md"), "utf8"), text);
  assert.equal(await installSkill(dir, text), "unchanged");
  await writeFile(join(dir, "SKILL.md"), text.replace("Give the user", "Give them"));
  assert.equal(await installSkill(dir, text), "updated");
  assert.equal(await uninstallSkill(dir), "removed");
  assert.equal(await exists(dir), false);
  assert.equal(await uninstallSkill(dir), "missing");
});

test("leaves another skill of the same name alone, and a folder with other files", async () => {
  const dir = join(await temporary(), "recapp");
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "SKILL.md"), "---\nname: recapp\ndescription: someone else's\n---\nDo something else.\n");
  await assert.rejects(installSkill(dir, await skillText()), NotOurs);
  await assert.rejects(uninstallSkill(dir), NotOurs);
  await writeFile(join(dir, "SKILL.md"), await skillText());
  await writeFile(join(dir, "notes.txt"), "mine");
  assert.equal(await uninstallSkill(dir), "kept-folder");
  assert.equal(await exists(join(dir, "notes.txt")), true);
});

test("recapp install and uninstall work in a project and in the user's folder", async () => {
  const root = await temporary();
  const project = join(root, "project");
  const config = join(root, "config");
  await mkdir(project, { recursive: true });
  const first = cli(["install", "--project"], project, config);
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /Installed the RECAPP skill in .*project\/\.claude\/skills\/recapp/);
  assert.ok(await exists(join(project, ".claude", "skills", "recapp", "SKILL.md")));
  assert.match(cli(["install", "--project"], project, config).out, /Already installed/);
  assert.equal(await exists(join(config, "skills")), false);

  assert.match(cli(["install"], project, config).out, new RegExp(`Installed the RECAPP skill in ${join(config, "skills", "recapp")}`));
  assert.match(cli(["uninstall"], project, config).out, /Removed the RECAPP skill/);
  assert.equal(await exists(join(config, "skills", "recapp")), false);
  assert.match(cli(["uninstall", "--cwd", project, "--project"], root, config).out, /Removed the RECAPP skill/);
  assert.match(cli(["uninstall", "--project"], project, config).out, /Nothing to remove/);
});
