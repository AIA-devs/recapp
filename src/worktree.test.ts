import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { run, type Run } from "./pr.js";
import type { PullRequest } from "./recap.js";
import { changedManifests, checkoutPullRequest } from "./worktree.js";

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "init.defaultBranch=main", ...args], { cwd, encoding: "utf8" }).trim();
}

function setup(): { origin: string; project: string; sha: string; root: string } {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "recapp-worktree-")));
  const origin = join(root, "origin");
  mkdirSync(join(origin, "web"), { recursive: true });
  mkdirSync(join(origin, "apps", "site"), { recursive: true });
  mkdirSync(join(origin, "packages", "lib"), { recursive: true });
  git(origin, "init", "-q");
  writeFileSync(join(origin, ".gitignore"), "node_modules\n.env*\n");
  writeFileSync(join(origin, "button.txt"), "grey\n");
  writeFileSync(join(origin, "web", "package.json"), "{}\n");
  writeFileSync(join(origin, "apps", "site", "package.json"), "{}\n");
  writeFileSync(join(origin, "packages", "lib", "index.js"), "grey\n");
  git(origin, "add", ".");
  git(origin, "commit", "-qm", "first");
  git(root, "clone", "-q", origin, "project");
  const project = join(root, "project");
  git(project, "remote", "set-url", "origin", "git@github.com:acme/shop.git");
  git(origin, "checkout", "-qb", "green");
  writeFileSync(join(origin, "button.txt"), "green\n");
  writeFileSync(join(origin, "packages", "lib", "index.js"), "green\n");
  git(origin, "commit", "-qam", "green");
  const sha = git(origin, "rev-parse", "HEAD");
  mkdirSync(join(project, "node_modules", "dep"), { recursive: true });
  mkdirSync(join(project, "node_modules", "@acme"), { recursive: true });
  symlinkSync(join("..", "..", "packages", "lib"), join(project, "node_modules", "@acme", "lib"));
  mkdirSync(join(project, "web", "node_modules"), { recursive: true });
  mkdirSync(join(project, "apps", "site", "node_modules", "vite"), { recursive: true });
  writeFileSync(join(project, ".env"), "SECRET=1\n");
  writeFileSync(join(project, "web", ".env.local"), "PORT=1\n");
  return { origin, project, sha, root };
}

function throughOrigin(origin: string, calls: string[][]): Run {
  return (bin, args, cwd, timeoutMs) => {
    calls.push(args);
    if (args[0] === "fetch") return run(bin, ["fetch", "--quiet", origin, "green"], cwd, timeoutMs);
    return run(bin, args, cwd, timeoutMs);
  };
}

const pr = (sha: string, files = ["button.txt"], owner = "acme"): PullRequest => ({
  url: `https://github.com/${owner}/shop/pull/12`,
  owner,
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

test("puts the pull request into a folder of its own, fetching it from the project's remote, and links the dependencies in", async () => {
  const { origin, project, sha, root } = setup();
  const calls: string[][] = [];
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, calls));
  assert.equal(checkout.dir, folder);
  assert.equal(checkout.reused, false);
  assert.equal(readFileSync(join(folder, "button.txt"), "utf8"), "green\n");
  assert.equal(readFileSync(join(project, "button.txt"), "utf8"), "grey\n", "the person's own checkout is untouched");
  assert.equal(git(project, "rev-parse", "--abbrev-ref", "HEAD"), "main");
  assert.ok(calls.some((args) => args[0] === "fetch" && args[2] === "origin" && args[3] === "pull/12/head"), "the pull request is fetched from the project's remote by its number");
  assert.deepEqual(checkout.linked.sort(), [".env", "node_modules", join("apps", "site", "node_modules"), join("web", "node_modules")].sort());
  assert.equal(checkout.warning, null);
  const another = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, calls));
  assert.equal(another.reused, true, "a folder already at the pull request's commit is used as it is");
});

