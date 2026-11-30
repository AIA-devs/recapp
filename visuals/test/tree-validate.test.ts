import { describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { validateVisual } from "../src/delivery.js";
import { clone, example, expectClean, expectError, expectValid, expectWarning, issuesOf, type Json } from "./helpers.js";
import { callTreeScene, filesScene, node, nodes, onlyStep } from "./tree-fixtures.js";
import { visualOf } from "./selection-fixtures.js";

describe("tree: the examples and the base scenes", () => {
  it.each(["tree-refund-files", "tree-orders-call-tree"])("%s is valid without warnings, as a scene and as a visual", (name) => {
    expectClean(example(name));
    const result = validateVisual(visualOf(example(name)));
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("the base scenes are clean", () => {
    expectClean(filesScene());
    expectClean(callTreeScene());
  });

  it("normalises the defaults: look, kind and children", () => {
    const scene: Json = { version: 1, template: "tree", title: "Bare", nodes: [{ id: "a", label: "A", children: [{ id: "b", label: "B" }] }], steps: [{}] };
    const value = expectValid(scene).value as unknown as Json;
    expect(value["look"]).toBe("list");
    const root = (value["nodes"] as Json[])[0] as Json;
    expect(root["kind"]).toBe("generic");
    expect((root["children"] as Json[])[0]?.["children"]).toEqual([]);
  });
});

describe("tree: errors of section 14", () => {
  it("an id used twice, at any depth", () => {
    const scene = filesScene();
    node(scene, 0, 1)["id"] = "a1";
    const issue = expectError(scene, "nodes[0].children[1].id", /Id "a1" is used at nodes\[0\]\.children\[0\]\.children\[0\] and at nodes\[0\]\.children\[1\]/);
    expect(issue.hint).toBe('Ids are unique in the whole tree. Rename one, for example "src-a1".');
  });

  it("an unknown look or kind", () => {
    const scene = filesScene();
    scene["look"] = "grid";
    expect(expectError(scene, "look", /Unknown look "grid"\./).hint).toBe('Use "list" or "tree".');
    const other = filesScene();
    node(other, 0, 0)["kind"] = "dir";
    const issue = expectError(other, "nodes[0].children[0].kind", /Unknown kind "dir"\./);
    expect(issue.hint).toBe('Use "folder", "file", "module", "component", "function" or "generic".');
  });

  it("collapsed on a node without children, even when false", () => {
    const scene = filesScene();
    node(scene, 0, 2)["collapsed"] = true;
    const issue = expectError(scene, "nodes[0].children[2].collapsed", /"collapsed" is set on "rest", which has no children\./);
    expect(issue.hint).toBe('Remove "collapsed", or give the node children.');
    node(scene, 0, 2)["collapsed"] = false;
    expectError(scene, "nodes[0].children[2].collapsed");
  });

  it("expand or collapse names a node without children, or no node, or both", () => {
    const leaf = onlyStep({ expand: ["a1"] });
    const issue = expectError(leaf, "steps[1].expand[0]", /Step 1 expands "a1", which has no children\./);
    expect(issue.hint).toBe('Expand its parent "a" to show it.');
    const root = onlyStep({ collapse: ["rest"] });
    expect(expectError(root, "steps[1].collapse[0]", /Step 1 collapses "rest", which has no children\./).hint).toBe('Expand its parent "src" to show it.');
    const unknown = onlyStep({ expand: ["bb"] });
    const missing = expectError(unknown, "steps[1].expand[0]", /No node with id "bb"\./);
    expect(missing.hint).toBe('Did you mean "b"?');
    const both = onlyStep({ expand: ["a"], collapse: ["a"] });
    const clash = expectError(both, "steps[1].collapse[0]", /Step 1 both expands and collapses "a"\./);
    expect(clash.hint).toBe("Keep one of them.");
  });

  it("show of a node whose ancestor is hidden there, but not of one under a collapsed ancestor", () => {
    const hidden = onlyStep({ show: ["d1"] });
    const issue = expectError(hidden, "steps[1].show[0]", /Step 1 shows "d1", but its ancestor "docs" is hidden there\./);
    expect(issue.hint).toBe('Show "docs" in this step or earlier.');
    const together = onlyStep({ show: ["docs", "d1"] });
    expect(issuesOf(validateScene(together))).toEqual([]);
    const collapsed = onlyStep({ show: ["b1"] });
    node(collapsed, 0, 1, 0)["hidden"] = true;
    expectClean(collapsed);
  });

  it("focus, pulse, callout and camera name a node under a collapsed ancestor", () => {
    const later = [{ expand: ["b"] }];
    for (const field of ["focus", "pulse"] as const) {
      const issue = expectError(onlyStep({ [field]: ["b1"] }, later), `steps[1].${field}[0]`, /"b1" is not drawn at step 1: its ancestor "b" is collapsed\./);
      expect(issue.hint).toBe('Expand "b" in this step or earlier. "b1" is drawn from step 2 on.');
    }
    expectError(onlyStep({ camera: ["b1"] }, later), "steps[1].camera[0]", /"b1" is not drawn at step 1: its ancestor "b" is collapsed\./);
    expectError(onlyStep({ callout: [{ at: "b1", text: "Hi" }] }, later), "steps[1].callout[0].at", /"b1" is not drawn at step 1: its ancestor "b" is collapsed\./);
    expect(expectError(onlyStep({ focus: ["b1"] }), "steps[1].focus[0]").hint).toBe('Expand "b" in this step or earlier.');
    expectClean(onlyStep({ expand: ["b"], focus: ["b1"] }));
  });

  it("names the outermost collapsed ancestor and lists them all", () => {
    const scene = onlyStep({ focus: ["x1"] }, [], withNested());
    const issue = expectError(scene, "steps[1].focus[0]", /"x1" is not drawn at step 1: its ancestor "a" is collapsed\./);
    expect(issue.hint).toBe('Expand "a", "x" in this step or earlier.');
  });

  it("a depth over the limit", () => {
    let leaf: Json = { id: "n9", label: "deep" };
    for (let i = 8; i >= 0; i--) leaf = { id: `n${String(i)}`, label: `N${String(i)}`, children: [leaf] };
    const scene: Json = { version: 1, template: "tree", title: "Deep", nodes: [leaf], steps: [{}] };
    const issue = expectError(scene, `nodes[0]${".children[0]".repeat(9)}.id`, /"n9" is at depth 9\./);
    expect(issue.hint).toContain("A tree has at most depth 8.");
  });

  it("a step with more than 20 ids in expand and collapse", () => {
    const scene = filesScene();
    (scene["steps"] as Json[])[1] = { expand: Array.from({ length: 21 }, () => "a") };
    expectError(scene, "steps[1]", /21 nodes; the limit is 20/);
  });

  it("an unknown field, or a node with the wrong shape, is refused by the schema", () => {
    const scene = filesScene();
    node(scene, 0, 0)["colour"] = "red";
    expect(issuesOf(validateScene(scene)).length).toBeGreaterThan(0);
    const empty = filesScene();
    empty["nodes"] = [];
    expect(issuesOf(validateScene(empty)).length).toBeGreaterThan(0);
  });
});

describe("tree: warnings of section 14", () => {
  it("expand of an expanded node, collapse of a collapsed one", () => {
    const expanded = onlyStep({ expand: ["src"] });
    expect(expectWarning(expanded, "steps[1].expand[0]", /Step 1 expands "src", which is already expanded\./).hint).toBe('Remove it from "expand".');
    const collapsed = onlyStep({ collapse: ["b"] });
    expectWarning(collapsed, "steps[1].collapse[0]", /Step 1 collapses "b", which is already collapsed\./);
  });

  it("a file with children", () => {
    const scene = filesScene();
    node(scene, 0, 0)["kind"] = "file";
    expectWarning(scene, "nodes[0].children[0].kind", /"a" is a file with children\. Did you mean the kind "folder" or "module"\?/);
  });

  it("the recommended limits", () => {
    const wide = filesScene();
    const children: Json[] = Array.from({ length: 9 }, (_, i) => ({ id: `w${String(i)}`, label: `W${String(i)}` }));
    node(wide, 0, 0)["children"] = children;
    expectWarning(wide, "nodes[0].children[0].children", /9 children of "a"; up to 8 reads best\./);
    const roots = filesScene();
    const extra: Json[] = [1, 2].map((i) => ({ id: `r${String(i)}`, label: `R${String(i)}` }));
    roots["nodes"] = [...nodes(roots), ...extra];
    expectWarning(roots, "nodes", /4 roots; up to 3 reads best\./);
    const deep = filesScene();
    node(deep, 0, 0, 1)["children"] = [{ id: "x1", label: "x", children: [{ id: "x2", label: "y", children: [{ id: "x3", label: "z" }] }] }];
    expectWarning(deep, "nodes[0].children[0].children[1].children[0].children[0].children[0].id", /"x3" is at depth 5; up to 4 reads best\./);
  });

  it("more than 30 nodes, and more than 5 on a level in the tree look", () => {
    const many = filesScene();
    node(many, 0, 2)["children"] = Array.from({ length: 24 }, (_, i) => ({ id: `m${String(i)}`, label: `M${String(i)}` }));
    node(many, 0, 1)["children"] = Array.from({ length: 8 }, (_, i) => ({ id: `n${String(i)}`, label: `N${String(i)}` }));
    node(many, 0, 1)["collapsed"] = undefined;
    expectWarning(many, "nodes", /nodes; up to 30 reads best\./);
    const level = callTreeScene();
    node(level, 0)["children"] = Array.from({ length: 6 }, (_, i) => ({ id: `c${String(i)}`, label: `C${String(i)}` }));
    (level["steps"] as Json[]).splice(1);
    expectWarning(level, "nodes", /6 nodes at depth 1 in the tree look; up to 5 reads best\./);
    const hard = callTreeScene();
    node(hard, 0)["children"] = Array.from({ length: 17 }, (_, i) => ({ id: `c${String(i)}`, label: `C${String(i)}` }));
    (hard["steps"] as Json[]).splice(1);
    expectError(hard, "nodes", /17 nodes at depth 1 in the tree look; the limit is 16\./);
  });

  it("the label and sublabel of the tree look read best up to 20 characters; the list look up to 28 and 32", () => {
    const long = callTreeScene();
    node(long, 0)["label"] = "a label of twenty-one";
    expectWarning(long, "nodes[0].label", /The label is 21 characters long; up to 20 reads best\./);
    const list = filesScene();
    node(list, 0)["label"] = "a label of twenty-one";
    expect(validateScene(list).warnings).toEqual([]);
  });

  it("the size budget, in label sizes, for the list look and the tree look", () => {
    const list = onlyStep({ set: { rest: { badge: "b".repeat(24) } }, callout: [{ at: "rest", text: "Nothing here changed" }] });
    node(list, 0, 2)["sublabel"] = "x".repeat(60);
    node(list, 0, 2)["label"] = "y".repeat(60);
    const warning = validateScene(list).warnings.find((issue) => /At "all" the picture would be/.test(issue.message));
    expect(warning?.message).toMatch(/\d+ label sizes wide \(the budget is 110\)/);
    expect(warning?.hint).toContain("Shorten the labels and sublabels");
    const tree = callTreeScene();
    node(tree, 0)["children"] = ["p", "q", "r", "s"].map((id) => ({ id, label: id.repeat(60) }));
    (tree["steps"] as Json[]).splice(1, 2);
    const wide = validateScene(tree).warnings.find((issue) => /At "all" the picture would be/.test(issue.message));
    expect(wide?.message).toMatch(/label sizes wide/);
    expect(wide?.hint).toContain("collapse a subtree");
  });

  it("an unchanged scene stays clean after a round trip through clone", () => {
    expectClean(clone(filesScene()));
  });
});

function withNested(): Json {
  const scene = filesScene();
  node(scene, 0, 0)["collapsed"] = true;
  node(scene, 0, 0)["children"] = [{ id: "x", kind: "folder", label: "x", collapsed: true, children: [{ id: "x1", label: "x1.ts" }] }];
  return scene;
}
