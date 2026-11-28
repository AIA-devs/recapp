import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gatherGitChanges, rank, renderContext } from "../src/context.js";
import { git } from "../src/util.js";
import { tempDir } from "./helpers.js";

async function commit(root: string, message: string): Promise<string> {
  await git(root, ["add", "-A"]);
  await git(root, ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "--quiet", "-m", message]);
  return (await git(root, ["rev-parse", "HEAD"])).trim();
}

async function sample(): Promise<{ root: string; base: string; head: string }> {
  const root = await tempDir("visuals-gen-ctx-");
  await git(root, ["init", "--quiet"]);
  await mkdir(join(root, "src"), { recursive: true });
  await mkdir(join(root, "test"), { recursive: true });
  await writeFile(join(root, "src", "worker.ts"), "export function stop() {\n  scheduler.stop();\n  throw new Stop();\n}\n");
  await writeFile(join(root, "test", "worker.test.ts"), "it('stops', () => {});\n");
  await writeFile(join(root, "package-lock.json"), '{"lockfileVersion":3}\n');
  const base = await commit(root, "base");
  await writeFile(join(root, "src", "worker.ts"), "export function stop() {\n  throw new Stop();\n}\n");
  await writeFile(join(root, "src", "queue.ts"), "export const queue = [];\n");
  await writeFile(join(root, "test", "worker.test.ts"), "it('stops at once', () => {});\n");
  await writeFile(join(root, "package-lock.json"), '{"lockfileVersion":3,"packages":{}}\n');
  const head = await commit(root, "Stop the worker at once\n\nThe scheduler is stopped in teardown.");
  return { root, base, head };
}

describe("context", () => {
  it("gathers the changed files, the diff, the sources with line numbers and the commit messages", async () => {
    const { root, base, head } = await sample();
    const changes = await gatherGitChanges(root, base, head);
    expect(changes.files?.map((file) => [file.path, file.status])).toEqual([
      ["package-lock.json", "modified"],
      ["src/queue.ts", "added"],
      ["src/worker.ts", "modified"],
      ["test/worker.test.ts", "modified"],
    ]);
    const diff = changes.diff ?? "";
    expect(diff.indexOf("src/worker.ts")).toBeLessThan(diff.indexOf("test/worker.test.ts"));
    expect(diff).toContain("-  scheduler.stop();");
    expect(diff).toContain("# package-lock.json: modified, 1 lines added, 1 removed (diff left out: generated or binary)");
    expect(changes.sources?.map((source) => source.path)).toEqual(["src/queue.ts", "src/worker.ts", "test/worker.test.ts"]);
    expect(changes.sources?.find((source) => source.path === "src/worker.ts")?.content.split("\n")[1]).toBe("2|   throw new Stop();");
    expect(changes.commits).toEqual(["Stop the worker at once\n\nThe scheduler is stopped in teardown."]);
  });

  it("keeps the diff within its budget and says what it left out", async () => {
    const { root, base, head } = await sample();
    const changes = await gatherGitChanges(root, base, head, { maxDiffChars: 200 });
    expect(changes.diffTruncated).toBe(true);
    expect(changes.diff).toContain("diff left out to keep the context small");
  });

  it("ranks sources before tests before docs before generated files", () => {
    expect([rank("src/a.ts"), rank("tests/test_a.py"), rank("README.md"), rank("pnpm-lock.yaml"), rank("logo.png")]).toEqual([1, 2, 3, 4, 4]);
  });

  it("renders the context the model reads", () => {
    const text = renderContext({
      asked: "Fix the lost jobs.",
      done: "Raised at once.",
      repo: { url: "https://github.com/rq/rq", base: "aaa", head: "bbb", change: "PR 1" },
      files: [{ path: "rq/worker.py", status: "modified", additions: 0, deletions: 2 }],
      diff: "-x",
      sources: [{ path: "rq/worker.py", content: "1| x", truncated: true }],
      commits: ["Fix it"],
      notes: "Look at the scheduler.",
    });
    for (const part of ["## What the person asked", "Fix the lost jobs.", "## What was done", "- Repository: https://github.com/rq/rq", "| rq/worker.py | modified | 0 | 2 |", "```diff\n-x\n```", "### rq/worker.py (first part only)", "- Fix it", "## Notes"]) {
      expect(text).toContain(part);
    }
  });
});
