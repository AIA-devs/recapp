import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { installSkill, isOurs, NotOurs, Refused, renderSkill, skillDir, skillText, uninstallSkill } from "./install.js";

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
  const result = spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    env: { ...process.env, PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: "1", CLAUDE_CONFIG_DIR: configDir, RECAPP_HOME: join(configDir, "..", "recapp-state") },
    encoding: "utf8",
  });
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
  assert.ok(text.includes(`If the command is not found, run \`${process.execPath} ${CLI} start\`, and if that is not found either, tell the user`));
  assert.ok(!text.includes("npx"));
  const fallback = "tell the user that RECAPP is not set up and that the Install section of github.com/AIA-devs/recapp sets it up";
  assert.equal(
    renderSkill(`If not found, ${fallback}.`, "/opt/my node/bin/node", "/r/cli.js"),
    `If not found, run \`'/opt/my node/bin/node' /r/cli.js start\`, and if that is not found either, ${fallback}.`,
  );
  assert.equal(renderSkill(`If not found, ${fallback}.`, "/opt/n`ode/bin/node", "/r/cli.js"), `If not found, ${fallback}.`);
});

test("the skill passes everything after /recapp word for word as the focus, and words about length also as --length", async () => {
  const text = await skillText();
  assert.match(text, /argument-hint: "\[short\|full\] \[run\] \[pull or merge request link\]/);
  assert.match(text, /Pass all of it, word for word, as `--focus=`/);
  assert.match(text, /Do not leave anything out of it, not even words about length, and do not shorten, reword or explain it/);
  assert.ok(text.includes("`/recapp short` runs `recapp start --length short --focus='short'`"));
  assert.ok(text.includes("`/recapp short, only the login page` runs `recapp start --length short --focus='short, only the login page'`"));
  assert.match(text, /for "full", "detailed" or "in detail" add `--length full`, and keep those words in the focus too/);
  assert.match(text, /GitHub pull request links or GitLab merge request links/);
  assert.match(text, /The word "run" right before a link tells RECAPP to merge that pull or merge request into its target branch/);
  assert.match(text, /If `recapp start` says RECAPP cannot read a link, tell them that message as it is/);
  assert.doesNotMatch(text, /leave those words out of the focus/);
});

test("recapp start refuses a length other than short or full before it looks for the thread", async () => {
  const dir = await temporary();
  const result = cli(["start", "--length", "long"], dir, join(dir, "config"));
  assert.equal(result.code, 1);
  assert.match(result.out, /--length takes short or full, not "long"/);
});

test("puts the skill in the user's folder or the project's", () => {
  assert.equal(skillDir("user", "/home/a/.claude", "/work/p"), "/home/a/.claude/skills/recapp");
  assert.equal(skillDir("project", "/home/a/.claude", "/work/p"), "/work/p/.claude/skills/recapp");
});

test("installs the Codex skill for a project and removes only that skill", async () => {
  const dir = await temporary();
  const result = cli(["install", "--agent", "codex", "--project"], dir, join(dir, "config"));
  assert.equal(result.code, 0, result.out);
  assert.match(result.out, /Type \$recapp in a Codex thread/);
  const path = join(dir, ".agents", "skills", "recapp", "SKILL.md");
  const text = await readFile(path, "utf8");
  assert.ok(isOurs(text));
  assert.match(text, /Run `recapp start --agent codex`/);
  assert.doesNotMatch(text, /\$ARGUMENTS/);
  assert.match(cli(["uninstall", "--agent", "codex", "--project"], dir, join(dir, "config")).out, /Removed the RECAPP skill/);
  assert.equal(await exists(path), false);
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

async function fakeRepository(root: string): Promise<{ template: string; text: string }> {
  const template = join(root, "repo", "skills", "recapp");
  await mkdir(template, { recursive: true });
  const text = "---\nname: recapp\ndescription: d\n---\nRun `recapp start`. If the command is not found, tell the user.\n";
  await writeFile(join(template, "SKILL.md"), text);
  return { template, text };
}

test("refuses a linked skill folder, a linked SKILL.md and the repository's own folder, and leaves the template as it was", async () => {
  const root = await temporary();
  const { template, text } = await fakeRepository(root);
  const linked = join(root, "config", "skills", "recapp");
  await mkdir(join(root, "config", "skills"), { recursive: true });
  await symlink(template, linked);
  await assert.rejects(installSkill(linked, await skillText(), template), (error: unknown) => error instanceof Refused && /is a link/.test((error as Error).message));
  await assert.rejects(uninstallSkill(linked, template), Refused);

  const fileLinked = join(root, "project", ".claude", "skills", "recapp");
  await mkdir(fileLinked, { recursive: true });
  await symlink(join(template, "SKILL.md"), join(fileLinked, "SKILL.md"));
  await assert.rejects(installSkill(fileLinked, await skillText(), template), /SKILL\.md is a link/);
  await assert.rejects(uninstallSkill(fileLinked, template), /SKILL\.md is a link/);

  const parentLinked = join(root, "other", "skills");
  await mkdir(join(root, "other"), { recursive: true });
  await symlink(join(root, "repo", "skills"), parentLinked);
  await assert.rejects(installSkill(join(parentLinked, "recapp"), await skillText(), template), /RECAPP's own copy/);
  await assert.rejects(uninstallSkill(template, template), /RECAPP's own copy/);
  assert.equal(await readFile(join(template, "SKILL.md"), "utf8"), text);
});

test("recapp install and uninstall refuse a linked skill folder", async () => {
  const root = await temporary();
  const { template, text } = await fakeRepository(root);
  const config = join(root, "config");
  await mkdir(join(config, "skills"), { recursive: true });
  await symlink(template, join(config, "skills", "recapp"));
  for (const command of ["install", "uninstall"]) {
    const result = cli([command], root, config);
    assert.equal(result.code, 1, result.out);
    assert.match(result.out, /is a link, so RECAPP leaves it alone/);
  }
  assert.equal(await readFile(join(template, "SKILL.md"), "utf8"), text);
});
