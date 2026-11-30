import assert from "node:assert/strict";
import { test } from "node:test";
import { focusScope, focusScopeFrom, githubToken, MAX_DIFF_CHARACTERS, MAX_FILES, prLink, readPullRequest, type Fetcher, type Github, type GithubResponse } from "./pr.js";
import { scopeLabel, type PullRequest } from "./recap.js";

const SHA = "0123456789abcdef0123456789abcdef01234567";

interface Call {
  url: string;
  headers: Record<string, string>;
}

function api(options: { diff?: string; diffStatus?: number; status?: number; token?: string | null; files?: number } = {}): { api: Github; calls: Call[] } {
  const calls: Call[] = [];
  const answer = (status: number, body: string): GithubResponse => ({ ok: status < 300, status, text: async () => body });
  const fetcher: Fetcher = async (url, init) => {
    calls.push({ url, headers: init.headers });
    if (options.status) return answer(options.status, "{}");
    if (url.includes("/files")) {
      const page = Number(new URL(url).searchParams.get("page"));
      const total = options.files ?? 2;
      const names = total === 2 ? ["web/button.tsx", "package.json"] : Array.from({ length: total }, (_, index) => `f${index}.ts`);
      return answer(200, JSON.stringify(names.slice((page - 1) * 100, page * 100).map((filename) => ({ filename }))));
    }
    if (init.headers.accept === "application/vnd.github.diff") return answer(options.diffStatus ?? 200, options.diff ?? "diff --git a/x b/x\n+one\n");
    return answer(200, JSON.stringify({ number: 12, title: "Green button", body: "Makes the button green", base: { ref: "main" }, head: { ref: "green", sha: SHA } }));
  };
  return { api: { fetcher, token: async () => (options.token === undefined ? null : options.token) }, calls };
}

export function samplePr(overrides: Partial<PullRequest> = {}): PullRequest {
  return {
    url: "https://github.com/acme/shop/pull/12",
    owner: "acme",
    repo: "shop",
    number: 12,
    title: "Green button",
    body: "",
    base: "main",
    head: "green",
    headSha: SHA,
    files: ["web/button.tsx"],
    diff: "+green",
    diffCut: false,
    ...overrides,
  };
}

test("finds a pull request link anywhere in what the person wrote", () => {
  assert.deepEqual(prLink("make a recap for https://github.com/acme/shop/pull/12/files please"), {
    url: "https://github.com/acme/shop/pull/12",
    owner: "acme",
    repo: "shop",
    number: 12,
  });
  assert.equal(prLink("only the microphone popover"), null);
  assert.equal(prLink("https://github.com/acme/shop/issues/12"), null);
});

test("nothing after /recapp means the whole thread", async () => {
  assert.equal(await focusScope("", api().api), null);
  assert.equal(await focusScope("   \n ", api().api), null);
});

test("words without a link narrow the recap and read no pull request", async () => {
  const { api: github, calls } = api();
  assert.deepEqual(await focusScope(" only the microphone popover ", github), { kind: "focus", text: "only the microphone popover", pr: null });
  assert.equal(calls.length, 0);
});

test("a link reads the pull request from GitHub: its fields, files and diff, with no token for a public repository", async () => {
  const { api: github, calls } = api();
  const scope = await focusScope("https://github.com/acme/shop/pull/12 make a recap for this PR", github);
  const pr = scope?.kind === "focus" ? scope.pr : null;
  assert.equal(pr?.number, 12);
  assert.equal(pr?.title, "Green button");
  assert.equal(pr?.base, "main");
  assert.equal(pr?.head, "green");
  assert.equal(pr?.headSha, SHA);
  assert.deepEqual(pr?.files, ["web/button.tsx", "package.json"]);
  assert.equal(pr?.diff, "diff --git a/x b/x\n+one\n");
  assert.equal(pr?.diffCut, false);
  assert.deepEqual(
    calls.map((call) => call.url),
    [
      "https://api.github.com/repos/acme/shop/pulls/12",
      "https://api.github.com/repos/acme/shop/pulls/12/files?per_page=100&page=1",
      "https://api.github.com/repos/acme/shop/pulls/12",
    ],
  );
  assert.ok(calls.every((call) => call.headers.authorization === undefined));
});

