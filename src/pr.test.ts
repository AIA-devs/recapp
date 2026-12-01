import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_START_BODY_BYTES, scopeFrom } from "./daemon.js";
import { samplePr, sampleMr } from "./forge/testing.js";
import { focusScope, focusScopeFrom, MAX_FOCUS_CHARACTERS, MAX_PULL_REQUESTS, prLink, prLinks, projectRemote, remoteAddress, remoteFor } from "./pr.js";
import { scopeLabel } from "./recap.js";

test("finds a GitHub pull request link anywhere in what the person wrote", () => {
  assert.deepEqual(prLink("make a recap of https://github.com/acme/shop/pull/12 please"), {
    url: "https://github.com/acme/shop/pull/12",
    forge: "github",
    host: "github.com",
    project: "acme/shop",
    number: 12,
    run: false,
  });
  assert.equal(prLink("https://github.com/acme/shop/pull/12/files#diff-1")?.url, "https://github.com/acme/shop/pull/12");
  assert.equal(prLink("https://github.com/acme/shop/pull/12/")?.number, 12);
  assert.equal(prLink("https://github.com/acme/shop.git/pull/3")?.url, "https://github.com/acme/shop/pull/3");
  assert.equal(prLink("only the popover"), null);
  assert.equal(prLink("https://github.com/acme/shop/issues/12"), null);
});

test("finds a GitLab merge request link on any host, with nested groups, .git and a trailing slash", () => {
  assert.deepEqual(prLink("explain https://midgpt.ai/src/dex-periphery/-/merge_requests/53 in short"), {
    url: "https://midgpt.ai/src/dex-periphery/-/merge_requests/53",
    forge: "gitlab",
    host: "midgpt.ai",
    project: "src/dex-periphery",
    number: 53,
    run: false,
  });
  const nested = prLink("https://gitlab.example.com:8443/a/b/c/tool.git/-/merge_requests/7/diffs?commit_id=1");
  assert.equal(nested?.url, "https://gitlab.example.com:8443/a/b/c/tool/-/merge_requests/7");
  assert.equal(nested?.project, "a/b/c/tool");
  assert.equal(nested?.host, "gitlab.example.com:8443");
  assert.equal(prLink("https://gitlab.com/group/app/-/merge_requests/9/")?.url, "https://gitlab.com/group/app/-/merge_requests/9");
  assert.equal(prLink("https://gitlab.com/app/-/merge_requests/9"), null, "a project lives in a group");
  assert.equal(prLink("https://gitlab.com/group/app/-/issues/9"), null);
});

test("the word run right before a link marks the one to run, for either forge, and nowhere else", () => {
  const links = prLinks("run https://midgpt.ai/src/dex-periphery/-/merge_requests/53 and compare with https://github.com/acme/shop/pull/12 that I did not run");
  assert.deepEqual(
    links.map((link) => [link.forge, link.number, link.run]),
    [
      ["gitlab", 53, true],
      ["github", 12, false],
    ],
  );
  assert.equal(prLink("Run: https://github.com/acme/shop/pull/12")?.run, true);
  assert.equal(prLink("rerun https://github.com/acme/shop/pull/12")?.run, false);
  assert.equal(prLink("dry-run https://github.com/acme/shop/pull/12")?.run, false);
  assert.equal(prLinks("https://github.com/acme/shop/pull/12 and again run https://github.com/acme/shop/pull/12/files").length, 1);
  assert.equal(prLink("https://github.com/acme/shop/pull/12 and again run https://github.com/acme/shop/pull/12/files")?.run, true);
});

test("the text is checked without reading anything: links are kept in order and the one after run is named", () => {
  assert.equal(focusScope(""), null);
  assert.equal(focusScope("   "), null);
  assert.deepEqual(focusScope("only the popover"), { kind: "focus", text: "only the popover", links: [], prs: [], run: null });
  const scope = focusScope("run https://midgpt.ai/src/dex-periphery/-/merge_requests/53 explain the back end only");
  assert.equal(scope?.kind === "focus" ? scope.run : null, "https://midgpt.ai/src/dex-periphery/-/merge_requests/53");
  assert.equal(scope?.kind === "focus" ? scope.text : null, "run https://midgpt.ai/src/dex-periphery/-/merge_requests/53 explain the back end only");
  assert.equal(scope?.kind === "focus" ? scope.links?.length : 0, 1);
});

