import { mkdir, readdir, readFile, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const SKILL_NAME = "recapp";
const FALLBACK = "`npx recapp start`";
const TEMPLATE = fileURLToPath(new URL("../skills/recapp/SKILL.md", import.meta.url));
const CLI = fileURLToPath(new URL("./cli.js", import.meta.url));

export type Scope = "user" | "project";

export function skillDir(scope: Scope, configDir: string, project: string): string {
  return scope === "user" ? join(configDir, "skills", SKILL_NAME) : join(project, ".claude", "skills", SKILL_NAME);
}

function quoted(value: string): string {
  return /^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replace(/'/g, `'\\''`)}'`;
}

export function renderSkill(template: string, node = process.execPath, cli = CLI): string {
  return template.replace(FALLBACK, `\`${quoted(node)} ${quoted(cli)} start\``);
}

export async function skillText(): Promise<string> {
  return renderSkill(await readFile(TEMPLATE, "utf8"));
}

export function isOurs(text: string): boolean {
  return /^---\s*\nname:\s*recapp\s*\n/.test(text) && text.includes("recapp start");
}

export type InstallResult = "installed" | "updated" | "unchanged";

export class NotOurs extends Error {}

export async function installSkill(dir: string, text: string): Promise<InstallResult> {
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

export async function uninstallSkill(dir: string): Promise<UninstallResult> {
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
