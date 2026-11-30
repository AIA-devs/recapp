import { describe, expect, it } from "vitest";
import { mountWithHost } from "../src/delivery.js";
import { listSteps } from "../src/scenes.js";
import { kindOrder, schedule, type Action } from "../src/core/timeline.js";
import { example, type Json } from "./helpers.js";
import { estimateMeasure } from "../src/render/measure.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import type { TreeView } from "../src/templates/tree/view.js";
import { FakeHost } from "./host.js";
import { visualOf } from "./selection-fixtures.js";
import { callTreeScene, filesScene, frameAt, node, onlyStep, treeEngine, withSteps } from "./tree-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("tree: the worked timing of section 15", () => {
  it("tree-refund-files steps[3]: a folder is expanded, the rows below make room", () =>
    expect(stepOf(example("tree-refund-files"), 3)).toEqual({
      rows: ["focus [migration-sql] 0+800", "callout:0 [migration-sql] 0+300", "expand:migrations [migrations] 0+800", "rows [migration-sql,src-other,test] 0+800"],
      minMs: 800,
    }));

  it("tree-refund-files steps[5]: a folder is collapsed, the rows below close up", () =>
    expect(stepOf(example("tree-refund-files"), 5)).toEqual({
      rows: [
        "set:refunds-test [refunds-test] 0+800",
        "focus [] 0+800",
        "title [] 0+300",
        "collapse:billing [billing] 0+800",
        "rows [refunds-ts,invoice-ts,credit-note-ts,api,routes-ts,migrations,migration-sql,src-other,test,refunds-test] 0+800",
      ],
      minMs: 800,
    }));

  it("tree-orders-call-tree steps[2]: a call is expanded to show its query", () =>
    expect(stepOf(example("tree-orders-call-tree"), 2)).toEqual({
      rows: ["set:query-customer [query-customer] 0+800", "pulse:query-customer [query-customer] 0+300", "callout:0 [query-customer] 0+300", "expand:load-customer [load-customer] 0+800"],
      minMs: 800,
    }));

  it("tree-orders-call-tree steps[3]: the fix appears while the old call is collapsed", () =>
    expect(stepOf(example("tree-orders-call-tree"), 3)).toEqual({
      rows: [
        "appear:load-customers [load-customers] 0+800",
        "set:load-customer [load-customer] 0+800",
        "mark:load-customer [load-customer] 0+800",
        "focus [load-customers,load-customer] 0+800",
        "title [] 0+300",
        "collapse:load-customer [load-customer] 0+800",
      ],
      minMs: 800,
    }));

  it("a step with a camera action starts its rows at T0 = 800, and nothing starts at T1", () => {
    const scene = onlyStep({ camera: ["b"] }, [{ expand: ["b"] }]);
    expect(stepOf(scene, 1).rows).toEqual(["camera [b] 0+800"]);
    const both = onlyStep({ camera: ["rest"], expand: ["b"] });
    expect(stepOf(both, 1)).toEqual({ rows: ["camera [rest] 0+800", "expand:b [b] 800+800", "rows [b1,rest,docs,d1] 800+800"], minMs: 1600 });
  });
});

