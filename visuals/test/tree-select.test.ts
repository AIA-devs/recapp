import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import type { Json } from "./helpers.js";
import { agentChecks, click, described, describesEveryObject, order, rig, selected, spot, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";
import { callTreeScene, filesScene, node, onlyStep } from "./tree-fixtures.js";

function documented(): Json {
  const scene = filesScene();
  const a = node(scene, 0, 0);
  a["note"] = "The a folder.";
  a["ref"] = [{ file: "src/a" }];
  a["data"] = { files: 2 };
  (scene["steps"] as Json[])[0] = { say: "The files.", set: { a1: { badge: "+9", status: "ok" } }, callout: [{ at: "a1", text: "New file" }] };
  return scene;
}

describe("tree: payload and text (section 10)", () => {
  it("a file: kind, depth, path, no expanded state, its parent in the first line, the status, badge, mark and focus sentences first", () => {
    const { element, item } = described(documented(), "a1", 0);
    expect(item).toEqual({
      id: "a1",
      type: "node",
      kind: "file",
      label: "a1.ts",
      depth: 2,
      path: ["src", "a", "a1.ts"],
      expanded: null,
      children: [],
      state: { status: "ok", badge: "+9", mark: "added", emphasis: "normal", packets: [], callouts: ["New file"] },
      relations: [{ role: "inside", id: "a", label: "a" }],
    });
    expect(element.text).toBe(
      [
        'The viewer selected 1 object in the picture "Files" (tree), at step 1 of 5.',
        '1. File "a1.ts" (id a1), inside folder "a". Status: ok. Badge: "+9". Marked as added. Path: src / a / a1.ts.',
        '   Callout: "New file".',
        'Narration at this step: "The files."',
      ].join("\n"),
    );
  });

  it("a folder: expanded or collapsed, the children it holds and the relation contains on its own line after Note, Code and Facts", () => {
    const open = described(documented(), "a", 0);
    expect(open.item).toMatchObject({ kind: "folder", depth: 1, expanded: true, children: [{ id: "a1", label: "a1.ts" }, { id: "a2", label: "a2.ts" }] });
    expect(open.item.relations).toEqual([
      { role: "inside", id: "src", label: "src" },
      { role: "contains", id: "a1", label: "a1.ts" },
      { role: "contains", id: "a2", label: "a2.ts" },
    ]);
    expect(open.element.text).toContain('1. Folder "a" (id a), inside folder "src". Path: src / a. Expanded.\n   Note: The a folder.\n   Code: src/a.\n   Facts: files = 2.\n   Contains: a1.ts, a2.ts.');
    const closed = described(documented(), "b", 0);
    expect(closed.item).toMatchObject({ expanded: false, children: [{ id: "b1", label: "b1.ts" }] });
    expect(closed.item.relations).toEqual([{ role: "inside", id: "src", label: "src" }]);
    expect(closed.element.text).toContain('1. Folder "b" (id b), inside folder "src". Path: src / b. Collapsed; it holds: b1.ts.');
    expect(closed.element.text).not.toContain("Contains:");
  });

  it("a root has no inside part, and a folder with no children to show says Collapsed", () => {
    const { element } = described(filesScene(), "src", -1);
    expect(element.text).toContain('1. Folder "src" (id src). Path: src. Expanded.\n   Contains: a, b, 9 other files.');
    const hidden = filesScene();
    node(hidden, 0, 1, 0)["hidden"] = true;
    (hidden["steps"] as Json[])[1] = { expand: ["b"] };
    const empty = described(hidden, "b", 0);
    expect(empty.element.text).toContain("Path: src / b. Collapsed.");
    expect(empty.item["children"]).toEqual([]);
  });

  it("the sublabel is in the first line; the type word of a generic node is Node, of the others by kind", () => {
    const { element } = described(filesScene(), "rest", 0);
    expect(element.text).toContain('1. Node "9 other files" (id rest), "not touched", inside folder "src".');
    const words = Object.fromEntries(["folder", "file", "module", "component", "function", "generic"].map((kind) => {
      const scene = filesScene();
      node(scene, 0, 2)["kind"] = kind;
      return [kind, described(scene, "rest", 0).element.text.split("\n")[1]?.split(" ")[1]];
    }));
    expect(words).toEqual({ folder: "Folder", file: "File", module: "Module", component: "Component", function: "Function", generic: "Node" });
  });

  it("the path and the labels follow set: a label set at a step is the label of the node and of the path under it", () => {
    const scene = onlyStep({ set: { a: { label: "alpha" } } });
    const { item } = described(scene, "a1", 1);
    expect(item["path"]).toEqual(["src", "alpha", "a1.ts"]);
    expect(described(scene, "a1", 1).item.relations).toEqual([{ role: "inside", id: "a", label: "alpha" }]);
  });

  it("children lists every child that is not hidden itself, whether it is drawn or not; relations only the drawn ones", () => {
    const scene = onlyStep({ expand: ["b"] });
    node(scene, 0, 1, 0)["hidden"] = true;
    const closed = described(scene, "b", 0);
    expect(closed.item["children"]).toEqual([]);
    const withB1 = described(onlyStep({ collapse: ["b"] }), "b", 1);
    expect(withB1.item["children"]).toEqual([{ id: "b1", label: "b1.ts" }]);
    expect(withB1.item.relations).toEqual([{ role: "inside", id: "src", label: "src" }]);
  });

  it("a node under a removed ancestor is described as removed", () => {
    const scene = onlyStep({ mark: { a: "removed" } });
    expect(described(scene, "a1", 1).item.state.mark).toBe("removed");
    expect(described(scene, "a1", 1).element.text).toContain("Marked as removed.");
    expect(described(scene, "b", 1).item.state.mark).toBeNull();
  });

  it("the emphasis of a container with a bright part is focused", () => {
    const scene = onlyStep({ focus: ["a1"] });
    expect(described(scene, "src", 1).item.state.emphasis).toBe("focused");
    expect(described(scene, "a2", 1).item.state.emphasis).toBe("dimmed");
    expect(described(scene, "src", 1).element.text).toContain("In focus.");
  });

  it("packets are always empty, and a callout is listed", () => {
    const { item } = described(callTreeScene(), "leaf", 1);
    expect(item.state.packets).toEqual([]);
    expect(item.state.callouts).toEqual(["One query per call"]);
  });

  it("Tab order: the drawn nodes in the order of the scene", () => {
    expect(order(filesScene(), -1)).toEqual(["src", "a", "a1", "a2", "b", "rest"]);
    expect(order(filesScene(), 3)).toEqual(["src", "a", "b", "b1", "rest", "docs", "d1"]);
    expect(order(callTreeScene(), 2)).toEqual(["root", "left", "right", "rleaf"]);
  });

  it("describeElement is null for what is not drawn at the step, as for a node under a collapsed one", () => {
    expect(describeElement(visualOf(filesScene()), "b1", 0)).toBeNull();
    expect(describeElement(visualOf(filesScene()), "docs", 2)).toBeNull();
    expect(describeElement(visualOf(filesScene()), "b1", 1)?.payload.step).toBe(1);
  });
});

describe("tree: every object of the examples is described at every step where it is drawn", () => {
  it.each(["tree-refund-files", "tree-orders-call-tree"])("%s", (name) => describesEveryObject(name));
});

describe("tree: the viewer, the list look", () => {
  agentChecks(filesScene, 2, "b", "rest");
  viewerChecks(filesScene, 2, "b", "rest", "docs");

  it("a double-click acts as a click and the view has no expanded state of its own", () => {
    const r = rig(filesScene(), 0);
    click(r, spot(r, "b"));
    click(r, spot(r, "b"));
    expect(selected(r)).toEqual(["b"]);
    expect(r.viz.getSelection()?.items[0]?.["expanded"]).toBe(false);
    expect(r.viz.open("b")).toEqual({ applied: [], skipped: [{ id: "b", reason: "no-inside" }] });
  });
});

describe("tree: the viewer, the tree look", () => {
  agentChecks(callTreeScene, 1, "left", "leaf");
  viewerChecks(callTreeScene, 1, "left", "leaf", "right");

  it("a connector cannot be selected: a click on the middle of one hits nothing", () => {
    const r = rig(callTreeScene(), 1);
    const a = spot(r, "root");
    const b = spot(r, "left");
    click(r, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    expect(selected(r)).toEqual([]);
  });
});
