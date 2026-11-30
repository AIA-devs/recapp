import { existsSync } from "node:fs";
import { lstat, mkdir, readdir, rm, symlink } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { run as defaultRun, type Run } from "./pr.js";
import type { PullRequest } from "./recap.js";

/** Folders and files a checkout needs to run but git does not hold, linked in from the project folder when the pull request's folder lacks them. */
const LINKED = ["node_modules", ".venv", "venv", "vendor", ".env", ".env.local", ".env.development", ".env.development.local"];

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
  /** Where the product starts from: the pull request's folder, at the same place inside the repository as the thread's folder. */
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

export function changedManifests(files: readonly string[]): string[] {
  return files.filter((file) => MANIFESTS.has(basename(file)) || /^requirements[\w.-]*\.txt$/.test(basename(file)));
}

function remoteFor(remotes: string, pr: PullRequest): string | null {
  const wanted = `github.com[:/]${pr.owner.replace(/\./g, "\\.")}/${pr.repo.replace(/\./g, "\\.")}(\\.git)?/?$`;
  for (const line of remotes.split("\n")) {
    const [name, url, kind] = line.trim().split(/\s+/);
    if (name && url && kind === "(fetch)" && new RegExp(wanted, "i").test(url)) return name;
  }
  return null;
}

async function hasCommit(git: (...args: string[]) => Promise<string>, sha: string): Promise<boolean> {
  return git("cat-file", "-e", `${sha}^{commit}`).then(
    () => true,
    () => false,
  );
}

/**
 * Puts the pull request's code into a folder of its own, a git worktree at the pull request's head, so the product can be started
 * from it without touching the person's own checkout. Dependencies and local settings files are linked in from the project folder.
 */
export async function checkoutPullRequest(pr: PullRequest, cwd: string, folder: string, runner: Run = defaultRun): Promise<Checkout> {
  const git = (...args: string[]) => runner("git", args, cwd);
  const top = (await git("rev-parse", "--show-toplevel").catch(() => "")).trim();
  if (top === "") throw new Error(`${cwd} is not in a git repository, so RECAPP cannot check out the pull request there`);
  const inside = relative(top, cwd);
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
      const remote = remoteFor(await git("remote", "-v").catch(() => ""), pr) ?? `https://github.com/${pr.owner}/${pr.repo}.git`;
      await git("fetch", "--quiet", remote, `pull/${pr.number}/head`).catch((error: unknown) => {
        throw new Error(`RECAPP could not fetch pull request #${pr.number}: ${error instanceof Error ? error.message : String(error)}`);
      });
      if (!(await hasCommit(git, pr.headSha))) {
        throw new Error(`Pull request #${pr.number} has moved on since RECAPP read it. Start the recap again to show its latest code.`);
      }
    }
    await mkdir(dirname(folder), { recursive: true });
    await git("worktree", "add", "--detach", folder, pr.headSha).catch((error: unknown) => {
      throw new Error(`RECAPP could not put pull request #${pr.number} into a folder of its own: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  const linked: string[] = [];
  const link = async (path: string) => {
    if (!(await present(join(top, path))) || (await present(join(folder, path)))) return;
    if (!(await present(dirname(join(folder, path))))) return;
    await symlink(join(top, path), join(folder, path));
    linked.push(path);
  };
  for (const name of LINKED) await link(name);
  const folders = await readdir(top, { withFileTypes: true }).catch(() => []);
  for (const entry of folders) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || LINKED.includes(entry.name)) continue;
    await link(join(entry.name, "node_modules"));
  }

  const manifests = changedManifests(pr.files);
  const warning =
    manifests.length > 0 && linked.length > 0
      ? `The pull request changes ${manifests.join(", ")}, so the dependencies linked in from the project folder may not match it`
      : null;
  return { dir, linked, reused, warning };
}
