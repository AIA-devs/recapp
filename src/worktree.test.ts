import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { run, type Run } from "./pr.js";
import { samplePr } from "./forge/testing.js";
import type { PullRequest } from "./recap.js";
import { changedManifests, checkoutPullRequest, headRef } from "./worktree.js";

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "init.defaultBranch=main", ...args], { cwd, encoding: "utf8" }).trim();
}

function setup(): { origin: string; project: string; sha: string; root: string; main: string } {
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
  git(origin, "checkout", "-q", "main");
  writeFileSync(join(origin, "README.md"), "landed on main after the clone\n");
  git(origin, "add", ".");
  git(origin, "commit", "-qm", "readme");
  const main = git(origin, "rev-parse", "HEAD");
  mkdirSync(join(project, "node_modules", "dep"), { recursive: true });
  mkdirSync(join(project, "node_modules", "@acme"), { recursive: true });
  symlinkSync(join("..", "..", "packages", "lib"), join(project, "node_modules", "@acme", "lib"));
  mkdirSync(join(project, "web", "node_modules"), { recursive: true });
  mkdirSync(join(project, "apps", "site", "node_modules", "vite"), { recursive: true });
  writeFileSync(join(project, ".env"), "SECRET=1\n");
  writeFileSync(join(project, "web", ".env.local"), "PORT=1\n");
  return { origin, project, sha, root, main };
}

/** Fetches from the local origin instead of the forge: a pull or merge request's head ref is its branch green. */
function throughOrigin(origin: string, calls: string[][], beside: (cwd: string) => void = () => {}): Run {
  return async (bin, args, cwd, timeoutMs) => {
    calls.push(args);
    if (args[0] !== "fetch") return run(bin, args, cwd, timeoutMs);
    const spec = args.at(-1) ?? "";
    const [source = "", into] = spec.replace(/^\+/, "").split(":");
    const local = /^refs\/(?:pull\/\d+|merge-requests\/\d+)\/head$/.test(source) ? "refs/heads/green" : source;
    const done = await run(bin, ["fetch", "--quiet", "--no-tags", origin, into ? `+${local}:${into}` : local], cwd, timeoutMs);
    beside(cwd);
    return done;
  };
}

const pr = (sha: string, overrides: Partial<PullRequest> = {}): PullRequest => samplePr({ headSha: sha, ...overrides });

test("merges the pull request into a fresh fetch of its target branch, in a folder of its own, and links the dependencies in", async () => {
  const { origin, project, sha, root, main } = setup();
  const calls: string[][] = [];
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, calls));
  assert.equal(checkout.dir, folder);
  assert.equal(checkout.top, folder);
  assert.equal(checkout.reused, false);
  assert.equal(checkout.alreadyMerged, false);
  assert.equal(readFileSync(join(folder, "button.txt"), "utf8"), "green\n", "the pull request's change");
  assert.equal(readFileSync(join(folder, "README.md"), "utf8"), "landed on main after the clone\n", "what its target branch got since");
  assert.equal(git(folder, "rev-parse", "HEAD^1"), main);
  assert.equal(git(folder, "rev-parse", "HEAD^2"), sha);
  assert.equal(checkout.commit, git(folder, "rev-parse", "HEAD"));
  assert.equal(readFileSync(join(project, "button.txt"), "utf8"), "grey\n", "the person's own checkout is untouched");
  assert.equal(existsSync(join(project, "README.md")), false);
  assert.equal(git(project, "rev-parse", "--abbrev-ref", "HEAD"), "main");
  assert.ok(calls.some((args) => args[0] === "fetch" && args[3] === "origin" && args[4] === "+refs/pull/12/head:refs/recapp/recap-pr-12/head"), "the head is fetched from the project's remote by its number, into RECAPP's own ref");
  assert.ok(calls.some((args) => args[0] === "fetch" && args[3] === "origin" && args[4] === "+refs/heads/main:refs/recapp/recap-pr-12/base"), "the target branch is fetched fresh, into RECAPP's own ref");
  assert.equal(git(project, "for-each-ref", "refs/recapp"), "", "RECAPP's own refs are removed again");
  assert.deepEqual(checkout.linked.sort(), [".env", "node_modules", join("apps", "site", "node_modules"), join("web", "node_modules")].sort());
  assert.equal(checkout.warning, null);
  const another = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, calls));
  assert.equal(another.reused, true, "a folder that already holds this merge is used as it is");
  assert.equal(another.commit, checkout.commit);
});

test("a pull request that is merged already is taken at its merge commit", async () => {
  const { origin, project, sha, root } = setup();
  git(origin, "merge", "-q", "--no-ff", "-m", "Merge green", "green");
  const merge = git(origin, "rev-parse", "HEAD");
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha, { merged: true, state: "merged", mergeCommitSha: merge }), project, folder, throughOrigin(origin, []));
  assert.equal(checkout.alreadyMerged, true);
  assert.equal(checkout.commit, merge);
  assert.equal(git(folder, "rev-parse", "HEAD"), merge);
  assert.equal(readFileSync(join(folder, "button.txt"), "utf8"), "green\n");
  const again = await checkoutPullRequest(pr(sha, { merged: true, state: "merged", mergeCommitSha: merge }), project, folder, throughOrigin(origin, []));
  assert.equal(again.reused, true);
});

