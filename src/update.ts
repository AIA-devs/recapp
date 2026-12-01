import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { installSkill, isOurs, Refused } from "./install.js";

/** The folder this copy of RECAPP runs from (dist), and the clone it was built in. */
export const DIST_DIR = dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = resolve(DIST_DIR, "..");

/** What `recapp update` runs in the clone, in order. */
export const UPDATE_STEPS: readonly (readonly [string, readonly string[]])[] = [
  ["git", ["pull", "--ff-only"]],
  ["npm", ["install", "--no-audit", "--no-fund"]],
  ["npm", ["run", "build"]],
];

const SKILLS_FILE = "skills.json";
const LEFT_OUT_FOLDERS = new Set(["e2e"]);
const LEFT_OUT_FILE = /(\.test\.js|\.map|[\\/]testing\.js)$/;

function builtFiles(dir: string, prefix = ""): string[] {
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  return entries.flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return LEFT_OUT_FOLDERS.has(relative) ? [] : builtFiles(join(dir, entry.name), relative);
    return entry.isFile() && !LEFT_OUT_FILE.test(relative) ? [relative] : [];
  });
}

/**
 * A fingerprint of the built code in `dist`: the same build gives the same id, any rebuild that changes a file gives
 * another. The RECAPP process reports the id it started with, so `recapp start` can tell that it runs an older build.
 */
export function buildId(dist = DIST_DIR): string | null {
  try {
    const files = builtFiles(dist);
    if (files.length === 0) return null;
    const hash = createHash("sha1");
    for (const file of files) hash.update(file).update("\0").update(readFileSync(join(dist, file))).update("\0");
    return hash.digest("hex").slice(0, 16);
  } catch (error) {
    console.error(`Could not read the built RECAPP in ${dist}:`, error instanceof Error ? error.message : error);
    return null;
  }
}

export interface Health {
  name?: string;
  version?: string;
  pid?: number;
  root?: string;
  build?: string | null;
  busy?: boolean;
}

/**
 * Whether the running RECAPP process runs an older build of this RECAPP folder, so the next start should replace it.
 * A process of another RECAPP folder is left alone. A process too old to report its build counts as an older build.
 */
export function isOlderBuild(health: Health, root: string, build: string | null): boolean {
  if (build === null) return false;
  if (health.root !== undefined && health.root !== root) return false;
  return health.build !== build;
}

function asDirs(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((dir): dir is string => typeof dir === "string" && dir.length > 0) : [];
}

/** The skill folders `recapp install` wrote to, as kept in RECAPP's home folder. */
export async function knownSkillDirs(home: string): Promise<string[]> {
  const raw = await readFile(join(home, SKILLS_FILE), "utf8").catch(() => null);
  if (raw === null) return [];
  try {
    return asDirs(JSON.parse(raw));
  } catch {
    console.error(`${join(home, SKILLS_FILE)} is not a list of folders, so it was ignored`);
    return [];
  }
}

async function saveSkillDirs(home: string, dirs: readonly string[]): Promise<void> {
  await mkdir(home, { recursive: true });
  const path = join(home, SKILLS_FILE);
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify([...dirs].sort(), null, 2)}\n`);
  await rename(temporary, path);
}

export async function rememberSkillDir(home: string, dir: string): Promise<void> {
  const known = await knownSkillDirs(home);
  if (!known.includes(dir)) await saveSkillDirs(home, [...known, dir]);
}

export async function forgetSkillDir(home: string, dir: string): Promise<void> {
  const known = await knownSkillDirs(home);
  if (known.includes(dir)) await saveSkillDirs(home, known.filter((known) => known !== dir));
}

export type RefreshResult = "updated" | "unchanged" | "missing" | "skipped";

export interface Refresh {
  dir: string;
  result: RefreshResult;
  reason?: string;
}

/** Brings an installed /recapp skill up to this RECAPP's text. Folders without RECAPP's skill are left alone. */
export async function refreshSkill(dir: string, text: string, templateDir?: string): Promise<Refresh> {
  const existing = await readFile(join(dir, "SKILL.md"), "utf8").catch(() => null);
  if (existing === null) return { dir, result: "missing" };
  if (!isOurs(existing)) return { dir, result: "skipped", reason: "it holds another skill" };
  try {
    const result = await installSkill(dir, text, templateDir);
    return { dir, result: result === "unchanged" ? "unchanged" : "updated" };
  } catch (error) {
    if (error instanceof Refused) return { dir, result: "skipped", reason: error.message };
    throw error;
  }
}

export async function refreshSkills(dirs: readonly string[], text: string, templateDir?: string): Promise<Refresh[]> {
  const unique = [...new Set(dirs.map((dir) => resolve(dir)))];
  const results: Refresh[] = [];
  for (const dir of unique) results.push(await refreshSkill(dir, text, templateDir));
  return results;
}
