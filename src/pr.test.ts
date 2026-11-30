import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_START_BODY_BYTES } from "./daemon.js";
import { focusScope, focusScopeFrom, githubToken, limitsFor, MAX_DIFF_CHARACTERS, MAX_FILES, MAX_FOCUS_CHARACTERS, MAX_PULL_REQUESTS, prLink, prLinks, projectRemote, readPullRequest, remoteFor, type Fetcher, type Github, type GithubResponse } from "./pr.js";
import { scopeLabel, type PullRequest } from "./recap.js";

const SHA = "0123456789abcdef0123456789abcdef01234567";

interface Call {
  url: string;
  headers: Record<string, string>;
}

function api(options: { diff?: string; diffStatus?: number; status?: number; token?: string | null; files?: number; rejectsToken?: boolean } = {}): { api: Github; calls: Call[] } {
  const calls: Call[] = [];
  const answer = (status: number, body: string): GithubResponse => ({ ok: status < 300, status, text: async () => body });
  const fetcher: Fetcher = async (url, init) => {
    calls.push({ url, headers: init.headers });
    if (options.rejectsToken && init.headers.authorization) return answer(401, "{}");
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
    run: false,
  });
  assert.equal(prLink("only the microphone popover"), null);
  assert.equal(prLink("https://github.com/acme/shop/issues/12"), null);
});

test("the word run right before a link marks the pull request to start the product from, and nowhere else", () => {
  assert.deepEqual(prLinks("run https://github.com/acme/shop/pull/12").map((link) => link.run), [true]);
  assert.deepEqual(prLinks("Run: https://github.com/acme/shop/pull/12 and the popover").map((link) => link.run), [true]);
  assert.deepEqual(prLinks("make a recap on https://github.com/acme/shop/pull/12").map((link) => link.run), [false]);
  assert.deepEqual(prLinks("run the recap for https://github.com/acme/shop/pull/12").map((link) => link.run), [false]);
  assert.deepEqual(prLinks("rerun https://github.com/acme/shop/pull/12").map((link) => link.run), [false]);
  assert.deepEqual(prLinks("https://github.com/acme/shop/pull/12 then run https://github.com/acme/shop/pull/13").map((link) => link.run), [false, true]);
  assert.deepEqual(prLinks("https://github.com/acme/shop/pull/12 and run https://github.com/Acme/Shop/pull/12/files").map((link) => [link.number, link.run]), [[12, true]], "the same pull request linked twice is one");
});

test("several pull requests are read as context, sharing what one may take, and none is run without the word", async () => {
  const { api: github } = api({ diff: "x".repeat(MAX_DIFF_CHARACTERS), files: MAX_FILES });
  let checked = 0;
  const scope = await focusScope("compare https://github.com/acme/shop/pull/12 with https://github.com/other/app/pull/13", github, async () => {
    checked += 1;
  });
  assert.equal(scope?.kind, "focus");
  if (scope?.kind !== "focus") return;
  assert.deepEqual(scope.prs.map((pr) => pr.url), ["https://github.com/acme/shop/pull/12", "https://github.com/other/app/pull/13"]);
  assert.equal(scope.run, null);
  assert.equal(checked, 0, "a pull request only read for context may be of another repository");
  assert.ok(scope.prs.every((pr) => pr.diff.length === MAX_DIFF_CHARACTERS / 2 && pr.diffCut && pr.files.length === MAX_FILES / 2));
});

test("run picks the one pull request whose code the product starts from, and only that one must be of this project", async () => {
  const { api: github } = api();
  const checked: string[] = [];
  const scope = await focusScope("https://github.com/other/app/pull/3 for context, run https://github.com/acme/shop/pull/12 the popover", github, async (link) => {
    checked.push(link.url);
  });
  assert.equal(scope?.kind === "focus" ? scope.run : null, "https://github.com/acme/shop/pull/12");
  assert.deepEqual(checked, ["https://github.com/acme/shop/pull/12"]);
});

test("run before two pull requests, or too many links, is refused before anything is read", async () => {
  const { api: github, calls } = api();
  await assert.rejects(
    focusScope("run https://github.com/acme/shop/pull/12 and run https://github.com/acme/shop/pull/13", github),
    /RECAPP starts the product from the code of one pull request, and the text says "run" before 2: https:\/\/github\.com\/acme\/shop\/pull\/12, https:\/\/github\.com\/acme\/shop\/pull\/13\. Keep "run" in front of one of them only\./,
  );
  const many = Array.from({ length: MAX_PULL_REQUESTS + 1 }, (_, index) => `https://github.com/acme/shop/pull/${index + 1}`).join(" ");
  await assert.rejects(focusScope(many, github), new RegExp(`at most ${MAX_PULL_REQUESTS} pull requests for one recap, and the text holds ${MAX_PULL_REQUESTS + 1}`));
  assert.equal(calls.length, 0);
});

test("nothing after /recapp means the whole thread", async () => {
  assert.equal(await focusScope("", api().api), null);
  assert.equal(await focusScope("   \n ", api().api), null);
});

test("words without a link narrow the recap and read no pull request", async () => {
  const { api: github, calls } = api();
  assert.deepEqual(await focusScope(" only the microphone popover ", github), { kind: "focus", text: "only the microphone popover", prs: [], run: null });
  assert.equal(calls.length, 0);
});

