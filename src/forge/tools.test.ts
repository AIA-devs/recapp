import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handleMessage } from "../ask/mcp.js";
import { copyAccess, prToolServer } from "./copy.js";
import { BASE_SHA, HEAD_SHA } from "./testing.js";
import { diskCache, FILE_AT, FILE_DIFF, LIST_FILES, MAX_TOOL_CHARACTERS, PR_TOOL_SERVER, PR_TOOLS, prRefsFrom, prToolNames, prTools } from "./tools.js";
import type { ChangedFile, PrReader, PullRequestRef } from "./types.js";
import { ForgeError } from "./types.js";

const SECRET = "glpat-never-shown";
const MR: PullRequestRef = { url: "https://midgpt.ai/src/dex-periphery/-/merge_requests/53", forge: "gitlab", host: "midgpt.ai", project: "src/dex-periphery", number: 53, baseSha: BASE_SHA, headSha: HEAD_SHA };
const PR: PullRequestRef = { url: "https://github.com/acme/shop/pull/12", forge: "github", host: "github.com", project: "acme/shop", number: 12, baseSha: BASE_SHA, headSha: HEAD_SHA };

const FILES: ChangedFile[] = [
  { path: "dex/pool.go", oldPath: null, status: "modified", additions: 2, deletions: 1, diff: "@@ -1 +1,2 @@\n-old\n+new\n+more\n", tooLarge: false },
  { path: "dex/new.go", oldPath: "dex/old.go", status: "renamed", additions: 0, deletions: 0, diff: "", tooLarge: false },
  { path: "assets/big.bin", oldPath: null, status: "added", additions: 0, deletions: 0, diff: null, tooLarge: true },
];

function reader(reads: { files: number }, files = FILES): PrReader {
  return {
    pullRequest: async () => {
      throw new Error("not used");
    },
    files: async () => {
      reads.files += 1;
      return files;
    },
    fileAt: async (path, side) => {
      if (path === "secret.go") throw new ForgeError("GitLab answered 401. Set GITLAB_TOKEN or put a read token in ~/.gitlab-token");
      if (path === "huge.txt") return "y".repeat(MAX_TOOL_CHARACTERS + 10);
      if (path === "logo.png") return "PNG\u0000\u0001";
      return path === "dex/pool.go" ? `package dex // ${side}` : null;
    },
  };
}

test("lists the changed files with how they changed and their size", async () => {
  const call = prTools({ prs: [MR], readerFor: () => reader({ files: 0 }) });
  const listed = await call(LIST_FILES, {});
  assert.equal(listed.isError, false);
  assert.equal(
    listed.text,
    [
      `merge request !53 of midgpt.ai/src/dex-periphery, base ${BASE_SHA.slice(0, 10)}, head ${HEAD_SHA.slice(0, 10)}: 3 files changed`,
      "modified dex/pool.go  +2 -1",
      "renamed  dex/new.go (from dex/old.go)  +0 -0",
      "added    assets/big.bin  no diff given, too large or binary",
    ].join("\n"),
  );
});

test("gives the diff of one file, by its path or its old path, and says when there is none", async () => {
  const call = prTools({ prs: [MR], readerFor: () => reader({ files: 0 }) });
  assert.equal((await call(FILE_DIFF, { path: "dex/pool.go" })).text, "--- a/dex/pool.go\n+++ b/dex/pool.go\n@@ -1 +1,2 @@\n-old\n+new\n+more\n");
  assert.match((await call(FILE_DIFF, { path: "dex/old.go" })).text, /^--- a\/dex\/old\.go\n\+\+\+ b\/dex\/new\.go/);
  assert.match((await call(FILE_DIFF, { path: "assets/big.bin" })).text, /gives no diff for assets\/big\.bin: it is too large or binary\. Read it with pr_file/);
  const missing = await call(FILE_DIFF, { path: "README.md" });
  assert.deepEqual([missing.isError, missing.text], [true, "merge request !53 does not change README.md. pr_files lists the files it changes"]);
  assert.equal((await call(FILE_DIFF, {})).isError, true);
});

test("gives a file at the base or the head, in parts when it is long, and says when it is not there or binary", async () => {
  const call = prTools({ prs: [MR], readerFor: () => reader({ files: 0 }) });
  assert.equal((await call(FILE_AT, { path: "dex/pool.go", side: "base" })).text, "package dex // base");
  assert.equal((await call(FILE_AT, { path: "./dex/pool.go", side: "head" })).text, "package dex // head");
  assert.match((await call(FILE_AT, { path: "gone.go", side: "head" })).text, /^There is no file gone\.go at the head of merge request !53 \(commit 0123456789\)\.$/);
  assert.match((await call(FILE_AT, { path: "logo.png", side: "head" })).text, /is a binary file of \d+ bytes/);
  const first = await call(FILE_AT, { path: "huge.txt", side: "head" });
  assert.match(first.text, new RegExp(`Cut off at character ${MAX_TOOL_CHARACTERS} of ${MAX_TOOL_CHARACTERS + 10}\\. Call again with "offset": ${MAX_TOOL_CHARACTERS}`));
  assert.equal((await call(FILE_AT, { path: "huge.txt", side: "head", offset: MAX_TOOL_CHARACTERS })).text, "y".repeat(10));
  assert.equal((await call(FILE_AT, { path: "dex/pool.go", side: "middle" })).isError, true);
});

