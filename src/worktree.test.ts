import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { run, type Run } from "./pr.js";
import type { PullRequest } from "./recap.js";
import { changedManifests, checkoutPullRequest } from "./worktree.js";

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "init.defaultBranch=main", ...args], { cwd, encoding: "utf8" }).trim();
}

/** A repository on GitHub, standing in as a local one: the project is a clone of it, checked out at main, and the pull request's branch is only on the remote. */
function setup(): { origin: string; project: string; sha: string; root: string } {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "recapp-worktree-")));
  const origin = join(root, "origin");
  mkdirSync(origin);
  git(origin, "init", "-q");
  writeFileSync(join(origin, ".gitignore"), "node_modules\n.env\n");
  writeFileSync(join(origin, "button.txt"), "grey\n");
  mkdirSync(join(origin, "web"));
  writeFileSync(join(origin, "web", "package.json"), "{}\n");
  git(origin, "add", ".");
  git(origin, "commit", "-qm", "first");
  git(root, "clone", "-q", origin, "project");
  const project = join(root, "project");
  git(origin, "checkout", "-qb", "green");
  writeFileSync(join(origin, "button.txt"), "green\n");
  git(origin, "commit", "-qam", "green");
  const sha = git(origin, "rev-parse", "HEAD");
  mkdirSync(join(project, "node_modules", "dep"), { recursive: true });
  mkdirSync(join(project, "web", "node_modules"), { recursive: true });
  writeFileSync(join(project, ".env"), "SECRET=1\n");
  return { origin, project, sha, root };
}

/** Fetches pull/N/head from GitHub by fetching the branch from the local stand-in. */
function throughOrigin(origin: string, calls: string[][]): Run {
  return (bin, args, cwd) => {
    calls.push(args);
    if (args[0] === "fetch") return run(bin, ["fetch", "--quiet", origin, "green"], cwd);
    return run(bin, args, cwd);
  };
}

const pr = (sha: string, files = ["button.txt"]): PullRequest => ({
  url: "https://github.com/acme/shop/pull/12",
  owner: "acme",
  repo: "shop",
  number: 12,
  title: "Green button",
  body: "",
  base: "main",
  head: "green",
  headSha: sha,
  files,
  diff: "",
  diffCut: false,
});

test("puts the pull request into a folder of its own, fetching it, and links the dependencies in", async () => {
  const { origin, project, sha, root } = setup();
  const calls: string[][] = [];
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, calls));
  assert.equal(checkout.dir, folder);
  assert.equal(checkout.reused, false);
  assert.equal(readFileSync(join(folder, "button.txt"), "utf8"), "green\n");
  assert.equal(readFileSync(join(project, "button.txt"), "utf8"), "grey\n", "the person's own checkout is untouched");
  assert.equal(git(project, "rev-parse", "--abbrev-ref", "HEAD"), "main");
  assert.ok(calls.some((args) => args[0] === "fetch" && args.includes("pull/12/head")), "the pull request is fetched from GitHub by its number");
  assert.deepEqual(checkout.linked.sort(), [".env", "node_modules", join("web", "node_modules")].sort());
  assert.ok(lstatSync(join(folder, "node_modules")).isSymbolicLink());
  assert.equal(checkout.warning, null);

  const again = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, calls));
  assert.equal(again.reused, true, "a folder already at the pull request's commit is used as it is");
});

test("starts from the same place inside the repository as the thread", async () => {
  const { origin, project, sha, root } = setup();
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha), join(project, "web"), folder, throughOrigin(origin, []));
  assert.equal(checkout.dir, join(folder, "web"));
  assert.ok(existsSync(join(checkout.dir, "package.json")));
});

test("says when the pull request changes the dependencies that were linked in", async () => {
  const { origin, project, sha, root } = setup();
  const checkout = await checkoutPullRequest(pr(sha, ["web/package.json"]), project, join(root, "recap", "pr-12"), throughOrigin(origin, []));
  assert.match(checkout.warning ?? "", /changes web\/package\.json, so the dependencies linked in from the project folder may not match it/);
});

test("a commit that the fetch does not bring means the pull request moved on", async () => {
  const { origin, project, root } = setup();
  await assert.rejects(checkoutPullRequest(pr("f".repeat(40)), project, join(root, "recap", "pr-12"), throughOrigin(origin, [])), /has moved on since RECAPP read it/);
});

test("a folder outside git is refused", async () => {
  const root = mkdtempSync(join(tmpdir(), "recapp-nogit-"));
  await assert.rejects(checkoutPullRequest(pr("f".repeat(40)), root, join(root, "pr"), run), /is not in a git repository/);
});

test("knows the files that pin dependencies", () => {
  assert.deepEqual(changedManifests(["src/a.ts", "web/package.json", "requirements-dev.txt", "go.sum", "docs/readme.md"]), ["web/package.json", "requirements-dev.txt", "go.sum"]);
});