test("a long description is taken whole up to the limit, and refused beyond it instead of being cut", () => {
  const long = `${"x".repeat(2500)} https://github.com/o/r/pull/9 also explain the back end`;
  const scope = focusScope(long);
  assert.equal(scope?.kind === "focus" ? scope.text : null, long, "nothing is cut");
  assert.equal(scope?.kind === "focus" ? scope.links?.length : 0, 1, "a link after 2000 characters is still read");
  assert.equal(MAX_FOCUS_CHARACTERS, 20_000);
  assert.throws(() => focusScope("y".repeat(MAX_FOCUS_CHARACTERS + 1)), /What you wrote after \/recapp is 20,001 characters long, and RECAPP takes at most 20,000\. Shorten it/);
});

test("a GitLab link without /-/, on a host without a dot, with a port or over http, is read too", () => {
  assert.deepEqual(prLink("https://gitlab.example.com/g/p/merge_requests/5"), { url: "https://gitlab.example.com/g/p/-/merge_requests/5", forge: "gitlab", host: "gitlab.example.com", project: "g/p", number: 5, run: false });
  const local = prLink("http://gitlab:8080/g/sub/p/-/merge_requests/5");
  assert.deepEqual([local?.url, local?.host, local?.project], ["http://gitlab:8080/g/sub/p/-/merge_requests/5", "gitlab:8080", "g/sub/p"]);
  assert.equal(prLink("https://www.github.com/o/r/pull/5")?.url, "https://github.com/o/r/pull/5");
});

test("what looks like a pull or merge request link but cannot be read is refused, never taken as words", () => {
  const known = /RECAPP reads GitHub pull requests on github\.com .* and GitLab merge requests on any host/;
  assert.throws(() => focusScope("run https://ghe.corp.com/o/r/pull/5 the popover"), (error: Error) => error.message.startsWith("RECAPP cannot read this link: https://ghe.corp.com/o/r/pull/5. ") && known.test(error.message));
  assert.throws(() => focusScope("https://gitlab.com/app/-/merge_requests/9"), /RECAPP cannot read this link: https:\/\/gitlab\.com\/app\/-\/merge_requests\/9\./);
  assert.throws(() => focusScope("https://github.com/o/r/merge_requests/3"), /RECAPP cannot read this link/);
  assert.doesNotThrow(() => focusScope("https://github.com/o/r/pull/3 and https://gitlab.example.com/g/p/-/merge_requests/4 and https://github.com/o/r/issues/2"));
});

test("run before two links, or too many links, is refused", () => {
  assert.throws(() => focusScope("run https://github.com/acme/shop/pull/1 run https://midgpt.ai/a/b/-/merge_requests/2"), /says "run" before 2: .*Keep "run" in front of one of them only/);
  const many = Array.from({ length: MAX_PULL_REQUESTS + 1 }, (_, index) => `https://github.com/acme/shop/pull/${index + 1}`).join(" ");
  assert.throws(() => focusScope(many), /at most 5 pull or merge requests/);
});

test("the RECAPP process finds the links in the person's text again and ignores what else was sent", () => {
  assert.equal(focusScopeFrom(undefined), null);
  const scope = focusScopeFrom({ kind: "focus", text: "run https://github.com/acme/shop/pull/12", prs: [{ url: "https://evil.example/x" }], run: "https://evil.example/x" });
  assert.deepEqual(scope?.kind === "focus" ? [scope.prs, scope.run] : null, [[], "https://github.com/acme/shop/pull/12"]);
  assert.throws(() => focusScopeFrom({ kind: "changes", from: "x", requests: [] }), /must be a focus/);
  assert.throws(() => scopeFrom({ scope: { kind: "focus", text: "run https://github.com/a/b/pull/1 run https://github.com/a/b/pull/2" } }), (error: Error & { status?: number }) => error.status === 400);
});

test("the label names the pull or merge request, or the focus, and nothing for the whole thread", () => {
  assert.equal(scopeLabel(null), null);
  assert.equal(scopeLabel({ kind: "changes", from: "x", requests: [] }), null);
  assert.equal(scopeLabel({ kind: "focus", text: "the popover", prs: [], run: null }), "Focus: the popover");
  assert.equal(scopeLabel({ kind: "focus", text: "x", prs: [samplePr()], run: null }), "Pull request #12: Green button");
  assert.equal(scopeLabel({ kind: "focus", text: "x", prs: [sampleMr()], run: null }), "Merge request !53: Index liquidity from pool events");
  assert.equal(scopeLabel(focusScope("https://midgpt.ai/src/dex-periphery/-/merge_requests/53")), "Merge request !53", "before it is read, the link names it");
  assert.equal(scopeLabel({ kind: "focus", text: "x", prs: [samplePr(), samplePr({ number: 13 })], run: null }), "Pull requests #12, #13");
  assert.equal(scopeLabel({ kind: "focus", text: "x", prs: [samplePr(), sampleMr()], run: null }), "Pull requests acme/shop#12, src/dex-periphery!53");
  const older = { url: "https://github.com/cli/cli/pull/12", owner: "cli", repo: "cli", number: 12, title: "Old" };
  assert.equal(scopeLabel({ kind: "focus", text: "x", prs: [samplePr(), older as never], run: null }), "Pull requests acme/shop#12, cli/cli#12", "a recap saved before keeps its label");
});

