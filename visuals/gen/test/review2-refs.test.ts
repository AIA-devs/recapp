import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkRefs } from "../src/refs.js";
import { git } from "../src/util.js";
import { tempDir } from "./helpers.js";

const TWICE = `export class Reader {
  handle (job) {
    return job.read()
  }
}

export class Writer {
  handle (job) {
    return job.write()
  }
}
`;

const CALLER = `import { toRow } from './rows'
import { stopScheduler } from './scheduler'

export function save (order) {
  toRow(order)
  stopScheduler()
  return order
}
`;

const SHAPES = `@app.get("/items")
def read_items():
    return []


class Worker:
    def stop_scheduler(self):
        self.scheduler = None
`;

const GO = `package middleware

func (m *Middleware) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	walkXFF(r)
}

func walkXFF(r *http.Request) string {
	return ""
}
`;

const BEFORE_RENAME = `export function keep () {
  return 1
}

export function legacy () {
  return 2
}
`;

const AFTER_RENAME = `export function keep () {
  return 1
}
`;

async function repo(): Promise<{ root: string; base: string }> {
  const root = await tempDir("visuals-gen-review2-refs-");
  await git(root, ["init", "--quiet"]);
  await git(root, ["config", "user.email", "review@example.com"]);
  await git(root, ["config", "user.name", "review"]);
  await mkdir(join(root, "lib"), { recursive: true });
  await writeFile(join(root, "lib", "twice.js"), TWICE);
  await writeFile(join(root, "lib", "caller.js"), CALLER);
  await writeFile(join(root, "lib", "shapes.py"), SHAPES);
  await writeFile(join(root, "lib", "xff.go"), GO);
  await writeFile(join(root, "lib", "old.js"), BEFORE_RENAME);
  await git(root, ["add", "."]);
  await git(root, ["commit", "--quiet", "-m", "before"]);
  const base = (await git(root, ["rev-parse", "HEAD"])).trim();
  await git(root, ["mv", "lib/old.js", "lib/new.js"]);
  await writeFile(join(root, "lib", "new.js"), AFTER_RENAME);
  await git(root, ["commit", "--quiet", "-am", "after"]);
  return { root, base };
}

const flow = (nodes: unknown[], steps: unknown[] = [{ say: "s" }]) => ({ template: "flow", title: "t", nodes, steps });
const node = (id: string, ref: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ id, kind: "function", label: id, ...extra, ref: [ref] });

describe("review 2: code references (F7)", () => {
  it("rejects a qualified symbol whose line is at the same name defined in another class", async () => {
    const { root } = await repo();
    const [check] = await checkRefs(flow([node("w", { file: "lib/twice.js", line: 2, symbol: "Writer.handle" })]), { root });
    expect(check?.ok).toBe(false);
  });

  it("does not count a call written at the start of a line as the definition of the function it calls", async () => {
    const { root } = await repo();
    const checks = await checkRefs(
      flow([node("row", { file: "lib/caller.js", line: 5, symbol: "toRow" }), node("stop", { file: "lib/caller.js", line: 6, symbol: "stopScheduler" })]),
      { root },
    );
    expect(checks.map((check) => check.ok)).toEqual([false, false]);
  });

  it("finds definitions in Python, Go and JavaScript class bodies", async () => {
    const { root } = await repo();
    const checks = await checkRefs(
      flow([
        node("items", { file: "lib/shapes.py", line: 1, symbol: "read_items" }),
        node("stop", { file: "lib/shapes.py", line: 7, symbol: "Worker.stop_scheduler" }),
        node("serve", { file: "lib/xff.go", line: 3, symbol: "Middleware.ServeHTTP" }),
        node("walk", { file: "lib/xff.go", line: 7, symbol: "walkXFF" }),
        node("reader", { file: "lib/twice.js", line: 2, symbol: "Reader.handle" }),
      ]),
      { root },
    );
    expect(checks.map((check) => `${check.ref.symbol}: ${check.ok ? "ok" : check.problem}`)).toEqual(checks.map((check) => `${check.ref.symbol}: ok`));
  });

  it("looks a function removed from a renamed file up under the old path at the commit before", async () => {
    const { root, base } = await repo();
    const checks = await checkRefs(
      flow(
        [node("gone", { file: "lib/old.js", line: 5, symbol: "legacy" }, { change: "removed" }), node("marked", { file: "lib/old.js", line: 5, symbol: "legacy" })],
        [{ say: "s" }, { say: "removed", mark: { marked: "removed" } }],
      ),
      { root, base },
    );
    expect(checks.map((check) => [check.ok, check.side])).toEqual([
      [true, "base"],
      [true, "base"],
    ]);
  });

  it("checks the parts of a removed node at the commit before too", async () => {
    const { root, base } = await repo();
    const scene = flow([{ id: "old", kind: "service", label: "old", change: "removed", inside: { nodes: [node("legacy", { file: "lib/old.js", line: 5, symbol: "legacy" })] } }]);
    const [check] = await checkRefs(scene, { root, base });
    expect(check?.ok).toBe(true);
  });

  it("does not report a correct reference to removed code as broken when the commit before is not known", async () => {
    const { root } = await repo();
    const [check] = await checkRefs(flow([node("gone", { file: "lib/old.js", line: 5, symbol: "legacy" }, { change: "removed" })]), { root });
    expect(check?.ok === true || /commit before/i.test(`${check?.problem} ${check?.hint}`)).toBe(true);
  });
});