describe("tree: the action kinds expand, collapse and rows", () => {
  it("come between token and the table kinds, in this order", () => {
    const kinds = treeEngine(filesScene()).kinds;
    const reference = kindOrder();
    expect(kinds.get("expand")).toBe(reference.get("token") as number + 1);
    expect(kinds.get("collapse")).toBe(reference.get("token") as number + 2);
    expect(kinds.get("rows")).toBe(reference.get("token") as number + 3);
    expect(kinds.get("insert")).toBe(reference.get("token") as number + 4);
    expect(kinds.get("scene") as number).toBeGreaterThan(kinds.get("insert") as number);
  });

  it("expand and collapse come in the order of the step's lists, then rows", () => {
    const scene = onlyStep({ collapse: ["a"], expand: ["b"] });
    expect(stepOf(scene, 1).rows.filter((row) => /^(expand|collapse|rows)/.test(row))).toEqual(["expand:b [b] 0+800", "collapse:a [a] 0+800", "rows [a1,a2,b,b1,rest,docs,d1] 0+800"]);
    const two = onlyStep({ expand: ["b", "a"] });
    expect(stepOf(two, 1).rows.filter((row) => row.startsWith("expand"))).toEqual(["expand:b [b] 0+800"]);
  });

  it("a node that is already expanded or collapsed has no action, and no rows move", () => {
    expect(stepOf(onlyStep({ expand: ["src"] }), 1)).toEqual({ rows: [], minMs: 0 });
    expect(stepOf(onlyStep({ collapse: ["b"] }), 1)).toEqual({ rows: [], minMs: 0 });
  });

  it("an expand of a node that is not drawn draws nothing, but it is still an action", () => {
    const scene = onlyStep({ expand: ["b"] });
    node(scene, 0, 1)["hidden"] = true;
    (scene["steps"] as Json[])[1] = { expand: ["b"] };
    const rowsOf = stepOf(scene, 1).rows;
    expect(rowsOf).toContain("expand:b [b] 0+800");
    const engine = treeEngine(scene);
    const frame = frameAt(engine, 1, 400);
    expect(frame.objects.get("b")?.visible).toBe(0);
    expect(frame.objects.get("b1")?.visible).toBe(0);
  });

  it("the tree look has expand and collapse but no rows", () => {
    expect(stepOf(callTreeScene(), 1).rows.some((row) => row.startsWith("rows"))).toBe(false);
    expect(stepOf(callTreeScene(), 2).rows.filter((row) => /^(expand|collapse|rows)/.test(row))).toEqual(["collapse:left [left] 0+800"]);
  });

  it("rows lists only the nodes whose place changes, in the order of the scene", () => {
    const scene = onlyStep({ expand: ["b"] });
    expect(stepOf(scene, 1).rows).toEqual(["expand:b [b] 0+800", "rows [b1,rest,docs,d1] 0+800"]);
  });
});

describe("tree: which action carries a node (section 9.1)", () => {
  function hiddenChild(): Json {
    const scene = filesScene();
    node(scene, 0, 1, 0)["hidden"] = true;
    return scene;
  }

  it("rule 1: an ancestor changes its expanded state, so the node has no appear even when named in show", () => {
    const scene = onlyStep({ expand: ["b"], show: ["b1"] }, [], hiddenChild());
    const rowsOf = stepOf(scene, 1).rows;
    expect(rowsOf).toContain("expand:b [b] 0+800");
    expect(rowsOf.some((row) => row.startsWith("appear:"))).toBe(false);
    const frame = frameAt(treeEngine(scene), 1, 400);
    expect(frame.objects.get("b1")?.visible).toBeCloseTo(0.5, 6);
  });

  it("rule 1 by the outermost ancestor: a node two levels under the opened one", () => {
    const scene = filesScene();
    node(scene, 0, 0)["collapsed"] = true;
    node(scene, 0, 0, 0)["children"] = [{ id: "deep", label: "deep.ts" }];
    node(scene, 0, 0, 0)["kind"] = "folder";
    const engine = treeEngine(onlyStep({ expand: ["a"] }, [], scene));
    expect(stepOf(onlyStep({ expand: ["a"] }, [], scene), 1).rows).toEqual(expect.arrayContaining(["expand:a [a] 0+800"]));
    const frame = frameAt(engine, 1, 400);
    expect(frame.objects.get("a1")?.visible).toBeCloseTo(0.5, 6);
    expect(frame.objects.get("a2")?.visible).toBeCloseTo(0.5, 6);
  });

  it("rule 2: a node moves with the appear of its outermost ancestor that is shown", () => {
    const rowsOf = stepOf(callTreeScene(), 2).rows;
    expect(rowsOf).toEqual(["appear:right [right] 0+800", "collapse:left [left] 0+800"]);
    const frame = frameAt(treeEngine(callTreeScene()), 2, 400);
    expect(frame.objects.get("right")?.visible).toBeCloseTo(0.5, 6);
    expect(frame.objects.get("rleaf")?.visible).toBeCloseTo(0.5, 6);
  });

  it("rule 3: a node named in show has an appear of its own", () => {
    const rowsOf = stepOf(onlyStep({ show: ["docs"] }), 1).rows;
    expect(rowsOf).toEqual(["appear:docs [docs] 0+800"]);
  });

  it("a collapse fades what it carries out, and the node that is hidden by it is not drawn at the end", () => {
    const engine = treeEngine(onlyStep({ collapse: ["a"] }));
    const frame = frameAt(engine, 1, 400);
    expect(frame.objects.get("a1")?.visible).toBeCloseTo(0.5, 6);
    expect(frame.objects.get("a1")?.entering).toBe("disappear");
    expect(frameAt(engine, 1, 800).objects.get("a1")?.visible).toBe(0);
  });
});

