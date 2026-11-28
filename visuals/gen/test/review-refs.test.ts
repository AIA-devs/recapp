import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkRefs } from "../src/refs.js";
import { git } from "../src/util.js";
import { tempDir } from "./helpers.js";

const BEFORE = `export function keep () {
  return 1
}

export function legacyLimit (body) {
  return body.length
}
`;

const AFTER = `export function keep () {
  return 1
}
`;

const OTHER = `import { db } from './db'

export function readOrder (id) {
  return db.query(id)
}

export function writeOrder (order) {
  const row = toRow(order)
  return db.insert(row)
}
`;

async function history(): Promise<{ root: string; base: string }> {
  const root = await tempDir("visuals-gen-review-refs-");
  await git(root, ["init", "--quiet"]);
  await git(root, ["config", "user.email", "review@example.com"]);
  await git(root, ["config", "user.name", "review"]);
  await mkdir(join(root, "lib"), { recursive: true });
  await writeFile(join(root, "lib", "limit.js"), BEFORE);
  await writeFile(join(root, "lib", "old-name.js"), OTHER);
  await git(root, ["add", "."]);
  await git(root, ["commit", "--quiet", "-m", "before"]);
  const base = (await git(root, ["rev-parse", "HEAD"])).trim();
  await writeFile(join(root, "lib", "limit.js"), AFTER);
  await git(root, ["mv", "lib/old-name.js", "lib/orders.js"]);
  await git(root, ["commit", "--quiet", "-am", "after"]);
  return { root, base };
}

function flow(nodes: unknown[], steps: unknown[] = [{ say: "s" }]): unknown {
  return { template: "flow", title: "t", nodes, steps };
}

describe("review: code reference check", () => {
  it("looks up a removed function at the commit before when its file still exists", async () => {
    const { root, base } = await history();
    const scene = flow([{ id: "legacy", kind: "function", label: "legacyLimit", change: "removed", ref: [{ file: "lib/limit.js", line: 5, symbol: "legacyLimit" }] }]);
    const [check] = await checkRefs(scene, { root, base });
    expect(check?.problem).toBeUndefined();
    expect(check?.ok).toBe(true);
    await rm(root, { recursive: true, force: true });
  });

  it("treats an object removed by a step's mark like one with change: removed", async () => {
    const { root, base } = await history();
    const scene = flow(
      [{ id: "legacy", kind: "function", label: "legacyLimit", ref: [{ file: "lib/limit.js", line: 5, symbol: "legacyLimit" }] }],
      [{ say: "before" }, { say: "the work removes it", mark: { legacy: "removed" } }],
    );
    const [check] = await checkRefs(scene, { root, base });
    expect(check?.ok).toBe(true);
    await rm(root, { recursive: true, force: true });
  });

  it("finds a renamed file only under its new path, and a removed object under its old path", async () => {
    const { root, base } = await history();
    const scene = flow([
      { id: "stale", kind: "function", label: "readOrder", change: "changed", ref: [{ file: "lib/old-name.js", line: 3, symbol: "readOrder" }] },
      { id: "renamed", kind: "function", label: "readOrder", change: "changed", ref: [{ file: "lib/orders.js", line: 3, symbol: "readOrder" }] },
      { id: "gone", kind: "function", label: "readOrder", change: "removed", ref: [{ file: "lib/old-name.js", line: 3, symbol: "readOrder" }] },
    ]);
    const checks = await checkRefs(scene, { root, base });
    expect(checks.map((check) => check.ok)).toEqual([false, true, true]);
    await rm(root, { recursive: true, force: true });
  });

  it("rejects a line that is only near a use of the symbol, not its definition (RUBRIC T3)", async () => {
    const { root } = await history();
    const scene = flow([{ id: "db", kind: "database", label: "db", ref: [{ file: "lib/orders.js", line: 9, symbol: "db" }] }]);
    const [check] = await checkRefs(scene, { root });
    expect(check?.ok).toBe(false);
    await rm(root, { recursive: true, force: true });
  });

  it("rejects a qualified symbol whose owner does not exist and whose last part is only called, never defined", async () => {
    const { root } = await history();
    const scene = flow([{ id: "row", kind: "function", label: "toRow", ref: [{ file: "lib/orders.js", line: 8, symbol: "Orders.toRow" }] }]);
    const [check] = await checkRefs(scene, { root });
    expect(check?.ok).toBe(false);
    await rm(root, { recursive: true, force: true });
  });
});