test("with several pull requests the copy names which one, by link or number", async () => {
  const call = prTools({ prs: [MR, PR], readerFor: (link) => reader({ files: 0 }, link.forge === "github" ? [FILES[0] as ChangedFile] : FILES) });
  const unnamed = await call(LIST_FILES, {});
  assert.equal(unnamed.isError, true);
  assert.match(unnamed.text, /Say which one with "pr": .*merge_requests\/53 \(!53\), .*pull\/12 \(#12\)/);
  assert.match((await call(LIST_FILES, { pr: "!53" })).text, /3 files changed/);
  assert.match((await call(LIST_FILES, { pr: "#12" })).text, /1 files changed/);
  assert.match((await call(LIST_FILES, { pr: "https://github.com/acme/shop/pull/12/" })).text, /1 files changed/);
  assert.equal((await call(LIST_FILES, { pr: "99" })).isError, true);
});

test("the files are read from the forge once per head commit, and kept on disk for the next step", async () => {
  const dir = mkdtempSync(join(tmpdir(), "recapp-pr-cache-"));
  const reads = { files: 0 };
  const first = prTools({ prs: [MR], readerFor: () => reader(reads), cache: diskCache(dir) });
  await first(LIST_FILES, {});
  await first(FILE_DIFF, { path: "dex/pool.go" });
  const second = prTools({ prs: [MR], readerFor: () => reader(reads), cache: diskCache(dir) });
  assert.match((await second(FILE_DIFF, { path: "dex/pool.go" })).text, /\+more/);
  assert.equal(reads.files, 1);
});

test("the token is never in what the tools answer, nor in what RECAPP gives the copy to start them", async () => {
  const call = prTools({ prs: [MR], readerFor: () => reader({ files: 0 }) });
  const refused = await call(FILE_AT, { path: "secret.go", side: "head" });
  assert.equal(refused.isError, true);
  assert.ok(!refused.text.includes(SECRET));
  const server = prToolServer([{ ...MR }], "/opt/recapp/dist/cli.js", "/home/me/.recapp");
  assert.deepEqual(server.args, ["/opt/recapp/dist/cli.js", "pr-tools"]);
  assert.deepEqual(Object.keys(server.env ?? {}).sort(), ["RECAPP_PR_CACHE", "RECAPP_PR_LINKS"]);
  assert.deepEqual(prRefsFrom(server.env?.RECAPP_PR_LINKS), [MR]);
  assert.equal(server.env?.RECAPP_PR_CACHE, "/home/me/.recapp/pr-cache");
});

test("the tool server speaks MCP with only its read-only tools", async () => {
  const forward = prTools({ prs: [MR], readerFor: () => reader({ files: 0 }) });
  const server = { name: PR_TOOL_SERVER, tools: PR_TOOLS };
  const init = (await handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } }, forward, server)) as { result: { serverInfo: { name: string } } };
  assert.equal(init.result.serverInfo.name, "recapp-pr");
  const listed = (await handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" }, forward, server)) as { result: { tools: { name: string }[] } };
  assert.deepEqual(listed.result.tools.map((tool) => tool.name), ["pr_files", "pr_diff", "pr_file"]);
  const called = (await handleMessage({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "pr_diff", arguments: { path: "dex/pool.go" } } }, forward, server)) as { result: { content: { text: string }[]; isError: boolean } };
  assert.match(called.result.content[0]?.text ?? "", /\+new/);
  const unknown = (await handleMessage({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "look_at_page", arguments: {} } }, forward, server)) as { error: { message: string } };
  assert.match(unknown.error.message, /Unknown tool/);
  assert.deepEqual(prToolNames(), ["mcp__recapp-pr__pr_files", "mcp__recapp-pr__pr_diff", "mcp__recapp-pr__pr_file"]);
});

test("the tool server refuses a list of pull requests it cannot read", () => {
  assert.deepEqual(prRefsFrom(undefined), []);
  assert.throws(() => prRefsFrom("nope"), /not JSON/);
  assert.throws(() => prRefsFrom(JSON.stringify([{ ...MR, host: "evil.example/x?" }])), /cannot read/);
  assert.throws(() => prRefsFrom(JSON.stringify([{ ...MR, headSha: "main" }])), /cannot read/);
});

test("the copy gets the tools only for pull requests RECAPP read itself, and the merged folder to read", () => {
  const scope = { kind: "focus" as const, text: "x", prs: [{ ...MR, title: "", body: "", base: "main", head: "h", state: "opened", merged: false, mergeCommitSha: null, changedFiles: "1" }], run: null };
  const access = copyAccess({ scope, merge: { url: MR.url, top: "/r/pr-53", dir: "/r/pr-53", base: "main", commit: HEAD_SHA, alreadyMerged: false } }, "/r/cli.js");
  assert.deepEqual(access?.addDirs, ["/r/pr-53"]);
  assert.deepEqual(access?.allowedTools, prToolNames());
  assert.equal(copyAccess({ scope: { kind: "focus", text: "x", prs: [], run: null }, merge: null }), null);
  const older = { kind: "focus" as const, text: "x", prs: [{ url: "https://github.com/a/b/pull/1", owner: "a", repo: "b", number: 1, headSha: HEAD_SHA } as never], run: null };
  assert.equal(copyAccess({ scope: older, merge: null }), null);
});