test("a pull request whose head is already in its target branch leaves the folder at that branch, and the folder is used again", async () => {
  const { origin, project, sha, root } = setup();
  git(origin, "merge", "-q", "--no-ff", "-m", "Merge green", "green");
  const main = git(origin, "rev-parse", "HEAD");
  const folder = join(root, "recap", "pr-12");
  const first = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, []));
  assert.equal(first.commit, main);
  const again = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, []));
  assert.equal(again.reused, true);
});

test("a pull request that conflicts with its target branch fails, naming the files, and leaves no folder", async () => {
  const { origin, project, sha, root } = setup();
  writeFileSync(join(origin, "button.txt"), "blue\n");
  writeFileSync(join(origin, "packages", "lib", "index.js"), "blue\n");
  git(origin, "commit", "-qam", "blue");
  const folder = join(root, "recap", "pr-12");
  await assert.rejects(
    checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, [])),
    /^Error: The pull request #12 does not merge into the latest main: it conflicts in button\.txt, packages\/lib\/index\.js\. Bring the main branch into it and resolve them, then start the recap again\.$/,
  );
  assert.equal(existsSync(folder), false);
  assert.equal(git(project, "worktree", "list").split("\n").length, 1);
});

test("a GitLab merge request is fetched by its merge request ref from the remote of its host and path", async () => {
  const { origin, project, sha, root } = setup();
  git(project, "remote", "set-url", "origin", "git@midgpt.ai:src/shop.git");
  const calls: string[][] = [];
  const mr = pr(sha, { forge: "gitlab", host: "midgpt.ai", project: "src/shop", number: 53, url: "https://midgpt.ai/src/shop/-/merge_requests/53" });
  const checkout = await checkoutPullRequest(mr, project, join(root, "recap", "pr-53"), throughOrigin(origin, calls));
  assert.ok(calls.some((args) => args[0] === "fetch" && args[4] === "+refs/merge-requests/53/head:refs/recapp/recap-pr-53/head"));
  assert.equal(readFileSync(join(checkout.dir, "button.txt"), "utf8"), "green\n");
  assert.equal(headRef(mr), "refs/merge-requests/53/head");
  assert.equal(headRef(pr(sha)), "refs/pull/12/head");
});

test("another fetch in the project at the same time cannot change which target branch the pull request is merged into", async () => {
  const { origin, project, sha, root, main } = setup();
  git(origin, "checkout", "-q", "-b", "other", "HEAD~1");
  git(origin, "checkout", "-q", "main");
  const folder = join(root, "recap", "pr-12");
  const checkout = await checkoutPullRequest(pr(sha), project, folder, throughOrigin(origin, [], (cwd) => git(cwd, "fetch", "--quiet", origin, "other")));
  assert.equal(git(folder, "rev-parse", "HEAD^1"), main, "the merge is on the target branch, not on what FETCH_HEAD says now");
  assert.notEqual(git(project, "rev-parse", "FETCH_HEAD"), main);
  assert.equal(checkout.commit, git(folder, "rev-parse", "HEAD"));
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
  const { origin, project, root } = setup();
  writeFileSync(join(origin, "web", "package.json"), '{"name":"web"}\n');
  git(origin, "checkout", "-q", "green");
  git(origin, "commit", "-qam", "web package");
  const moved = git(origin, "rev-parse", "HEAD");
  git(origin, "checkout", "-q", "main");
  const checkout = await checkoutPullRequest(pr(moved), project, join(root, "recap", "pr-12"), throughOrigin(origin, []));
  assert.match(checkout.warning ?? "", /changes web\/package\.json, so the dependencies linked in from the project folder may not match it/);
});

test("a pull request of another repository is refused", async () => {
  const { origin, project, sha, root } = setup();
  await assert.rejects(checkoutPullRequest(pr(sha, { project: "someone/shop", url: "https://github.com/someone/shop/pull/12" }), project, join(root, "recap", "pr-12"), throughOrigin(origin, [])), /is not of this project: none of its git remotes is github\.com\/someone\/shop/);
});

test("a commit that the fetch does not bring means the pull request moved on", async () => {
  const { origin, project, root } = setup();
  await assert.rejects(checkoutPullRequest(pr("f".repeat(40)), project, join(root, "recap", "pr-12"), throughOrigin(origin, [])), /The pull request #12 has moved on since RECAPP read it/);
});

test("a folder that git could not fill is removed again", async () => {
  const { origin, project, sha, root } = setup();
  const folder = join(root, "recap", "pr-12");
  const failing: Run = (bin, args, cwd, timeoutMs) => (args[0] === "worktree" && args[1] === "add" ? Promise.reject(new Error("killed")) : throughOrigin(origin, [])(bin, args, cwd, timeoutMs));
  await assert.rejects(checkoutPullRequest(pr(sha), project, folder, failing), /could not put the pull request #12 into a folder of its own: killed/);
  assert.equal(existsSync(folder), false);
});

test("a folder outside git is refused", async () => {
  const root = mkdtempSync(join(tmpdir(), "recapp-nogit-"));
  await assert.rejects(checkoutPullRequest(pr("f".repeat(40)), root, join(root, "pr"), run), /is not in a git repository/);
});

test("knows the files that pin dependencies", () => {
  assert.deepEqual(changedManifests(["src/a.ts", "web/package.json", "requirements-dev.txt", "go.sum", "docs/readme.md"]), ["web/package.json", "requirements-dev.txt", "go.sum"]);
});
