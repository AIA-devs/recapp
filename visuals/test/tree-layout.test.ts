import { describe, expect, it } from "vitest";
import { overlapArea, segmentHitsRect, type Rect } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { estimateTreeSize } from "../src/templates/tree/budget.js";
import { estimateTree } from "../src/templates/tree/estimate.js";
import { computeListLayout, computeTreeShape, ROW, type ListLayout, type TreeShape } from "../src/templates/tree/layout.js";
import { example, type Json } from "./helpers.js";
import { callTreeScene, filesScene, onlyStep, treeEngine, validTree } from "./tree-fixtures.js";

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function sizeOf(scene: Json): [number, number] {
  const size = estimateTreeSize(validTree(scene));
  return [round(size.width), round(size.height)];
}

function listOf(scene: Json): ListLayout {
  const engine = treeEngine(scene);
  return computeListLayout(engine.model, engine.states, estimateMeasure);
}

function shapeOf(scene: Json): TreeShape {
  const engine = treeEngine(scene);
  return computeTreeShape(engine.model, estimateMeasure);
}

function single(look: "list" | "tree", extra: Json = {}): Json {
  return { version: 1, template: "tree", title: "One", look, nodes: [{ id: "a", label: "ab", ...extra }], steps: [{}, {}, {}, {}] };
}

describe("tree: the size estimate of section 8.3, in label sizes, with the runtime padding", () => {
  it("the list look: a row is bar, padding, two glyph places, a gap, the label, the status column and padding", () => {
    expect(sizeOf(single("list"))).toEqual([15.1, 8]);
  });

  it("the list look: a sublabel adds a gap and its text; a badge adds its column; a callout adds the margin", () => {
    expect(sizeOf(single("list", { sublabel: "xyz" }))).toEqual([17.85, 8]);
    const badge = single("list");
    (badge["steps"] as Json[])[1] = { set: { a: { badge: "12345" } } };
    expect(sizeOf(badge)).toEqual([round(15.1 + 0.5 + 2.75 + 1.5), 8]);
    const callout = single("list");
    (callout["steps"] as Json[])[1] = { callout: [{ at: "a", text: "Look" }] };
    expect(sizeOf(callout)).toEqual([round(15.1 + 28 * 0.55), 8]);
  });

  it("the list look: each step of depth adds 1.5 to its row, and the list is as tall as its tallest step", () => {
    const scene: Json = { version: 1, template: "tree", title: "Deep", look: "list", nodes: [{ id: "a", label: "ab", children: [{ id: "b", label: "ab", children: [{ id: "c", label: "ab" }] }] }], steps: [{}, {}, {}, {}] };
    expect(sizeOf(scene)).toEqual([round(15.1 + 3), 6 + 6]);
    const folded: Json = { ...scene, nodes: [{ id: "a", label: "ab", collapsed: true, children: [{ id: "b", label: "ab" }, { id: "c", label: "ab" }] }], steps: [{}, { expand: ["a"] }, { collapse: ["a"] }, {}] };
    expect(sizeOf(folded)).toEqual([round(15.1 + 1.5), 6 + 6]);
  });

  it("the step title adds 2.9 up to 60 characters and 4.5 beyond", () => {
    const short = single("list");
    (short["steps"] as Json[])[0] = { title: "A short title" };
    expect(sizeOf(short)).toEqual([15.1, 10.9]);
    const long = single("list");
    (long["steps"] as Json[])[0] = { title: "t".repeat(61) };
    expect(sizeOf(long)).toEqual([15.1, 12.5]);
  });

  it("labels count with their longest text over all steps", () => {
    const scene = single("list");
    (scene["steps"] as Json[])[2] = { set: { a: { label: "abcdefghij" } } };
    expect(sizeOf(scene)).toEqual([round(15.1 + 0.55 * 8), 8]);
  });

  it("the tree look: a body is 1.1 + 0.5 + the text + 2.4 wide, and 1.3 + 2.4 tall, or 2.6 + 2.4 with a sublabel", () => {
    expect(sizeOf(single("tree"))).toEqual([round(5.1 + 6.2), round(3.7 + 6)]);
    expect(sizeOf(single("tree", { sublabel: "x" }))).toEqual([round(1.1 + 0.5 + 0.55 * 2 + 2.4 + 6.2), round(5 + 6)]);
  });

  it("the tree look: a callout slot adds 1.2 + 20 characters, and its height is each callout's lines times 1.3 plus 1.2", () => {
    const scene = single("tree");
    (scene["steps"] as Json[])[1] = { callout: [{ at: "a", text: "x".repeat(25) }] };
    expect(sizeOf(scene)).toEqual([round(5.1 + 12.2 + 6.2), round(3.8 + 6)]);
    const stacked = single("tree");
    (stacked["steps"] as Json[])[1] = { callout: [{ at: "a", text: "x".repeat(25) }, { at: "a", text: "y" }] };
    expect(sizeOf(stacked)[1]).toEqual(round(3.8 + 2.5 + 6));
  });

  it("the tree look: widths add up by blocks, g apart, and the depths stand under each other with 2.4 between", () => {
    const scene: Json = {
      version: 1,
      template: "tree",
      title: "Two",
      look: "tree",
      nodes: [{ id: "r", label: "ab", children: [{ id: "a", label: "ab" }, { id: "b", label: "ab" }] }],
      steps: [{}, {}, {}, {}],
    };
    expect(sizeOf(scene)).toEqual([round(5.1 + 1.2 + 5.1 + 6.2), round(3.7 + 2.4 + 3.7 + 6)]);
    const badged: Json = { ...scene, steps: [{}, { set: { a: { badge: "12345678" } } }, {}, {}] };
    expect(sizeOf(badged)[0]).toEqual(round(5.1 + (1.5 + 0.55 * 8) / 2 + 5.1 + 6.2));
    const roots: Json = { ...scene, nodes: [{ id: "r", label: "ab" }, { id: "s", label: "ab" }] };
    expect(sizeOf(roots)).toEqual([round(5.1 + 1.2 + 5.1 + 6.2), round(3.7 + 6)]);
  });

  it("the examples are inside the budget", () => {
    expect(sizeOf(example("tree-refund-files"))).toEqual([61.35, 32.9]);
    expect(sizeOf(example("tree-orders-call-tree"))).toEqual([87.9, 28.7]);
  });

  it("the list is at most 60 tall within the recommended 30 nodes", () => {
    const engine = treeEngine(filesScene());
    expect(estimateTree(engine.model, engine.states).height).toBeLessThanOrEqual(60);
  });
});

