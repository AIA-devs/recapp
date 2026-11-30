import assert from "node:assert/strict";
import { test } from "node:test";
import { focusScope, focusScopeFrom, MAX_DIFF_CHARACTERS, prLink, readPullRequest, type Run } from "./pr.js";
import { scopeLabel, type PullRequest } from "./recap.js";

const SHA = "0123456789abcdef0123456789abcdef01234567";

function gh(diff = "diff --git a/x b/x\n+one\n"): { runner: Run; calls: string[][] } {
  const calls: string[][] = [];
  const runner: Run = async (bin, args) => {
    calls.push([bin, ...args]);
    if (args[1] === "view") {
      return JSON.stringify({
        number: 12,
        title: "Green button",
        body: "Makes the button green",
        baseRefName: "main",
        headRefName: "green",
        headRefOid: SHA,
        files: [{ path: "web/button.tsx" }, { path: "package.json" }],
      });
    }
    return diff;
  };
  return { runner, calls };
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
  assert.equal(await focusScope("", "/p"), null);
  assert.equal(await focusScope("   \n ", "/p"), null);
});

test("words without a link narrow the recap and read no pull request", async () => {
  const { runner, calls } = gh();
  assert.deepEqual(await focusScope(" only the microphone popover ", "/p", runner), { kind: "focus", text: "only the microphone popover", pr: null });
  assert.equal(calls.length, 0);
});

test("a link reads the pull request with gh: its fields, files and diff", async () => {
  const { runner, calls } = gh();
  const scope = await focusScope("https://github.com/acme/shop/pull/12 make a recap for this PR", "/p", runner);
  assert.equal(scope?.kind, "focus");
  const pr = scope?.kind === "focus" ? scope.pr : null;
  assert.equal(pr?.number, 12);
  assert.equal(pr?.headSha, SHA);
  assert.deepEqual(pr?.files, ["web/button.tsx", "package.json"]);
  assert.equal(pr?.diffCut, false);
  assert.deepEqual(calls.map((call) => call.slice(0, 3)), [
    ["gh", "pr", "view"],
    ["gh", "pr", "diff"],
  ]);
});

test("a long diff is cut, and says so", async () => {
  const pr = await readPullRequest(prLink("https://github.com/acme/shop/pull/12")!, "/p", gh("x".repeat(MAX_DIFF_CHARACTERS + 10)).runner);
  assert.equal(pr.diff.length, MAX_DIFF_CHARACTERS);
  assert.equal(pr.diffCut, true);
});

test("when gh cannot read it, the error says gh must be installed and signed in", async () => {
  const runner: Run = async () => {
    throw new Error("gh is not installed");
  };
  await assert.rejects(focusScope("https://github.com/acme/shop/pull/12", "/p", runner), /could not read the pull request https:\/\/github\.com\/acme\/shop\/pull\/12: gh is not installed\. .*gh auth login/);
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
