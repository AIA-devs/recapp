import assert from "node:assert/strict";
import { test } from "node:test";
import type { RecapSummary } from "../recap.js";
import { countBelow, familyOf, type FamilyNode } from "./family.js";

function summary(id: string, parent: string | null, minute = 0): RecapSummary {
  return {
    id,
    createdAt: new Date(Date.UTC(2026, 0, 1, 12, minute)).toISOString(),
    agent: "claude",
    cwd: "/work/app",
    title: id,
    focus: null,
    status: "ready",
    durationMs: 60_000,
    stage: null,
    parent,
    anchor: parent === null ? null : { time: 1000, pointIndex: 0, pointTitle: "Start", element: null },
    asked: null,
  };
}

function shape(node: FamilyNode): unknown {
  return node.children.length === 0 ? node.recap.id : [node.recap.id, ...node.children.map(shape)];
}

test("a recap with no relatives is a family of one", () => {
  const family = familyOf([summary("a", null), summary("z", null)], "a");
  assert.ok(family);
  assert.equal(family.root.recap.id, "a");
  assert.equal(family.current, family.root);
  assert.deepEqual(family.ancestors, []);
  assert.equal(countBelow(family.root), 0);
});

test("nests the children under their parents, oldest first", () => {
  const recaps = [summary("late", "root", 30), summary("deep", "early", 40), summary("root", null), summary("early", "root", 10)];
  const family = familyOf(recaps, "root");
  assert.ok(family);
  assert.deepEqual(shape(family.root), ["root", ["early", "deep"], "late"]);
  assert.equal(countBelow(family.root), 3);
});

test("orders recaps made at the same moment by their id", () => {
  const family = familyOf([summary("root", null), summary("b", "root", 5), summary("a", "root", 5)], "root");
  assert.deepEqual(family && shape(family.root), ["root", "a", "b"]);
});

test("shows the whole family from any recap in it, with the way up to the root", () => {
  const recaps = [summary("root", null), summary("one", "root", 1), summary("two", "one", 2), summary("sibling", "root", 3), summary("other", null, 4)];
  const family = familyOf(recaps, "two");
  assert.ok(family);
  assert.deepEqual(shape(family.root), ["root", ["one", "two"], "sibling"]);
  assert.equal(family.current.recap.id, "two");
  assert.deepEqual(
    family.ancestors.map((recap) => recap.id),
    ["root", "one"],
  );
  assert.equal(countBelow(family.current), 0);
});

test("counts what is below the current recap, not the whole family", () => {
  const recaps = [summary("root", null), summary("one", "root", 1), summary("two", "one", 2), summary("three", "one", 3)];
  const family = familyOf(recaps, "one");
  assert.equal(family && countBelow(family.current), 2);
  assert.equal(family && countBelow(family.root), 3);
});

test("takes the highest recap it can reach for the root when a parent is missing", () => {
  const family = familyOf([summary("one", "gone", 1), summary("two", "one", 2)], "two");
  assert.ok(family);
  assert.equal(family.root.recap.id, "one");
  assert.deepEqual(
    family.ancestors.map((recap) => recap.id),
    ["one"],
  );
});

test("does not loop when recaps point at each other", () => {
  const recaps = [summary("a", "b", 1), summary("b", "a", 2), summary("self", "self", 3)];
  const family = familyOf(recaps, "a");
  assert.ok(family);
  assert.deepEqual(shape(family.root), ["b", "a"]);
  assert.equal(family.current.recap.id, "a");
  assert.equal(familyOf(recaps, "self")?.root.recap.id, "self");
});

test("has no family for a recap it does not list", () => {
  assert.equal(familyOf([summary("a", null)], "missing"), null);
  assert.equal(familyOf([], "a"), null);
});

test("a failed recap of a part asked for again is left out for the newer try, unless it is the one open", () => {
  const failed = { ...summary("old", "root", 5), status: "failed" as const, asked: "the queue" };
  const retry = { ...summary("new", "root", 9), asked: "the queue" };
  const other = { ...summary("else", "root", 7), status: "failed" as const, asked: "the store" };
  const recaps = [summary("root", null), failed, retry, other];
  assert.deepEqual(shape(familyOf(recaps, "root")?.root as FamilyNode), ["root", "else", "new"]);
  assert.deepEqual(shape(familyOf(recaps, "old")?.root as FamilyNode), ["root", "old", "else", "new"]);
});