function rectOf(box: { body: Rect }): Rect {
  return box.body;
}

describe("tree: the list layout of section 8.1", () => {
  it("every row has one width and one height, and the rows touch", () => {
    const layout = listOf(example("tree-refund-files"));
    expect(layout.rowWidth).toBeGreaterThan(0);
    expect(ROW.height).toBe(26);
    expect(layout.bounds.height).toBeGreaterThanOrEqual(12 * ROW.height);
  });

  it("the indents grow by one step of depth; the label follows the two glyph places; the sublabel follows the label", () => {
    const layout = listOf(example("tree-refund-files"));
    const src = layout.nodes.get("src");
    const billing = layout.nodes.get("billing");
    const refunds = layout.nodes.get("refunds-ts");
    expect(billing && src && round(billing.indentX - src.indentX)).toBe(round(ROW.indent));
    expect(refunds && billing && round(refunds.indentX - billing.indentX)).toBe(round(ROW.indent));
    expect(refunds && round(refunds.labelX - refunds.indentX)).toBe(round(2 * ROW.glyph + ROW.gap));
    expect(refunds && refunds.subX !== null && round(refunds.subX - refunds.labelX - refunds.labelWidth)).toBe(round(ROW.sublabelGap));
    expect(layout.nodes.get("src")?.subX).toBeNull();
  });

  it("the callout margin is reserved only when some step has a callout, and the reach under the last row from the first step", () => {
    expect(listOf(example("tree-refund-files")).marginWidth).toBeGreaterThan(0);
    expect(listOf(single("list")).marginWidth).toBe(0);
    const layout = listOf(example("tree-refund-files"));
    expect(layout.width).toBe(layout.marginX + layout.marginWidth);
    expect(layout.marginX).toBeGreaterThan(layout.rowWidth);
    const tall = listOf(onlyStep({ callout: [{ at: "rest", text: "A long callout that wraps over several lines of the margin and so reaches below the last row of the list, again and again" }] }));
    expect(tall.reach).toBeGreaterThan(0);
    expect(tall.bounds.height).toBeGreaterThan(tall.reach);
  });

  it("the badge column is as wide as the longest badge of any node at any step", () => {
    const layout = listOf(example("tree-refund-files"));
    expect(layout.badgeWidth).toBeGreaterThan(0);
    expect(layout.badgeRight).toBeLessThan(layout.rowWidth);
    expect(listOf(single("list")).badgeWidth).toBe(0);
  });
});