test("a token is sent when there is one", async () => {
  const { api: github, calls } = api({ token: "secret" });
  await readPullRequest(prLink("https://github.com/acme/shop/pull/12")!, github);
  assert.ok(calls.every((call) => call.headers.authorization === "Bearer secret"));
});

test("the token comes from GH_TOKEN, then GITHUB_TOKEN, then gh, else there is none", async () => {
  const gh = async () => "from-gh\n";
  const none = async () => {
    throw new Error("gh is not installed");
  };
  assert.equal(await githubToken({ GH_TOKEN: "a", GITHUB_TOKEN: "b" }, "/p", gh), "a");
  assert.equal(await githubToken({ GITHUB_TOKEN: "b" }, "/p", gh), "b");
  assert.equal(await githubToken({}, "/p", gh), "from-gh");
  assert.equal(await githubToken({}, "/p", none), null);
});

test("files are read page by page, up to the limit", async () => {
  const { api: github } = api({ files: 450 });
  const pr = await readPullRequest(prLink("https://github.com/acme/shop/pull/12")!, github);
  assert.equal(pr.files.length, MAX_FILES);
});

test("a long diff is cut, and a diff GitHub will not give is empty and marked as cut", async () => {
  const link = prLink("https://github.com/acme/shop/pull/12")!;
  const long = await readPullRequest(link, api({ diff: "x".repeat(MAX_DIFF_CHARACTERS + 10) }).api);
  assert.equal(long.diff.length, MAX_DIFF_CHARACTERS);
  assert.equal(long.diffCut, true);
  const refused = await readPullRequest(link, api({ diffStatus: 406 }).api);
  assert.equal(refused.diff, "");
  assert.equal(refused.diffCut, true);
});

test("when GitHub cannot give it, the error says what to set", async () => {
  await assert.rejects(focusScope("https://github.com/acme/shop/pull/12", api({ status: 404 }).api), /could not read the pull request https:\/\/github\.com\/acme\/shop\/pull\/12: GitHub says it does not exist \(404\)\. If the repository is private, set GH_TOKEN or GITHUB_TOKEN, or sign in with gh auth login\./);
  await assert.rejects(focusScope("https://github.com/acme/shop/pull/12", api({ status: 404, token: "t" }).api), /the token RECAPP found has no access to it/);
  await assert.rejects(focusScope("https://github.com/acme/shop/pull/12", api({ status: 403 }).api), /its limit for requests without a token/);
});

test("the RECAPP process takes a well-formed focus and refuses a malformed one", () => {
  assert.equal(focusScopeFrom(undefined), null);
  assert.deepEqual(focusScopeFrom({ kind: "focus", text: "the popover", pr: null }), { kind: "focus", text: "the popover", pr: null });
  assert.deepEqual(focusScopeFrom({ kind: "focus", text: "PR", pr: samplePr() }), { kind: "focus", text: "PR", pr: samplePr() });
  assert.throws(() => focusScopeFrom({ kind: "changes", from: "x", requests: [] }), /must be a focus/);
  assert.throws(() => focusScopeFrom({ kind: "focus", text: "PR", pr: samplePr({ headSha: "main" }) }), /no commit/);
  assert.throws(() => focusScopeFrom({ kind: "focus", text: "PR", pr: samplePr({ owner: "../x y" }) }), /names no repository/);
  assert.throws(() => focusScopeFrom({ kind: "focus", text: "PR", pr: { ...samplePr(), files: "a" } }), /no list of files/);
});

test("the label names the pull request or the focus, and nothing for the whole thread", () => {
  assert.equal(scopeLabel(null), null);
  assert.equal(scopeLabel({ kind: "changes", from: "x", requests: [] }), null);
  assert.equal(scopeLabel({ kind: "focus", text: "the popover", pr: null }), "Focus: the popover");
  assert.equal(scopeLabel({ kind: "focus", text: "x", pr: samplePr() }), "Pull request #12: Green button");
});
