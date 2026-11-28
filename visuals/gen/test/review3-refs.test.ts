import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkRefs } from "../src/refs.js";
import { git } from "../src/util.js";
import { tempDir } from "./helpers.js";

const MODELS_BEFORE = `from sqlalchemy import Boolean, Column, Integer


class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True)
    refunded = Column(Boolean, default=False)


class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True)
`;

const MODELS_AFTER = `from sqlalchemy import Column, Integer, Numeric


class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True)
    refunded_total = Column(Numeric, default=0)


class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True)
`;

const VIEW_BEFORE = `export function Toolbar () {
  return null
}

export function LegacyExport () {
  return null
}
`;

const VIEW_AFTER = `export function Toolbar () {
  return null
}
`;

async function repo(): Promise<{ root: string; base: string }> {
  const root = await tempDir("visuals-gen-review3-refs-");
  await git(root, ["init", "--quiet"]);
  await git(root, ["config", "user.email", "review@example.com"]);
  await git(root, ["config", "user.name", "review"]);
  await mkdir(join(root, "app"), { recursive: true });
  await writeFile(join(root, "app", "models.py"), MODELS_BEFORE);
  await writeFile(join(root, "app", "view.ts"), VIEW_BEFORE);
  await git(root, ["add", "."]);
  await git(root, ["commit", "--quiet", "-m", "before"]);
  const base = (await git(root, ["rev-parse", "HEAD"])).trim();
  await writeFile(join(root, "app", "models.py"), MODELS_AFTER);
  await writeFile(join(root, "app", "view.ts"), VIEW_AFTER);
  await git(root, ["commit", "--quiet", "-am", "after"]);
  return { root, base };
}

const refunded = { file: "app/models.py", line: 7, symbol: "Order.refunded" };

function schema(field: Record<string, unknown>, steps: unknown[]): Record<string, unknown> {
  return {
    template: "schema",
    title: "t",
    entities: [
      { id: "orders", label: "orders", fields: [{ id: "id", label: "id" }, field] },
      { id: "customers", label: "customers", fields: [{ id: "id", label: "id" }] },
    ],
    steps,
  };
}

describe("review 3: references of the nine templates to code the work removed", () => {
  it("checks a schema field that a step marks removed at the commit before, as it does for one with change removed", async () => {
    const { root, base } = await repo();
    const byChange = await checkRefs(schema({ id: "refunded", label: "refunded", change: "removed", ref: [refunded] }, [{ say: "s" }]), { root, base });
    expect(byChange.map((check) => [check.ok, check.side])).toEqual([[true, "base"]]);
    const byMark = await checkRefs(schema({ id: "refunded", label: "refunded", ref: [refunded] }, [{ say: "s" }, { say: "gone", mark: { "orders.refunded": "removed" } }]), { root, base });
    expect(byMark.map((check) => [check.ok, check.side])).toEqual([[true, "base"]]);
  });

  it("checks a tree node and its children at the commit before when a step marks the node removed", async () => {
    const { root, base } = await repo();
    const scene = {
      template: "tree",
      title: "t",
      look: "list",
      nodes: [{ id: "app", kind: "folder", label: "app", children: [{ id: "view-ts", kind: "file", label: "view.ts", children: [{ id: "legacy", kind: "function", label: "LegacyExport", ref: [{ file: "app/view.ts", line: 5, symbol: "LegacyExport" }] }] }] }],
      steps: [{ say: "s" }, { say: "gone", mark: { "view-ts": "removed" } }],
    };
    const checks = await checkRefs(scene, { root, base });
    expect(checks.map((check) => [check.ok, check.side])).toEqual([[true, "base"]]);
  });

  it("checks a layout region and a code block that a step marks removed at the commit before", async () => {
    const { root, base } = await repo();
    const legacy = { file: "app/view.ts", line: 5, symbol: "LegacyExport" };
    const layout = { template: "layout", title: "t", screen: { id: "page", label: "Page", children: [{ id: "export", kind: "button", label: "Export", ref: [legacy] }] }, steps: [{ say: "s" }, { say: "gone", mark: { export: "removed" } }] };
    const code = { template: "code", title: "t", panes: [{ id: "view", label: "app/view.ts", lines: [{ id: "legacy", lines: ["export function LegacyExport () {"], ref: [legacy] }] }], steps: [{ say: "s" }, { say: "gone", mark: { legacy: "removed" } }] };
    const checks = [...(await checkRefs(layout, { root, base })), ...(await checkRefs(code, { root, base }))];
    expect(checks.map((check) => [check.ok, check.side])).toEqual([
      [true, "base"],
      [true, "base"],
    ]);
  });

  it("checks a states transition with a derived id that a step marks removed at the commit before", async () => {
    const { root, base } = await repo();
    const scene = {
      template: "states",
      title: "t",
      states: [{ id: "open", label: "Open" }, { id: "refunded", label: "Refunded" }, { id: "closed", label: "Closed" }],
      transitions: [{ from: "open", to: "refunded", label: "refund", ref: [refunded] }],
      steps: [{ say: "s" }, { say: "gone", mark: { "open->refunded": "removed" } }],
    };
    const checks = await checkRefs(scene, { root, base });
    expect(checks.map((check) => [check.ok, check.side])).toEqual([[true, "base"]]);
  });
});
