import { existsSync } from "node:fs";
import { lstat, mkdir, readdir, readlink, realpath, rm, symlink } from "node:fs/promises";
import { basename, dirname, join, relative, sep } from "node:path";
import { linkName, projectRemote, run as defaultRun, type Run } from "./pr.js";
import { normalPullRequest, type PullRequest } from "./recap.js";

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
  top: string;
  commit: string;
  alreadyMerged: boolean;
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

const MERGE_FLAGS = ["-c", "user.name=RECAPP", "-c", "user.email=recapp@localhost", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"];

type Git = (...args: string[]) => Promise<string>;

export function headRef(pr: Pick<PullRequest, "forge" | "number">): string {
  return pr.forge === "gitlab" ? `refs/merge-requests/${pr.number}/head` : `refs/pull/${pr.number}/head`;
}

/** RECAPP's own refs for one recap's pull request, so a fetch running beside it in the project, which moves FETCH_HEAD, cannot mix them up. */
export function ownRefs(folder: string): { base: string; head: string } {
  const key = `${basename(dirname(folder))}-${basename(folder)}`.replace(/[^\w-]/g, "_");
  return { base: `refs/recapp/${key}/base`, head: `refs/recapp/${key}/head` };
}

async function removeFolder(git: Git, folder: string): Promise<void> {
  await git("worktree", "remove", "--force", folder).catch(() => undefined);
  await rm(folder, { recursive: true, force: true });
  await git("worktree", "prune").catch(() => undefined);
}

async function fetchInto(slowGit: Git, remote: string, ref: string, what: string, into: string | null = null): Promise<void> {
  await slowGit("fetch", "--quiet", "--no-tags", remote, into === null ? ref : `+${ref}:${into}`).catch((error: unknown) => {
    throw new Error(`RECAPP could not fetch ${what} from ${remote}: ${messageOf(error)}`);
  });
}

interface Target {
  commit: string;
  base: string | null;
  head: string | null;
}

/** The commit the folder is to hold: the pull request's merge commit once it is merged, else a fresh merge of its head into its target branch. */
async function targetOf(pr: PullRequest, git: Git, slowGit: Git, remote: string, refs: { base: string; head: string }): Promise<Target> {
  const name = linkName(pr);
  if (!(await hasCommit(git, pr.headSha))) {
    await fetchInto(slowGit, remote, headRef(pr), name, refs.head);
    if (!(await hasCommit(git, pr.headSha))) throw new Error(`The ${name} has moved on since RECAPP read it. Start the recap again to show its latest code.`);
  }
  if (pr.merged) {
    const commit = pr.mergeCommitSha ?? pr.headSha;
    if (!(await hasCommit(git, commit))) await fetchInto(slowGit, remote, `refs/heads/${pr.base}`, `its target branch ${pr.base}`, refs.base);
    if (!(await hasCommit(git, commit))) await fetchInto(slowGit, remote, commit, `the merge commit of the ${name}`);
    if (!(await hasCommit(git, commit))) throw new Error(`RECAPP could not find the merge commit ${commit} of the ${name} in ${remote}`);
    return { commit, base: null, head: null };
  }
  await fetchInto(slowGit, remote, `refs/heads/${pr.base}`, `the target branch ${pr.base} of the ${name}`, refs.base);
  const base = (await git("rev-parse", "--verify", `${refs.base}^{commit}`)).trim();
  return { commit: "", base, head: pr.headSha };
}

async function holds(folder: string, target: Target, runner: Run): Promise<boolean> {
  if (!existsSync(folder)) return false;
  const at = (ref: string) => runner("git", ["rev-parse", "--verify", "--quiet", ref], folder).then((out) => out.trim(), () => "");
  if (target.base === null) return (await at("HEAD")) === target.commit;
  if ((await at("HEAD^1")) === target.base && (await at("HEAD^2")) === target.head) return true;
  const inBase = await runner("git", ["merge-base", "--is-ancestor", target.head ?? "", target.base], folder).then(
    () => true,
    () => false,
  );
  return inBase && (await at("HEAD")) === target.base;
}

async function conflicts(folder: string, runner: Run): Promise<string[]> {
  const listed = await runner("git", ["diff", "--name-only", "--diff-filter=U"], folder).catch(() => "");
  return listed.split("\n").map((line) => line.trim()).filter((line) => line !== "");
}

async function merge(pr: PullRequest, target: Target, folder: string, runner: Run): Promise<void> {
  const message = `RECAPP: merge ${linkName(pr)} (${pr.head}) into ${pr.base}`;
  const merged = await runner("git", [...MERGE_FLAGS, "merge", "--no-ff", "--no-edit", "-m", message, target.head ?? ""], folder, GIT_TIMEOUT_MS).then(
    () => null,
    (error: unknown) => error,
  );
  if (merged === null) return;
  const files = await conflicts(folder, runner);
  if (files.length > 0) {
    throw new Error(
      `The ${linkName(pr)} does not merge into the latest ${pr.base}: it conflicts in ${files.join(", ")}. Bring the ${pr.base} branch into it and resolve them, then start the recap again.`,
    );
  }
  throw new Error(`RECAPP could not merge the ${linkName(pr)} into the latest ${pr.base}: ${messageOf(merged)}`);
}

/** The files the pull request changes, from its own commits, else from what the merge in the folder brought. */
async function changedFiles(pr: PullRequest, git: Git, folder: string, runner: Run): Promise<string[]> {
  const listed = await git("diff", "--name-only", `${pr.baseSha}...${pr.headSha}`).catch(() => runner("git", ["diff", "--name-only", "HEAD^1", "HEAD"], folder).catch(() => ""));
  return listed.split("\n").map((line) => line.trim()).filter((line) => line !== "");
}

/**
 * Puts the pull request after run into a folder of its own, a git worktree of the project: its merge commit when it is merged,
 * else its head merged into a fresh fetch of its target branch. The project's dependencies and settings are linked in.
 */
export async function checkoutPullRequest(given: PullRequest, cwd: string, folder: string, runner: Run = defaultRun): Promise<Checkout> {
  const pr = normalPullRequest(given);
  const git: Git = (...args) => runner("git", args, cwd);
  const slowGit: Git = (...args) => runner("git", args, cwd, GIT_TIMEOUT_MS);
  const top = (await git("rev-parse", "--show-toplevel").catch(() => "")).trim();
  if (top === "") throw new Error(`${cwd} is not in a git repository, so RECAPP cannot check out the ${linkName(pr)} there`);
  const inside = relative(await realpath(top), await realpath(cwd));
  if (inside.startsWith("..")) throw new Error(`RECAPP could not tell where ${cwd} is inside its repository ${top}`);
  const dir = inside === "" ? folder : join(folder, inside);
  const remote = await projectRemote(pr, cwd, runner);
  const refs = ownRefs(folder);
  try {
    return await placed(pr, { git, slowGit, runner, remote, refs, folder, top, inside, dir });
  } finally {
    for (const ref of [refs.base, refs.head]) await git("update-ref", "-d", ref).catch(() => undefined);
  }
}

interface Placing {
  git: Git;
  slowGit: Git;
  runner: Run;
  remote: string;
  refs: { base: string; head: string };
  folder: string;
  top: string;
  inside: string;
  dir: string;
}

async function placed(pr: PullRequest, { git, slowGit, runner, remote, refs, folder, top, inside, dir }: Placing): Promise<Checkout> {
  const target = await targetOf(pr, git, slowGit, remote, refs);

  const reused = await holds(folder, target, runner);
  if (!reused) {
    if (existsSync(folder)) await removeFolder(git, folder);
    await mkdir(dirname(folder), { recursive: true });
    await slowGit("worktree", "add", "--detach", folder, target.base ?? target.commit).catch(async (error: unknown) => {
      await removeFolder(git, folder);
      throw new Error(`RECAPP could not put the ${linkName(pr)} into a folder of its own: ${messageOf(error)}`);
    });
    if (target.base !== null) await merge(pr, target, folder, runner).catch(async (error: unknown) => {
      await removeFolder(git, folder);
      throw error;
    });
  }
  const commit = (await runner("git", ["rev-parse", "HEAD"], folder)).trim();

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

  const manifests = changedManifests(await changedFiles(pr, git, folder, runner));
  const warning =
    manifests.length > 0 && linked.some((path) => basename(path) === "node_modules")
      ? `The ${linkName(pr)} changes ${manifests.join(", ")}, so the dependencies linked in from the project folder may not match it`
      : null;
  return { dir, top: folder, commit, alreadyMerged: pr.merged, linked, reused, warning };
}