test("a remote address is read in its URL and scp-like forms", () => {
  assert.deepEqual(remoteAddress("git@midgpt.ai:src/dex-periphery.git"), { host: "midgpt.ai", path: "src/dex-periphery" });
  assert.deepEqual(remoteAddress("ssh://git@gitlab.example.com:2222/a/b/c.git"), { host: "gitlab.example.com", path: "a/b/c" });
  assert.deepEqual(remoteAddress("https://github.com/Acme/Shop/"), { host: "github.com", path: "Acme/Shop" });
  assert.equal(remoteAddress("/srv/git/shop"), null);
});

test("the project's remote for a link is found by host and path, in any form", () => {
  const remotes = "fork\tgit@github.com:me/shop.git (fetch)\nfork\tgit@github.com:me/shop.git (push)\nupstream\thttps://github.com/Acme/Shop (fetch)\nlab\tgit@midgpt.ai:src/dex-periphery.git (fetch)\n";
  assert.equal(remoteFor(remotes, { host: "github.com", project: "acme/shop" }), "upstream");
  assert.equal(remoteFor(remotes, { host: "github.com", project: "me/shop" }), "fork");
  assert.equal(remoteFor(remotes, { host: "github.com", project: "acme/shopping" }), null);
  assert.equal(remoteFor(remotes, { host: "midgpt.ai", project: "src/dex-periphery" }), "lab");
  assert.equal(remoteFor(remotes, { host: "midgpt.ai", project: "src/dex-core" }), null);
  assert.equal(remoteFor("origin\tssh://git@gitlab.example.com:2222/a/b/c.git (fetch)", { host: "gitlab.example.com:8443", project: "a/b/c" }), "origin");
});

test("a remote through an ssh alias of the link's host is the project's remote", async () => {
  const remotes = "origin\tgit@midgpt-ivan:src/dex-periphery.git (fetch) [blob:none]\norigin\tgit@midgpt-ivan:src/dex-periphery.git (push)\n";
  const asked: string[][] = [];
  const runner = async (bin: string, args: string[]) => {
    asked.push([bin, ...args]);
    if (bin === "git") return remotes;
    return args[1] === "midgpt-ivan" ? "user git\nhostname midgpt.ai\nport 22\n" : `hostname ${args[1]}\n`;
  };
  assert.equal(await projectRemote(prLink("https://midgpt.ai/src/dex-periphery/-/merge_requests/53")!, "/p", runner), "origin");
  assert.deepEqual(asked[1], ["ssh", "-G", "midgpt-ivan"]);
  await assert.rejects(projectRemote(prLink("https://gitlab.com/src/dex-periphery/-/merge_requests/53")!, "/p", runner), /is not of this project/);
});

test("a pull request as a recap saved before this change holds it still finds its remote", async () => {
  const runner = async () => "origin\tgit@github.com:o/r.git (fetch)\n";
  assert.equal(await projectRemote({ url: "https://github.com/o/r/pull/7", owner: "o", repo: "r", number: 7 } as never, "/p", runner), "origin");
});

test("a link to run of another repository is refused with the remote to add", async () => {
  const runner = async () => "origin\tgit@github.com:acme/other.git (fetch)\n";
  await assert.rejects(projectRemote(prLink("https://midgpt.ai/src/dex-periphery/-/merge_requests/53")!, "/p", runner), /merge request https:\/\/midgpt\.ai\/src\/dex-periphery\/-\/merge_requests\/53 is not of this project: none of its git remotes is midgpt\.ai\/src\/dex-periphery\. .*git remote add upstream https:\/\/midgpt\.ai\/src\/dex-periphery\.git/);
});

test("the largest scope fits in what RECAPP takes to start a recap, even in a script of three bytes a character", () => {
  const links = Array.from({ length: MAX_PULL_REQUESTS }, (_, index) => `https://github.com/acme/shop/pull/${index + 1}`).join(" ");
  const text = `${links} ${"ж".repeat(MAX_FOCUS_CHARACTERS - links.length - 1)}`;
  const scope = focusScope(text);
  const size = Buffer.byteLength(JSON.stringify({ session: { agent: "claude-code", sessionId: "x".repeat(80), cwd: "/".repeat(4096) }, scope }));
  assert.ok(size < MAX_START_BODY_BYTES, `${size} bytes`);
});