describe("tree: what the frame draws (section 9.1)", () => {
  it("the chevron turns over the first 300 ms of an expand and the last 300 ms of a collapse", () => {
    const engine = treeEngine(onlyStep({ expand: ["b"] }, [{ collapse: ["b"] }]));
    expect([0, 150, 300, 800].map((t) => frameAt(engine, 1, t).twists.get("b"))).toEqual([0, 0.5, 1, 1]);
    expect([0, 400, 500, 650, 800].map((t) => frameAt(engine, 2, t).twists.get("b"))).toEqual([1, 1, 1, 0.5, 0]);
  });

  it("without animation the chevron and the rows stand at step N", () => {
    const engine = treeEngine(filesScene());
    const settled = engine.leaving(2, 0, "full");
    expect(settled.twists.get("a")).toBe(0);
    expect(settled.places?.get("b")?.y).toBe(2 * 26);
    expect(engine.frame(-1, 0, { motion: "full", actions: [], byId: new Map(), runEnd: 0, t0: 0, t1: 0, waiting: new Set(), packetSpan: null }, "full").twists.get("b")).toBe(0);
  });

  it("rows: at t = 400 the rows are half way, as the worked timing says", () => {
    const engine = treeEngine(example("tree-refund-files"));
    const three = frameAt(engine, 3, 400);
    expect(three.places?.get("test")?.y).toBeCloseTo(9.5 * 26, 6);
    const lowerHalf = three.places?.get("migration-sql");
    expect(lowerHalf?.y).toBeCloseTo(7.5 * 26, 6);
    expect(lowerHalf?.clip).toBeCloseTo(8 * 26, 6);
    expect(three.objects.get("migration-sql")?.visible).toBeCloseTo(0.5, 6);
    const five = frameAt(engine, 5, 400);
    expect(five.places?.get("api")?.y).toBeCloseTo(3.5 * 26, 6);
    expect(five.places?.get("refunds-ts")?.y).toBeCloseTo(0.5 * 26, 6);
    expect(five.places?.get("invoice-ts")?.y).toBeCloseTo(1.5 * 26, 6);
    expect(five.places?.get("credit-note-ts")?.y).toBeCloseTo(2.5 * 26, 6);
    expect(five.places?.get("credit-note-ts")?.clip).toBeCloseTo(2 * 26, 6);
    expect(five.objects.get("credit-note-ts")?.visible).toBeCloseTo(0.5, 6);
    expect(frameAt(engine, 5, 0).places?.get("api")?.y).toBeCloseTo(5 * 26, 6);
    expect(frameAt(engine, 5, 800).places?.get("api")?.y).toBeCloseTo(2 * 26, 6);
  });

  it("a callout follows the row of its node and is clipped with it, at the same edge", () => {
    const engine = treeEngine(example("tree-refund-files"));
    const view = engine.createView({ document: new FakeHost().document, measure: estimateMeasure, idPrefix: "t", aspect: 16 / 9 }) as TreeView;
    const frame = frameAt(engine, 3, 400);
    expect(frame.common.callouts.find((entry) => entry.at === "migration-sql")?.opacity).toBe(1);
    const edge = frame.places?.get("migration-sql")?.clip;
    expect(edge).not.toBeNull();
    expect(view.calloutClip("migration-sql", { step: 3, frame })).toBe(edge);
    expect(view.calloutClip("api", { step: 3, frame })).toBeNull();
    const settled = frameAt(engine, 3, 800);
    expect(view.calloutClip("migration-sql", { step: 3, frame: settled })).toBeLessThanOrEqual(settled.places?.get("migration-sql")?.y ?? 0);
  });

  it("the nodes that fold or unfold are clipped at the bottom edge of the row that holds them, nothing else is", () => {
    const frame = frameAt(treeEngine(example("tree-refund-files")), 5, 400);
    const clipped = [...(frame.places ?? [])].filter(([, place]) => place.clip !== null).map(([id]) => id);
    expect(clipped).toEqual(["refunds-ts", "invoice-ts", "credit-note-ts"]);
  });

  it("with reduced motion the actions are 200 ms, the chevron cross-fades and rows cross-fade", () => {
    const engine = treeEngine(onlyStep({ expand: ["b"] }));
    const timeline = schedule(engine.seeds(1), { motion: "reduced", kinds: engine.kinds });
    expect(timeline.actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`)).toEqual(["expand:b 0+200", "rows 0+200"]);
    const early = frameAt(engine, 1, 50, "reduced");
    expect(early.twists.get("b")).toBeCloseTo(0.25, 6);
    expect(early.motion).toBe("reduced");
    const start = frameAt(engine, 1, 40, "reduced").places?.get("rest");
    const end = frameAt(engine, 1, 160, "reduced").places?.get("rest");
    expect([start?.y, start?.ghost?.y]).toEqual([6 * 26, 5 * 26]);
    expect([end?.y, end?.ghost?.y]).toEqual([6 * 26, 5 * 26]);
    expect(start?.fade).toBeCloseTo(0.2, 6);
    expect(start?.ghost?.fade).toBeCloseTo(0.8, 6);
    expect(end?.fade).toBeCloseTo(0.8, 6);
    expect(end?.ghost?.fade).toBeCloseTo(0.2, 6);
    const done = frameAt(engine, 1, 200, "reduced").places?.get("rest");
    expect(done?.fade).toBe(1);
    expect(done?.ghost?.fade).toBe(0);
  });
});

describe("tree: the camera follows the rows it frames (SPEC 3.10 point 13)", () => {
  function world(root: Element): { x: number; y: number; scale: number } {
    const [x = 0, y = 0, scale = 1] = [...(root.querySelector(".rv-world")?.getAttribute("transform") ?? "").matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    return { x, y, scale };
  }

  function onScreen(root: Element, id: string): number {
    const camera = world(root);
    const row = root.querySelector(`.rv-tr-row[data-id="${id}"] g`);
    const y = Number(/translate\(\S+ (-?\d+(?:\.\d+)?)\)/.exec(row?.getAttribute("transform") ?? "")?.[1] ?? 0) + 13;
    return camera.y + camera.scale * y;
  }

  it("a camera on the last row holds it still on screen while rows open above it, with no camera action", () => {
    const scene = withSteps([{ say: "Start." }, { camera: ["rest"] }, { expand: ["b"] }, { collapse: ["a"] }]);
    expect(stepOf(scene, 2).rows.some((row) => row.startsWith("camera"))).toBe(false);
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const mounted = mountWithHost(host, container, visualOf(scene), { theme: "light" });
    host.frame();
    mounted.goTo(2, { animate: false });
    host.run(100);
    const root = container.querySelector(".rv-root") as Element;
    const marks: number[] = [];
    for (const t of [0, 200, 400, 600, 800]) {
      mounted.viz.seek(2, t);
      host.frame();
      marks.push(onScreen(root, "rest"));
    }
    for (const mark of marks) expect(mark).toBeCloseTo(marks[0] ?? 0, 0);
    mounted.viz.destroy();
    host.window.close();
  });
});

describe("tree: rows with reduced motion cross-fade (section 9.2)", () => {
  function opacities(container: Element, id: string): number[] {
    return [...(container.querySelector(".rv-world") as Element).querySelectorAll(`.rv-tr-row[data-id="${id}"]`)].map((row) => Number(row.getAttribute("opacity") ?? 1));
  }

  it("a row that moves is drawn twice while the fade runs, at its old place fading out and at its new place fading in", () => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, example("tree-refund-files"), { step: -1, motion: "reduced" });
    host.frame();
    viz.seek(3, 100);
    host.frame();
    const live = container.querySelector(".rv-world") as Element;
    const copies = [...live.querySelectorAll('.rv-tr-row[data-id="src-other"]')];
    expect(copies).toHaveLength(2);
    const ys = copies.map((row) => (row.firstChild as Element).getAttribute("transform"));
    expect(new Set(ys).size).toBe(2);
    const [now, before] = opacities(container, "src-other");
    expect(Math.abs((now ?? 0) - (before ?? 0))).toBeLessThan(0.02);
    expect(now).toBeGreaterThan(0);
    expect(before).toBeGreaterThan(0);
    expect(opacities(container, "src")).toHaveLength(1);
    viz.seek(3, 400);
    host.frame();
    expect(live.querySelectorAll('.rv-tr-row[data-id="src-other"]')).toHaveLength(1);
    viz.destroy();
    host.window.close();
  });
});
