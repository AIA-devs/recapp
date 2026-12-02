import { lstat, mkdir, readdir, readFile, realpath, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const SKILL_NAME = "recapp";
const FALLBACK = "tell the user that RECAPP is not set up and that `node dist/cli.js install` in the RECAPP folder sets it up";
const TEMPLATE = fileURLToPath(new URL("../skills/recapp/SKILL.md", import.meta.url));
export const TEMPLATE_DIR = dirname(TEMPLATE);
const CLI = fileURLToPath(new URL("./cli.js", import.meta.url));

export type Scope = "user" | "project";
type SkillAgent = "claude-code" | "codex";

export function skillDir(scope: Scope, configDir: string, project: string, agent: SkillAgent = "claude-code"): string {
  if (agent === "codex") return join(scope === "user" ? homedir() : project, ".agents", "skills", SKILL_NAME);
  return scope === "user" ? join(configDir, "skills", SKILL_NAME) : join(project, ".claude", "skills", SKILL_NAME);
}

function quoted(value: string): string {
  return /^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replace(/'/g, `'\\''`)}'`;
}

export function renderSkill(template: string, node = process.execPath, cli = CLI, agent: SkillAgent = "claude-code"): string {
  const start = agent === "codex" ? "start --agent codex" : "start";
  const fallback = agent === "codex" ? FALLBACK.replace("cli.js install", "cli.js install --agent codex") : FALLBACK;
  const text = agent === "codex"
    ? template
      .replace(/^argument-hint:.*\n/m, "")
      .replaceAll("/recapp", "$recapp")
      .replace("What the user wrote after $recapp: $ARGUMENTS", "Use the text after $recapp in the user's message as the arguments.")
      .replaceAll("recapp start", `recapp ${start}`)
      .replace(FALLBACK, fallback)
    : template;
  if (node.includes("`") || cli.includes("`")) return text;
  return text.replace(fallback, `run \`${quoted(node)} ${quoted(cli)} ${start}\`, and if that is not found either, ${fallback}`);
}

export async function skillText(agent?: SkillAgent): Promise<string> {
  return renderSkill(await readFile(TEMPLATE, "utf8"), process.execPath, CLI, agent);
}

export function isOurs(text: string): boolean {
  return /^---\s*\nname:\s*recapp\s*\n/.test(text) && text.includes("recapp start");
}

export type InstallResult = "installed" | "updated" | "unchanged";

export class Refused extends Error {}

export class NotOurs extends Refused {}

async function guard(dir: string, templateDir: string): Promise<void> {
  const folder = await lstat(dir).catch(() => null);
  if (folder?.isSymbolicLink()) {
    throw new Refused(`${dir} is a link, so RECAPP leaves it alone: it may lead to RECAPP's own copy of the skill. Remove the link, then run the command again.`);
  }
  const file = await lstat(join(dir, "SKILL.md")).catch(() => null);
  if (file?.isSymbolicLink()) {
    throw new Refused(`${join(dir, "SKILL.md")} is a link, so RECAPP leaves it alone. Remove the link, then run the command again.`);
  }
  if (!folder) return;
  const [real, template] = await Promise.all([realpath(dir), realpath(templateDir).catch(() => templateDir)]);
  if (real === template) throw new Refused(`${dir} is RECAPP's own copy of the skill in its repository, so RECAPP leaves it alone`);
}

export async function installSkill(dir: string, text: string, templateDir = TEMPLATE_DIR): Promise<InstallResult> {
  await guard(dir, templateDir);
  const path = join(dir, "SKILL.md");
  const existing = await readFile(path, "utf8").catch(() => null);
  if (existing !== null && !isOurs(existing)) throw new NotOurs(`${path} is another skill, not RECAPP's, so it was left alone`);
  if (existing === text) return "unchanged";
  await mkdir(dir, { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, text);
  await rename(temporary, path);
  return existing === null ? "installed" : "updated";
}

export type UninstallResult = "removed" | "missing" | "kept-folder";

export async function uninstallSkill(dir: string, templateDir = TEMPLATE_DIR): Promise<UninstallResult> {
  await guard(dir, templateDir);
  const path = join(dir, "SKILL.md");
  const existing = await readFile(path, "utf8").catch(() => null);
  if (existing === null) return "missing";
  if (!isOurs(existing)) throw new NotOurs(`${path} is another skill, not RECAPP's, so it was left alone`);
  await rm(path);
  const rest = await readdir(dir).catch(() => []);
  if (rest.length > 0) return "kept-folder";
  await rmdir(dir).catch(() => {});
  return "removed";
}
