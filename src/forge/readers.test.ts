import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { prLink } from "../pr.js";
import { githubToken } from "./github-token.js";
import { githubReader } from "./github.js";
import { gitlabReader, gitlabToken } from "./gitlab.js";
import { readers, readLink } from "./index.js";
import { BASE_SHA, fakeFetcher, HEAD_SHA, type Route } from "./testing.js";
import type { Token } from "./types.js";

const MR = "https://midgpt.ai/src/dex-periphery/-/merge_requests/53";
const MERGE_SHA = "0f0e32d35cd30f125da3eb06a5cc248538fc2936";
const TOKEN: Token = { value: "glpat-secret-value", from: "~/.gitlab-token" };

const mergeRequest = {
  iid: 53,
  title: "Index liquidity from pool events",
  description: "Pools are indexed from their events",
  source_branch: "feat/events",
  target_branch: "main",
  state: "merged",
  sha: HEAD_SHA,
  merge_commit_sha: MERGE_SHA,
  squash_commit_sha: null,
  changes_count: "110",
  diff_refs: { base_sha: BASE_SHA, head_sha: HEAD_SHA, start_sha: BASE_SHA },
};

function diffEntry(index: number): object {
  return { old_path: `f${index}.go`, new_path: `f${index}.go`, new_file: index === 0, renamed_file: false, deleted_file: false, diff: "@@ -1 +1,2 @@\n-old\n+new\n+more\n" };
}

const gitlab: Route = (url, headers) => {
  if (headers["private-token"] !== TOKEN.value) return { status: 401, body: `{"message":"401 Unauthorized","token":"${headers["private-token"] ?? ""}"}` };
  if (url.pathname === "/api/v4/projects/src%2Fdex-periphery/merge_requests/53") return { status: 200, body: JSON.stringify(mergeRequest) };
  if (url.pathname === "/api/v4/projects/src%2Fdex-periphery/merge_requests/53/diffs") {
    const page = Number(url.searchParams.get("page"));
    const all = Array.from({ length: 110 }, (_, index) => diffEntry(index));
    return { status: 200, body: JSON.stringify(all.slice((page - 1) * 100, page * 100)) };
  }
  if (url.pathname === "/api/v4/projects/src%2Fdex-periphery/repository/files/dex%2Fpool.go/raw") return { status: 200, body: `package dex // at ${url.searchParams.get("ref")}` };
  return null;
};

test("a GitLab merge request is read from the API of its own host, with the token as PRIVATE-TOKEN", async () => {
  const { fetcher, calls } = fakeFetcher(gitlab);
  const pr = await gitlabReader(prLink(MR)!, { fetcher, token: async () => TOKEN }).pullRequest();
  assert.equal(calls[0]?.url, "https://midgpt.ai/api/v4/projects/src%2Fdex-periphery/merge_requests/53");
  assert.equal(calls[0]?.headers["private-token"], TOKEN.value);
  assert.deepEqual(pr, {
    url: MR,
    forge: "gitlab",
    host: "midgpt.ai",
    project: "src/dex-periphery",
    number: 53,
    title: "Index liquidity from pool events",
    body: "Pools are indexed from their events",
    base: "main",
    head: "feat/events",
    headSha: HEAD_SHA,
    baseSha: BASE_SHA,
    state: "merged",
    merged: true,
    mergeCommitSha: MERGE_SHA,
    changedFiles: "110",
  });
});

test("a merged GitLab merge request without a merge commit takes its squash commit, and an open one has none", async () => {
  const squash = (state: string): Route => (url, headers) =>
    url.pathname.endsWith("/merge_requests/53") ? { status: 200, body: JSON.stringify({ ...mergeRequest, state, merge_commit_sha: null, squash_commit_sha: MERGE_SHA }) } : gitlab(url, headers);
  const merged = await gitlabReader(prLink(MR)!, { fetcher: fakeFetcher(squash("merged")).fetcher, token: async () => TOKEN }).pullRequest();
  assert.equal(merged.mergeCommitSha, MERGE_SHA);
  const open = await gitlabReader(prLink(MR)!, { fetcher: fakeFetcher(squash("opened")).fetcher, token: async () => TOKEN }).pullRequest();
  assert.deepEqual([open.merged, open.mergeCommitSha], [false, null]);
});

