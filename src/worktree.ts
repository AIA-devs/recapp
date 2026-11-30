import { existsSync } from "node:fs";
import { lstat, mkdir, readdir, readlink, realpath, rm, symlink } from "node:fs/promises";
import { basename, dirname, join, relative, sep } from "node:path";
import { projectRemote, run as defaultRun, type Run } from "./pr.js";
import type { PullRequest } from "./recap.js";

const ENV_FILES = [".env", ".env.local", ".env.development", ".env.development.local"];
const GIT_TIMEOUT_MS = 10 * 60 * 1000;
const MODULE_DEPTH = 3;
const MAX_FOLDERS = 2000;

const MANIFESTS = new Set([
  "package.json",
  "package-lock.json",
  "npm-shrinkwrap.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lockb",
  "requirements.txt",
  "pyproject.toml",
  "poetry.lock",
  "uv.lock",
  "Pipfile.lock",
  "Gemfile.lock",
  "go.sum",
  "Cargo.lock",
  "composer.lock",
]);

export interface Checkout {
  dir: string;
  linked: string[];
  reused: boolean;
  warning: string | null;
}

async function present(path: string): Promise<boolean> {
  return lstat(path).then(
    () => true,
    () => false,
  );
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function changedManifests(files: readonly string[]): string[] {
  return files.filter((file) => MANIFESTS.has(basename(file)) || /^requirements[\w.-]*\.txt$/.test(basename(file)));
}

async function hasCommit(git: (...args: string[]) => Promise<string>, sha: string): Promise<boolean> {
  return git("cat-file", "-e", `${sha}^{commit}`).then(
    () => true,
    () => false,
  );
}

async function moduleFolders(top: string): Promise<string[]> {
  const found: string[] = [];
  let seen = 0;
  const walk = async (path: string, depth: number): Promise<void> => {
    if (seen >= MAX_FOLDERS) return;
    seen += 1;
    const entries = await readdir(join(top, path), { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (entry.name === "node_modules" && (entry.isDirectory() || entry.isSymbolicLink())) found.push(join(path, entry.name));
      else if (!entry.isDirectory()) continue;
      else if (!entry.name.startsWith(".") && depth < MODULE_DEPTH) await walk(join(path, entry.name), depth + 1);
    }
  };
  await walk("", 0);
  return found;
}

async function mirrorModules(from: string, to: string): Promise<void> {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const source = join(from, entry.name);
    const target = join(to, entry.name);
    if (await present(target)) continue;
    if (entry.isSymbolicLink()) await symlink(await readlink(source), target);
    else if (entry.isDirectory() && entry.name.startsWith("@")) await mirrorModules(source, target);
    else await symlink(source, target);
  }
}

function between(inside: string): string[] {
  const parts = inside === "" ? [] : inside.split(sep);
  return parts.reduce<string[]>((paths, part) => [...paths, join(paths.at(-1) ?? "", part)], [""]);
}

export async function checkoutPullRequest(pr: PullRequest, cwd: string, folder: string, runner: Run = defaultRun): Promise<Checkout> {
  const git = (...args: string[]) => runner("git", args, cwd);
  const slowGit = (...args: string[]) => runner("git", args, cwd, GIT_TIMEOUT_MS);
  const top = (await git("rev-parse", "--show-toplevel").catch(() => "")).trim();
  if (top === "") throw new Error(`${cwd} is not in a git repository, so RECAPP cannot check out the pull request there`);
  const inside = relative(await realpath(top), await realpath(cwd));
  if (inside.startsWith("..")) throw new Error(`RECAPP could not tell where ${cwd} is inside its repository ${top}`);
  const dir = inside === "" ? folder : join(folder, inside);

  let reused = false;
  if (existsSync(folder)) {
    const head = (await runner("git", ["rev-parse", "HEAD"], folder).catch(() => "")).trim();
    if (head === pr.headSha) reused = true;
    else {
      await git("worktree", "remove", "--force", folder).catch(() => undefined);
      await rm(folder, { recursive: true, force: true });
      await git("worktree", "prune").catch(() => undefined);
    }
  }

  if (!reused) {
    if (!(await hasCommit(git, pr.headSha))) {
      const remote = await projectRemote(pr, cwd, runner);
      await slowGit("fetch", "--quiet", remote, `pull/${pr.number}/head`).catch((error: unknown) => {
        throw new Error(`RECAPP could not fetch pull request #${pr.number} from ${remote}: ${messageOf(error)}`);
      });
      if (!(await hasCommit(git, pr.headSha))) {
        throw new Error(`Pull request #${pr.number} has moved on since RECAPP read it. Start the recap again to show its latest code.`);
      }
    }
    await mkdir(dirname(folder), { recursive: true });
    await slowGit("worktree", "add", "--detach", folder, pr.headSha).catch(async (error: unknown) => {
      await git("worktree", "remove", "--force", folder).catch(() => undefined);
      await rm(folder, { recursive: true, force: true });
      await git("worktree", "prune").catch(() => undefined);
      throw new Error(`RECAPP could not put pull request #${pr.number} into a folder of its own: ${messageOf(error)}`);
    });
  }

  const linked: string[] = [];
  for (const modules of await moduleFolders(top)) {
    if (await present(join(folder, modules))) continue;
    if (!(await present(dirname(join(folder, modules))))) continue;
    await mirrorModules(join(top, modules), join(folder, modules));
    linked.push(modules);
  }
  for (const path of between(inside)) {
    for (const name of ENV_FILES) {
      const file = join(path, name);
      if (!(await present(join(top, file))) || (await present(join(folder, file))) || !(await present(join(folder, path)))) continue;
      await symlink(join(top, file), join(folder, file));
      linked.push(file);
    }
  }

  const manifests = changedManifests(pr.files);
  const warning =
    manifests.length > 0 && linked.some((path) => basename(path) === "node_modules")
      ? `The pull request changes ${manifests.join(", ")}, so the dependencies linked in from the project folder may not match it`
      : null;
  return { dir, linked, reused, warning };
}