test("a link reads the pull request from GitHub: its fields, files and diff, with no token for a public repository", async () => {
  const { api: github, calls } = api();
  const scope = await focusScope("https://github.com/acme/shop/pull/12 make a recap for this PR", github);
  assert.equal(scope?.kind === "focus" ? scope.run : "missing", null, "a link without run is context");
  const pr = scope?.kind === "focus" ? scope.prs[0] : null;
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
  assert.deepEqual(focusScopeFrom({ kind: "focus", text: "the popover", prs: [], run: null }), { kind: "focus", text: "the popover", prs: [], run: null });
  assert.deepEqual(focusScopeFrom({ kind: "focus", text: "PR", prs: [samplePr()], run: null }), { kind: "focus", text: "PR", prs: [samplePr()], run: null });
  const run = samplePr().url;
  assert.deepEqual(focusScopeFrom({ kind: "focus", text: "PR", prs: [samplePr()], run }), { kind: "focus", text: "PR", prs: [samplePr()], run });
  assert.throws(() => focusScopeFrom({ kind: "focus", text: "PR", prs: [samplePr()], run: "https://github.com/acme/shop/pull/99" }), /not one of the scope's/);
  assert.throws(() => focusScopeFrom({ kind: "focus", text: "PR", prs: Array.from({ length: MAX_PULL_REQUESTS + 1 }, () => samplePr()), run: null }), /at most 5 pull requests/);
  const halves = focusScopeFrom({ kind: "focus", text: "PR", prs: [samplePr({ diff: "x".repeat(MAX_DIFF_CHARACTERS) }), samplePr()], run: null });
  assert.equal(halves?.kind === "focus" ? halves.prs[0]?.diff.length : 0, MAX_DIFF_CHARACTERS / 2);
  assert.throws(() => focusScopeFrom({ kind: "changes", from: "x", requests: [] }), /must be a focus/);
  assert.throws(() => focusScopeFrom({ kind: "focus", text: "PR", prs: [samplePr({ headSha: "main" })], run: null }), /no commit/);
  assert.throws(() => focusScopeFrom({ kind: "focus", text: "PR", prs: [samplePr({ owner: "../x y" })], run: null }), /names no repository/);
  assert.throws(() => focusScopeFrom({ kind: "focus", text: "PR", prs: [{ ...samplePr(), files: "a" }], run: null }), /no list of files/);
});

test("the label names the pull request or the focus, and nothing for the whole thread", () => {
  assert.equal(scopeLabel(null), null);
  assert.equal(scopeLabel({ kind: "changes", from: "x", requests: [] }), null);
  assert.equal(scopeLabel({ kind: "focus", text: "the popover", prs: [], run: null }), "Request: the popover");
  assert.equal(scopeLabel({ kind: "focus", text: "x", prs: [samplePr()], run: null }), "Pull request #12: Green button");
  assert.equal(scopeLabel({ kind: "focus", text: "x", prs: [samplePr(), samplePr({ number: 13 })], run: null }), "Pull requests #12, #13");
  assert.equal(scopeLabel({ kind: "focus", text: "x", prs: [samplePr(), samplePr({ owner: "cli", repo: "cli", number: 12 })], run: null }), "Pull requests acme/shop#12, cli/cli#12");
});

test("a token GitHub refuses is dropped, so a public pull request still reads", async () => {
  const { api: github, calls } = api({ token: "stale", rejectsToken: true });
  const pr = await readPullRequest(prLink("https://github.com/acme/shop/pull/12")!, github);
  assert.equal(pr.number, 12);
  assert.equal(calls[0]?.headers.authorization, "Bearer stale");
  assert.ok(calls.slice(1).every((call) => call.headers.authorization === undefined));
});

test("a link to a repository named with .git keeps the name without it", () => {
  assert.equal(prLink("https://github.com/acme/shop.git/pull/3")?.url, "https://github.com/acme/shop/pull/3");
});

test("the project's remote for the pull request's repository is found by its address, in any form", () => {
  const remotes = "fork\tgit@github.com:me/shop.git (fetch)\nfork\tgit@github.com:me/shop.git (push)\nupstream\thttps://github.com/Acme/Shop (fetch)\n";
  assert.equal(remoteFor(remotes, "acme", "shop"), "upstream");
  assert.equal(remoteFor(remotes, "me", "shop"), "fork");
  assert.equal(remoteFor(remotes, "acme", "shopping"), null);
  assert.equal(remoteFor("origin\tssh://git@github.com/acme/shop.git (fetch)", "acme", "shop"), "origin");
});

test("a pull request of another repository to run is refused before anything is read", async () => {
  const { api: github, calls } = api();
  const runner = async () => "origin\tgit@github.com:acme/other.git (fetch)\n";
  await assert.rejects(
    focusScope("run https://github.com/acme/shop/pull/12", github, (link) => projectRemote(link, "/p", runner)),
    /The pull request https:\/\/github\.com\/acme\/shop\/pull\/12 is not of this project: none of its git remotes is github\.com\/acme\/shop\. .*git remote add upstream/,
  );
  assert.equal(calls.length, 0);
});

test("the largest pull request scope fits in what RECAPP takes to start a recap, for one pull request or the most, even in a script of three bytes a character", () => {
  const wide = (count: number) => "ж".repeat(count);
  for (const count of [1, MAX_PULL_REQUESTS]) {
    const limits = limitsFor(count);
    const pr = { ...samplePr(), title: wide(300), body: wide(limits.body), files: Array.from({ length: limits.files }, () => `src/${wide(200)}.ts`), diff: wide(limits.diff).replace(/ж/g, "中") };
    const scope = focusScopeFrom({ kind: "focus", text: wide(MAX_FOCUS_CHARACTERS), prs: Array.from({ length: count }, () => pr), run: pr.url });
    const size = Buffer.byteLength(JSON.stringify({ session: { agent: "claude-code", sessionId: "x".repeat(80), cwd: "/".repeat(4096) }, scope }));
    assert.ok(size < MAX_START_BODY_BYTES, `${count} pull requests: ${size} bytes`);
  }
});