test("the files of a GitLab merge request are read page by page, with the lines added and removed counted", async () => {
  const { fetcher, calls } = fakeFetcher(gitlab);
  const files = await gitlabReader(prLink(MR)!, { fetcher, token: async () => TOKEN }).files();
  assert.equal(files.length, 110);
  assert.deepEqual(
    calls.map((call) => new URL(call.url).searchParams.get("page")),
    ["1", "2"],
  );
  assert.deepEqual(files[0], { path: "f0.go", oldPath: null, status: "added", additions: 2, deletions: 1, diff: "@@ -1 +1,2 @@\n-old\n+new\n+more\n", tooLarge: false });
});

test("a GitLab file is read at the base or the head commit, and a file that is not there is null", async () => {
  const reader = gitlabReader(prLink(MR)!, { fetcher: fakeFetcher(gitlab).fetcher, token: async () => TOKEN });
  const ref = { url: MR, forge: "gitlab" as const, host: "midgpt.ai", project: "src/dex-periphery", number: 53, baseSha: BASE_SHA, headSha: HEAD_SHA };
  assert.equal(await reader.fileAt("dex/pool.go", "base", ref), `package dex // at ${BASE_SHA}`);
  assert.equal(await reader.fileAt("dex/pool.go", "head", ref), `package dex // at ${HEAD_SHA}`);
  assert.equal(await reader.fileAt("missing.go", "head", ref), null);
});

test("GitLab's refusals say what to set, and never repeat what GitLab answered", async () => {
  const link = prLink(MR)!;
  const read = (token: Token | null, status?: number) =>
    readLink(link, () => gitlabReader(link, { fetcher: fakeFetcher(status ? () => ({ status, body: `{"echo":"${token?.value ?? ""}"}` }) : gitlab).fetcher, token: async () => token }));
  await assert.rejects(read(null), (error: Error) => {
    assert.equal(error.message, `RECAPP cannot read the merge request !53 ${MR}: GitLab answered 401. Set GITLAB_TOKEN or put a read token in ~/.gitlab-token.`);
    return true;
  });
  await assert.rejects(read({ value: "wrong", from: "GITLAB_TOKEN" }), /GitLab answered 401: it does not accept the token in GITLAB_TOKEN\. Set GITLAB_TOKEN or put a valid read token in ~\/\.gitlab-token\.$/);
  await assert.rejects(read(TOKEN, 403), /GitLab answered 403: the token in ~\/\.gitlab-token may not read this project\. Use a token with the read_api scope/);
  await assert.rejects(read(null, 404), /GitLab answered 404: the merge request does not exist, or its project is private\. Set GITLAB_TOKEN/);
  await assert.rejects(read(TOKEN, 404), /GitLab answered 404: the merge request does not exist, or the token in ~\/\.gitlab-token cannot see its project\.$/);
  await assert.rejects(read(TOKEN, 500), (error: Error) => !error.message.includes(TOKEN.value) && /GitLab answered 500\.$/.test(error.message));
  const offline = () => gitlabReader(link, { fetcher: async () => Promise.reject(new Error("getaddrinfo ENOTFOUND midgpt.ai")), token: async () => TOKEN });
  await assert.rejects(readLink(link, offline), /RECAPP cannot read the merge request !53 .*: GitLab at midgpt\.ai did not answer \(getaddrinfo ENOTFOUND midgpt\.ai\)\. Check the address and the network\.$/);
});

test("the GitLab token comes from GITLAB_TOKEN, else from ~/.gitlab-token, else there is none", async () => {
  const home = mkdtempSync(join(tmpdir(), "recapp-gitlab-home-"));
  assert.equal(await gitlabToken({}, home), null);
  writeFileSync(join(home, ".gitlab-token"), "  from-file\n");
  assert.deepEqual(await gitlabToken({}, home), { value: "from-file", from: "~/.gitlab-token" });
  assert.deepEqual(await gitlabToken({ GITLAB_TOKEN: "from-env" }, home), { value: "from-env", from: "GITLAB_TOKEN" });
});

const pull = {
  number: 12,
  title: "Green button",
  body: "Makes the button green",
  state: "closed",
  merged: true,
  merge_commit_sha: MERGE_SHA,
  changed_files: 2,
  base: { ref: "main", sha: BASE_SHA },
  head: { ref: "green", sha: HEAD_SHA },
};

const github: Route = (url) => {
  if (url.pathname === "/repos/acme/shop/pulls/12") return { status: 200, body: JSON.stringify(pull) };
  if (url.pathname === "/repos/acme/shop/pulls/12/files") {
    const page = Number(url.searchParams.get("page"));
    const all = Array.from({ length: 130 }, (_, index) => ({ filename: `f${index}.ts`, status: "modified", additions: 3, deletions: 1, patch: "@@\n+a\n" }));
    all[1] = { filename: "logo.png", status: "added", additions: 0, deletions: 0 } as never;
    return { status: 200, body: JSON.stringify(all.slice((page - 1) * 100, page * 100)) };
  }
  if (url.pathname === "/repos/acme/shop/contents/web/button.tsx") return { status: 200, body: `green at ${url.searchParams.get("ref")}` };
  return null;
};