describe("tree: the tree layout of section 8.2", () => {
  const scenes: [string, Json][] = [
    ["tree-orders-call-tree", example("tree-orders-call-tree")],
    ["the call tree base scene", callTreeScene()],
    [
      "a wide tree with callouts and badges",
      {
        version: 1,
        template: "tree",
        title: "Wide",
        look: "tree",
        nodes: [
          {
            id: "r",
            label: "root",
            sublabel: "the root",
            children: [
              { id: "a", label: "alpha", children: [{ id: "a1", label: "a one" }, { id: "a2", label: "a two", sublabel: "second" }] },
              { id: "b", label: "beta" },
              { id: "c", label: "gamma", children: [{ id: "c1", label: "c one", children: [{ id: "c11", label: "c eleven" }] }] },
            ],
          },
          { id: "s", label: "second root" },
        ],
        steps: [
          { set: { a2: { badge: "a long badge text" }, a: { badge: "9" } } },
          { callout: [{ at: "a1", text: "A callout of some length that stacks up" }, { at: "a1", text: "Another one" }, { at: "c11", text: "Short" }], set: { c: { badge: "a long badge, widening" } } },
          {},
          {},
        ],
      },
    ],
  ];

  it.each(scenes)("%s: the nodes of one depth stand in one row, top-aligned, and the rows go down by depth", (_name, scene) => {
    const engine = treeEngine(scene);
    const shape = computeTreeShape(engine.model, estimateMeasure);
    const tops = new Map<number, Set<number>>();
    for (const box of shape.boxes.values()) tops.set(box.depth, (tops.get(box.depth) ?? new Set()).add(box.body.y));
    for (const set of tops.values()) expect(set.size).toBe(1);
    const depths = [...tops.keys()].sort((a, b) => a - b);
    for (let i = 1; i < depths.length; i++) expect([...(tops.get(depths[i] as number) ?? [])][0]).toBeGreaterThan([...(tops.get(depths[i - 1] as number) ?? [])][0] as number);
  });

  it.each(scenes)("%s: children stand below their parent, left to right in their order", (_name, scene) => {
    const engine = treeEngine(scene);
    const shape = computeTreeShape(engine.model, estimateMeasure);
    for (const id of engine.model.ids) {
      const children = engine.model.childrenOf(id).map((child) => shape.boxes.get(child) as NonNullable<ReturnType<typeof shape.boxes.get>>);
      const parent = shape.boxes.get(id) as NonNullable<ReturnType<typeof shape.boxes.get>>;
      for (const child of children) expect(child.body.y).toBeGreaterThanOrEqual(parent.body.y + parent.body.height);
      for (let i = 1; i < children.length; i++) expect((children[i] as (typeof children)[number]).body.x).toBeGreaterThan((children[i - 1] as (typeof children)[number]).body.x);
    }
  });

  it.each(scenes)("%s: no body or slot overlaps another, and no subtrees interleave", (_name, scene) => {
    const engine = treeEngine(scene);
    const shape = computeTreeShape(engine.model, estimateMeasure);
    const solids: { id: string; rect: Rect }[] = [];
    for (const box of shape.boxes.values()) {
      solids.push({ id: box.id, rect: rectOf(box) });
      if (box.slot) solids.push({ id: `${box.id}:slot`, rect: box.slot });
    }
    for (let i = 0; i < solids.length; i++) {
      for (let j = i + 1; j < solids.length; j++) expect(overlapArea((solids[i] as (typeof solids)[number]).rect, (solids[j] as (typeof solids)[number]).rect), `${(solids[i] as (typeof solids)[number]).id} and ${(solids[j] as (typeof solids)[number]).id}`).toBe(0);
    }
    const span = (id: string): [number, number] => {
      const own = shape.boxes.get(id) as NonNullable<ReturnType<typeof shape.boxes.get>>;
      let left = own.body.x;
      let right = own.slot ? own.slot.x + own.slot.width : own.body.x + own.body.width;
      for (const child of engine.model.childrenOf(id)) {
        const [l, r] = span(child);
        left = Math.min(left, l);
        right = Math.max(right, r);
      }
      return [left, right];
    };
    for (const a of engine.model.ids) {
      for (const b of engine.model.ids) {
        if (a >= b || engine.model.depthOf(a) !== engine.model.depthOf(b)) continue;
        const [al, ar] = span(a);
        const [bl, br] = span(b);
        expect(ar <= bl + 1e-6 || br <= al + 1e-6, `${a} and ${b}`).toBe(true);
      }
    }
  });

  it.each(scenes)("%s: a connector runs from the bottom of the parent to the top of the node and crosses no body, slot or badge", (_name, scene) => {
    const engine = treeEngine(scene);
    const shape = computeTreeShape(engine.model, estimateMeasure);
    for (const id of engine.model.ids) {
      const box = shape.boxes.get(id) as NonNullable<ReturnType<typeof shape.boxes.get>>;
      const parent = engine.model.parentOf(id);
      if (parent === null) {
        expect(box.connector).toBeNull();
        continue;
      }
      const above = shape.boxes.get(parent) as NonNullable<ReturnType<typeof shape.boxes.get>>;
      const [from, to] = box.connector as NonNullable<typeof box.connector>;
      expect(from.y).toBe(above.body.y + above.body.height);
      expect(to.y).toBe(box.body.y);
      expect(from.x).toBeGreaterThanOrEqual(above.body.x);
      expect(from.x).toBeLessThanOrEqual(above.body.x + above.body.width);
      expect(to.x).toBeGreaterThanOrEqual(box.body.x);
      expect(to.x).toBeLessThanOrEqual(box.body.x + box.body.width);
      for (const other of shape.boxes.values()) {
        const rects: Rect[] = [];
        if (other.id !== id && other.id !== parent) rects.push(other.body);
        if (other.slot) rects.push(other.slot);
        if (other.pill > 0 && other.id !== id) rects.push({ x: other.body.x + other.body.width + 8 - other.pill, y: other.body.y - 9.5, width: other.pill, height: 19 });
        for (const rect of rects) expect(segmentHitsRect(from.x, from.y + 1.5, to.x, to.y - 1.5, rect), `${id} against ${other.id}`).toBe(false);
      }
    }
  });

  it("the places are the same whatever the step: nothing moves in the tree look", () => {
    const engine = treeEngine(callTreeScene());
    const shape = computeTreeShape(engine.model, estimateMeasure);
    expect(computeTreeShape(engine.model, estimateMeasure).boxes.get("leaf")).toEqual(shape.boxes.get("leaf"));
    expect(shape.boxes.get("leaf")?.slot).not.toBeNull();
    expect(shape.boxes.get("root")?.slot).toBeNull();
  });

  it("a connector that would cross a tall slot makes the gap between the depths grow", () => {
    const scene: Json = {
      version: 1,
      template: "tree",
      title: "Tall slot",
      look: "tree",
      nodes: [
        {
          id: "r",
          label: "root",
          children: [
            { id: "a", label: "a", children: [{ id: "a1", label: "child of a that is long" }] },
            { id: "b", label: "b", children: [{ id: "b1", label: "child of b that is long" }] },
            { id: "c", label: "c" },
          ],
        },
      ],
      steps: [{}, { callout: [{ at: "r", text: "x".repeat(150) }] }, {}, {}],
    };
    const shape = shapeOf(scene);
    const root = shape.boxes.get("r");
    const a = shape.boxes.get("a");
    expect((a?.body.y ?? 0) - ((root?.body.y ?? 0) + (root?.slot?.height ?? 0))).toBeGreaterThan(0);
    const [from, to] = a?.connector ?? [];
    expect(from && to && root?.slot && segmentHitsRect(from.x, from.y, to.x, to.y, root.slot)).toBe(false);
  });
});