test("dependencies are linked one by one, so workspace packages resolve to the pull request's code and the project's folder is not written through", async () => {
  const { origin, project, sha, root } = setup();
  const folder = join(root, "recap", "pr-12");
  await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, []));
  assert.ok(!lstatSync(join(folder, "node_modules")).isSymbolicLink(), "node_modules is a folder of the pull request's own");
  assert.ok(lstatSync(join(folder, "node_modules", "dep")).isSymbolicLink());
  assert.equal(realpathSync(join(folder, "node_modules", "dep")), join(project, "node_modules", "dep"));
  assert.equal(readFileSync(join(folder, "node_modules", "@acme", "lib", "index.js"), "utf8"), "green\n", "a workspace package is the pull request's");
  assert.ok(existsSync(join(folder, "apps", "site", "node_modules", "vite")));
});

test("starts from the same place inside the repository as the thread, with that folder's settings", async () => {
  const { origin, project, sha, root } = setup();
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha), join(project, "web"), folder, throughOrigin(origin, []));
  assert.equal(checkout.dir, join(folder, "web"));
  assert.ok(existsSync(join(checkout.dir, "package.json")));
  assert.equal(readFileSync(join(checkout.dir, ".env.local"), "utf8"), "PORT=1\n");
  assert.ok(checkout.linked.includes(join("web", ".env.local")));
});

test("a node_modules that is itself a link is linked in too", async () => {
  const { origin, project, sha, root } = setup();
  const elsewhere = join(root, "elsewhere");
  mkdirSync(join(elsewhere, "react"), { recursive: true });
  execFileSync("rm", ["-r", join(project, "web", "node_modules")]);
  symlinkSync(elsewhere, join(project, "web", "node_modules"));
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, []));
  assert.ok(checkout.linked.includes(join("web", "node_modules")));
  assert.equal(realpathSync(join(folder, "web", "node_modules", "react")), join(elsewhere, "react"));
});

test("a project folder reached through a link still starts inside the pull request's folder", async () => {
  const { origin, project, sha, root } = setup();
  const via = join(root, "via");
  symlinkSync(project, via);
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha), join(via, "web"), folder, throughOrigin(origin, []));
  assert.equal(checkout.dir, join(folder, "web"));
});

test("says when the pull request changes the dependencies that were linked in", async () => {
  const { origin, project, sha, root } = setup();
  const checkout = await checkoutPullRequest(pr(sha, ["web/package.json"]), project, join(root, "recap", "pr-12"), throughOrigin(origin, []));
  assert.match(checkout.warning ?? "", /changes web\/package\.json, so the dependencies linked in from the project folder may not match it/);
});

test("a pull request of another repository is refused", async () => {
  const { origin, project, sha, root } = setup();
  await assert.rejects(checkoutPullRequest(pr(sha, [], "someone"), project, join(root, "recap", "pr-12"), throughOrigin(origin, [])), /is not of this project: none of its git remotes is github\.com\/someone\/shop/);
});

test("a commit that the fetch does not bring means the pull request moved on", async () => {
  const { origin, project, root } = setup();
  await assert.rejects(checkoutPullRequest(pr("f".repeat(40)), project, join(root, "recap", "pr-12"), throughOrigin(origin, [])), /has moved on since RECAPP read it/);
});

test("a folder that git could not fill is removed again", async () => {
  const { origin, project, sha, root } = setup();
  const folder = join(root, "recap", "pr-12");
  const failing: Run = (bin, args, cwd, timeoutMs) => (args[0] === "worktree" && args[1] === "add" ? Promise.reject(new Error("killed")) : throughOrigin(origin, [])(bin, args, cwd, timeoutMs));
  await assert.rejects(checkoutPullRequest(pr(sha), project, folder, failing), /could not put pull request #12 into a folder of its own: killed/);
  assert.equal(existsSync(folder), false);
});

test("a folder outside git is refused", async () => {
  const root = mkdtempSync(join(tmpdir(), "recapp-nogit-"));
  await assert.rejects(checkoutPullRequest(pr("f".repeat(40)), root, join(root, "pr"), run), /is not in a git repository/);
});

test("knows the files that pin dependencies", () => {
  assert.deepEqual(changedManifests(["src/a.ts", "web/package.json", "requirements-dev.txt", "go.sum", "docs/readme.md"]), ["web/package.json", "requirements-dev.txt", "go.sum"]);
});