test("a GitHub pull request is read with its commits, state and merge commit", async () => {
  const link = prLink("https://github.com/acme/shop/pull/12")!;
  const { fetcher, calls } = fakeFetcher(github);
  const reader = githubReader(link, { fetcher, token: async () => ({ value: "ghp_x", from: "GH_TOKEN" }) });
  const pr = await reader.pullRequest();
  assert.deepEqual([pr.baseSha, pr.headSha, pr.state, pr.merged, pr.mergeCommitSha, pr.changedFiles], [BASE_SHA, HEAD_SHA, "merged", true, MERGE_SHA, "2"]);
  assert.equal(calls[0]?.headers.authorization, "Bearer ghp_x");
  const files = await reader.files();
  assert.equal(files.length, 130);
  assert.deepEqual(files[1], { path: "logo.png", oldPath: null, status: "added", additions: 0, deletions: 0, diff: null, tooLarge: true });
  assert.equal(await reader.fileAt("web/button.tsx", "head", { ...pr }), `green at ${HEAD_SHA}`);
  assert.equal(calls.at(-1)?.headers.accept, "application/vnd.github.raw");
  assert.equal(await reader.fileAt("gone.ts", "base", { ...pr }), null);
});

test("an open GitHub pull request has no merge commit, even though GitHub names a test merge", async () => {
  const route: Route = (url, headers) => (url.pathname === "/repos/acme/shop/pulls/12" ? { status: 200, body: JSON.stringify({ ...pull, state: "open", merged: false }) } : github(url, headers));
  const pr = await githubReader(prLink("https://github.com/acme/shop/pull/12")!, { fetcher: fakeFetcher(route).fetcher, token: async () => null }).pullRequest();
  assert.deepEqual([pr.state, pr.merged, pr.mergeCommitSha], ["open", false, null]);
});

test("a token GitHub refuses is dropped, so a public pull request still reads, and refusals say what to set", async () => {
  const link = prLink("https://github.com/acme/shop/pull/12")!;
  const { fetcher, calls } = fakeFetcher((url, headers) => (headers.authorization ? { status: 401, body: "{}" } : github(url, headers)));
  const pr = await githubReader(link, { fetcher, token: async () => ({ value: "stale", from: "GH_TOKEN" }) }).pullRequest();
  assert.equal(pr.number, 12);
  assert.equal(calls[0]?.headers.authorization, "Bearer stale");
  assert.equal(calls[1]?.headers.authorization, undefined);
  const refusing = (status: number) => () => githubReader(link, { fetcher: fakeFetcher(() => ({ status, body: "{}" })).fetcher, token: async () => null });
  await assert.rejects(readLink(link, refusing(404)), /RECAPP cannot read the pull request #12 https:\/\/github\.com\/acme\/shop\/pull\/12: GitHub answered 404: the pull request does not exist, or its repository is private\. Set GH_TOKEN or GITHUB_TOKEN, or sign in with gh auth login\.$/);
  await assert.rejects(readLink(link, refusing(403)), /GitHub answered 403, most likely its limit for requests without a token/);
});

test("the GitHub token comes from GH_TOKEN, then GITHUB_TOKEN, then gh, else there is none", async () => {
  const gh = (out: string) => async () => out;
  assert.equal(await githubToken({ GH_TOKEN: "a", GITHUB_TOKEN: "b" }, "/", gh("c")), "a");
  assert.equal(await githubToken({ GITHUB_TOKEN: "b" }, "/", gh("c")), "b");
  assert.equal(await githubToken({}, "/", gh("c\n")), "c");
  assert.equal(await githubToken({}, "/", async () => Promise.reject(new Error("gh is not installed"))), null);
});

test("each link goes to the reader of its own forge", async () => {
  const { fetcher, calls } = fakeFetcher(() => ({ status: 200, body: JSON.stringify(mergeRequest) }));
  const readerFor = readers({ cwd: "/", env: { GITLAB_TOKEN: "t" }, fetcher });
  await readerFor(prLink(MR)!).pullRequest();
  assert.match(calls[0]?.url ?? "", /^https:\/\/midgpt\.ai\/api\/v4\//);
});
