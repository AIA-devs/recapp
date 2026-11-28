import { existsSync } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { gatherGitChanges, type GatherOptions } from "../context.js";
import type { WorkContext } from "../types.js";
import { exec, git, isRecord, packageRoot, readJson } from "../util.js";

export interface CaseChange {
  title: string;
  url: string;
  base: string;
  head: string;
  depth?: number;
}

export interface Case {
  name: string;
  kind: string;
  repo: string;
  change: CaseChange;
  asked: string;
  done: string;
  notes?: string;
  dir: string;
}

const SHA = /^[0-9a-f]{40}$/;
const NAME = /^[a-z][a-z0-9-]*$/;

export function casesRoot(): string {
  return join(packageRoot(), "cases");
}

export function checkoutsRoot(): string {
  return process.env.RECAPP_CASES_CACHE ?? join(homedir(), ".cache", "recapp-visuals-cases");
}

export function parseCase(raw: unknown, dir: string): Case {
  const where = join(dir, "case.json");
  if (!isRecord(raw)) throw new Error(`${where} must be a JSON object`);
  const problems: string[] = [];
  const text = (value: unknown, name: string): string => {
    if (typeof value !== "string" || value.trim() === "") {
      problems.push(`${name} must be a non-empty string`);
      return "";
    }
    return value;
  };
  const change = isRecord(raw.change) ? raw.change : {};
  const parsed: Case = {
    name: text(raw.name, "name"),
    kind: text(raw.kind, "kind"),
    repo: text(raw.repo, "repo"),
    change: { title: text(change.title, "change.title"), url: text(change.url, "change.url"), base: text(change.base, "change.base"), head: text(change.head, "change.head") },
    asked: text(raw.asked, "asked"),
    done: text(raw.done, "done"),
    dir,
  };
  if (typeof change.depth === "number") parsed.change.depth = change.depth;
  if (typeof raw.notes === "string") parsed.notes = raw.notes;
  if (parsed.name && !NAME.test(parsed.name)) problems.push("name must match ^[a-z][a-z0-9-]*$");
  if (parsed.change.base && !SHA.test(parsed.change.base)) problems.push("change.base must be a full 40-character commit hash");
  if (parsed.change.head && !SHA.test(parsed.change.head)) problems.push("change.head must be a full 40-character commit hash");
  if (problems.length > 0) throw new Error(`${where}: ${problems.join("; ")}`);
  return parsed;
}

export async function loadCase(nameOrDir: string): Promise<Case> {
  const dir = existsSync(join(nameOrDir, "case.json")) ? resolve(nameOrDir) : join(casesRoot(), nameOrDir);
  if (!existsSync(join(dir, "case.json"))) throw new Error(`No case "${nameOrDir}": ${join(dir, "case.json")} does not exist`);
  return parseCase(await readJson<unknown>(join(dir, "case.json")), dir);
}

export async function listCases(): Promise<string[]> {
  const entries = await readdir(casesRoot(), { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory() && existsSync(join(casesRoot(), entry.name, "case.json")))
    .map((entry) => entry.name)
    .sort();
}

async function hasCommit(dir: string, sha: string): Promise<boolean> {
  return (await exec("git", ["cat-file", "-e", `${sha}^{commit}`], { cwd: dir })).code === 0;
}

const checkoutQueue = new Map<string, Promise<unknown>>();

export function ensureCheckout(item: Case, root = checkoutsRoot(), log: (line: string) => void = () => {}): Promise<string> {
  const dir = join(root, item.name);
  const previous = checkoutQueue.get(dir) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(() => checkout(item, dir, log));
  checkoutQueue.set(dir, next);
  return next;
}

async function checkout(item: Case, dir: string, log: (line: string) => void): Promise<string> {
  await mkdir(dir, { recursive: true });
  if (!existsSync(join(dir, ".git"))) {
    await git(dir, ["init", "--quiet"]);
    await git(dir, ["remote", "add", "origin", item.repo]);
  }
  if (!(await hasCommit(dir, item.change.head))) {
    log(`${item.name}: fetching ${item.change.head.slice(0, 10)} from ${item.repo}`);
    await git(dir, ["fetch", "--quiet", "--no-tags", `--depth=${item.change.depth ?? 2}`, "origin", item.change.head]);
  }
  if (!(await hasCommit(dir, item.change.base))) {
    log(`${item.name}: fetching ${item.change.base.slice(0, 10)}`);
    await git(dir, ["fetch", "--quiet", "--no-tags", "--depth=1", "origin", item.change.base]);
  }
  const current = (await exec("git", ["rev-parse", "HEAD"], { cwd: dir })).stdout.trim();
  if (current !== item.change.head) await git(dir, ["checkout", "--quiet", "--force", "--detach", item.change.head]);
  await git(dir, ["clean", "--quiet", "-fdx"]);
  return dir;
}

export async function caseContext(item: Case, checkout: string, options: GatherOptions = {}): Promise<WorkContext> {
  const changes = await gatherGitChanges(checkout, item.change.base, item.change.head, options);
  const context: WorkContext = {
    asked: item.asked,
    done: item.done,
    repo: { root: checkout, url: item.repo, base: item.change.base, head: item.change.head, change: `${item.change.title} (${item.change.url})` },
    ...changes,
  };
  if (item.notes) context.notes = item.notes;
  return context;
}

export async function cacheSize(root = checkoutsRoot()): Promise<number> {
  if (!existsSync(root)) return 0;
  const result = await exec("du", ["-sk", root]);
  return Number(result.stdout.split(/\s/)[0] ?? 0) * 1024;
}
