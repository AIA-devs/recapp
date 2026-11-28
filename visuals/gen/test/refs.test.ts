import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { blockEnd, checkRefs, refIssues } from "../src/refs.js";
import { git } from "../src/util.js";
import { tempDir } from "./helpers.js";

const PYTHON = `class Worker:
    def _shutdown(self):
        if self.busy:
            self.stop_scheduler()
        else:
            raise StopRequested()

    def work(
        self,
        burst=False,
    ) -> bool:
        try:
            self.loop()
        finally:
            self.teardown()
`;

const JS = `function rawBody (request, reply, options, done) {
  const limit = options.limit
  payload.on('data', onData)
  function onData (chunk) {
    received += chunk.length
  }
}

function other () {}
`;

async function repo(): Promise<string> {
  const root = await tempDir("visuals-gen-refs-");
  await mkdir(join(root, "rq"), { recursive: true });
  await mkdir(join(root, "lib"), { recursive: true });
  await writeFile(join(root, "rq", "worker.py"), PYTHON);
  await writeFile(join(root, "lib", "body.js"), JS);
  return root;
}

function scene(refs: unknown[]): unknown {
  return { template: "flow", title: "t", nodes: refs.map((ref, index) => ({ id: `n${index}`, kind: "function", label: "x", ref: [ref] })), steps: [{ say: "s", focus: ["ignored"] }] };
}

describe("code reference check", () => {
  it("finds a symbol at its definition line", async () => {
    const root = await repo();
    const checks = await checkRefs(scene([{ file: "rq/worker.py", line: 2, symbol: "Worker._shutdown" }, { file: "lib/body.js", symbol: "rawBody" }]), { root, changedFiles: ["lib/body.js"] });
    expect(checks.map((check) => check.ok)).toEqual([true, true]);
    expect(checks.map((check) => check.inDiff)).toEqual([false, true]);
    expect(checks[0]?.path).toBe("nodes[0].ref[0]");
  });

  it("accepts a line inside the body of the named function, in Python and in JavaScript", async () => {
    const root = await repo();
    const checks = await checkRefs(
      scene([
        { file: "rq/worker.py", line: 15, symbol: "work" },
        { file: "lib/body.js", line: 5, symbol: "rawBody" },
        { file: "lib/body.js", line: 9, symbol: "rawBody" },
      ]),
      { root },
    );
    expect(checks.map((check) => check.ok)).toEqual([true, true, false]);
    expect(checks[2]?.problem).toContain('neither at "rawBody" nor inside its body');
    expect(checks[2]?.hint).toContain("such as 1");
  });

  it("reports a missing file, a line past the end, a missing symbol and a path outside the repository", async () => {
    const root = await repo();
    const checks = await checkRefs(
      scene([
        { file: "rq/missing.py" },
        { file: "lib/body.js", line: 400 },
        { file: "lib/body.js", symbol: "decodeOnce" },
        { file: "../etc/passwd" },
        { file: "./lib/body.js", symbol: "onData" },
      ]),
      { root },
    );
    expect(checks.map((check) => check.ok)).toEqual([false, false, false, false, true]);
    expect(checks[0]?.problem).toContain('"rq/missing.py" does not exist');
    expect(checks[1]?.problem).toContain("past the end");
    expect(checks[2]?.problem).toContain('"decodeOnce" does not occur');
    expect(checks[3]?.problem).toContain("not a path relative");
    expect(refIssues(checks).map((issue) => issue.path)).toEqual(["nodes[0].ref[0]", "nodes[1].ref[0]", "nodes[2].ref[0]", "nodes[3].ref[0]"]);
  });

  it("looks up the refs of a removed object at the commit before the change", async () => {
    const root = await repo();
    await git(root, ["init", "--quiet"]);
    await git(root, ["-c", "user.email=t@t", "-c", "user.name=t", "add", "."]);
    await git(root, ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "--quiet", "-m", "base"]);
    const base = (await git(root, ["rev-parse", "HEAD"])).trim();
    await rm(join(root, "lib", "body.js"));
    const removed = { template: "flow", title: "t", nodes: [{ id: "old", kind: "function", label: "old", change: "removed", ref: [{ file: "lib/body.js", symbol: "rawBody" }] }], steps: [] };
    expect((await checkRefs(removed, { root, base }))[0]?.ok).toBe(true);
    expect((await checkRefs(removed, { root }))[0]).toMatchObject({ ok: true, unchecked: true, hint: expect.stringContaining("commit before the change is not known") });
  });

  it("finds the end of an indented block", () => {
    const lines = PYTHON.split("\n");
    expect(blockEnd(lines, 1)).toBe(5);
    expect(blockEnd(lines, 7)).toBe(14);
  });
});
