import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import { chartScene, lineScene, stackedScene } from "./chart-fixtures.js";
import { example } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, rig, selected, spot, viewerChecks, viewerOf } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";

describe("chart: payload and text (section 9)", () => {
  it("a tile: its number, the change, an improvement", () => {
    const { element, item } = described(example("chart-api-latency"), "p95", 3);
    expect(item).toMatchObject({ id: "p95", type: "tile", label: "p95, all endpoints", value: 210, unit: "ms", before: 820, better: "lower", delta: "−74 %" });
    expect(item).not.toHaveProperty("previous");
    expect(item.relations).toEqual([]);
    expect(element.text).toContain('1. Tile "p95, all endpoints" (id p95). 210 ms, from 820 ms: −74 %, an improvement. In focus.');
    expect(element.text).toContain("   Note: The 95th percentile of response time over one day of traffic.");
  });

  it("a tile at a step that changes it, a regression, no change and no before", () => {
    const changed = described(example("chart-api-latency"), "p95", 4);
    expect(changed.item).toMatchObject({ value: 230, previous: 210, delta: "−72 %" });
    expect(changed.element.text).toContain("230 ms, from 820 ms: −72 %, an improvement. Before this step: 210 ms.");
    const scene = chartScene();
    const tiles = scene["tiles"] as Record<string, unknown>[];
    tiles.push({ id: "same", label: "Same", value: 210, unit: "ms", before: 210, better: "lower" }, { id: "worse", label: "Worse", value: 900, unit: "ms", before: 820, better: "lower" }, { id: "hits", label: "Hit rate", value: 82, unit: "%" }, { id: "plain", label: "Plain", value: 5, before: 4 });
    expect(described(scene, "same", 0).element.text).toContain("210 ms, from 210 ms: no change.");
    expect(described(scene, "worse", 0).element.text).toContain("900 ms, from 820 ms: +10 %, a regression.");
    expect(described(scene, "hits", 0).element.text).toContain('1. Tile "Hit rate" (id hits). 82 %.');
    expect(described(scene, "hits", 0).item).toMatchObject({ before: null, better: null, delta: null });
    expect(described(scene, "plain", 0).element.text).toContain("5, from 4: +25 %.");
  });

  it("the plot: its kind, its unit, what it contains", () => {
    const { element, item } = described(example("chart-api-latency"), "latency", 2);
    expect(item).toMatchObject({ type: "plot", label: "p95 by endpoint", kind: "bar", stacked: false, horizontal: true, delta: true, unit: "ms" });
    expect(element.text).toContain('1. Chart "p95 by endpoint" (id latency). Bar chart, horizontal, values in ms.');
    expect(element.text).toContain("   Contains: series Before, After; categories GET /orders, GET /orders/:id, GET /orders/search, POST /orders; thresholds target 300 ms.");
    expect(item.relations.map((r) => r.role)).toEqual(["contains", "contains", "contains", "contains", "contains", "contains", "contains"]);
    expect(described(example("chart-ci-stages"), "stages", 0).element.text).toContain("Stacked bar chart, values in min.");
    expect(described(example("chart-ci-duration"), "runs", 0).element.text).toContain("Line chart, values in min.");
    expect(described(example("chart-ci-stages"), "stages", 0).item.relations.map((r) => r.id)).toEqual(["install", "before"]);
  });

  it("a series: its role and its values", () => {
    const { element, item } = described(example("chart-api-latency"), "new", 2);
    expect(item).toMatchObject({ type: "series", role: "after", values: { list: 140, item: 120, search: 180, create: 270 } });
    expect(item.relations).toEqual([{ role: "series-of", id: "latency", label: "p95 by endpoint" }]);
    expect(element.text).toContain('1. Series "After" (id new), in chart "p95 by endpoint". Role: after. Marked as added. In focus.');
    expect(element.text).toContain("   Values: GET /orders 140 ms, GET /orders/:id 120 ms, GET /orders/search 180 ms, POST /orders 270 ms.");
    expect(element.text).not.toContain("Series of:");
    const line = described(lineScene(), "total", 0);
    expect(line.item["role"]).toBeNull();
    expect(line.element.text).toContain("   Values: #1 16 min, #2 15 min, #3 no value.");
  });

  it("a category: the values of its series", () => {
    const { element, item } = described(example("chart-api-latency"), "list", 2);
    expect(item).toMatchObject({ type: "category", values: { old: 820, new: 140 } });
    expect(element.text).toContain('1. Category "GET /orders" (id list), in chart "p95 by endpoint". In focus.');
    expect(element.text).toContain("   Values: Before 820 ms, After 140 ms.");
    expect(item.relations).toEqual([{ role: "category-of", id: "latency", label: "p95 by endpoint" }]);
  });

  it("a value: its number, the old one, the change from before, above and below", () => {
    const { element, item } = described(example("chart-api-latency"), "new.search", 4);
    expect(item).toMatchObject({ id: "new.search", type: "value", label: "After, GET /orders/search", series: "new", category: "search", value: 260, previous: 180, delta: "−82 %", unit: "ms" });
    expect(element.text).toContain('1. Value "After, GET /orders/search" (id new.search), in series "After" and category "GET /orders/search". 260 ms. Before this step: 180 ms. Change from before: −82 %.');
    expect(element.text).toContain("   Below: target 300 ms.");
    expect(item.relations).toEqual([
      { role: "value-of", id: "new", label: "After" },
      { role: "value-of", id: "search", label: "GET /orders/search" },
      { role: "below", id: "slo", label: "target 300 ms" },
    ]);
    const old = described(example("chart-api-latency"), "old.list", 1);
    expect(old.item).not.toHaveProperty("delta");
    expect(old.item.state.status).toBe("error");
    expect(old.element.text).toContain("   Above: target 300 ms.");
    expect(described(example("chart-api-latency"), "new.list", 2).item).not.toHaveProperty("previous");
  });

  it("a value of a stacked plot has no above or below; its mark is the removed mark of its series", () => {
    const stacked = described(example("chart-ci-stages"), "install.before", 1);
    expect(stacked.item.relations.map((r) => r.role)).toEqual(["value-of", "value-of"]);
    const scene = stackedScene();
    scene["steps"] = [{ mark: { install: "removed" } }];
    expect(described(scene, "install.before", 0).item.state.mark).toBe("removed");
    const added = stackedScene();
    added["steps"] = [{ mark: { install: "added" } }];
    expect(described(added, "install.before", 0).item.state.mark).toBeNull();
  });

  it("the delta of the after value is null where the pill is not drawn", () => {
    const scene = chartScene();
    scene["steps"] = [{ show: ["new"], hide: ["old"] }];
    expect(described(scene, "new.list", 0).item["delta"]).toBeNull();
  });

  it("a threshold: its number", () => {
    const { element, item } = described(example("chart-api-latency"), "slo", 1);
    expect(item).toMatchObject({ type: "threshold", value: 300, unit: "ms" });
    expect(item.state.callouts).toEqual([]);
    expect(element.text).toContain('1. Threshold "target 300 ms" (id slo), in chart "p95 by endpoint". At 300 ms.');
    expect(item.relations).toEqual([{ role: "inside", id: "latency", label: "p95 by endpoint" }]);
  });

  it("values without a number, hidden tiles and hidden series cannot be selected", () => {
    const visual = visualOf(example("chart-ci-duration"));
    expect(describeElement(visual, "total.b317", 3)).toBeNull();
    expect(describeElement(visual, "total.b317", 4)?.type).toBe("value");
    expect(describeElement(visual, "median", 2)).toBeNull();
    expect(describeElement(visual, "median", 3)?.type).toBe("tile");
    expect(describeElement(visualOf(example("chart-api-latency")), "new.list", 1)).toBeNull();
  });

  it("Tab order: tiles, the plot, series, categories, thresholds; values are not Tab stops", () => {
    expect(order(example("chart-api-latency"), 3)).toEqual(["p95", "timeouts", "cpu", "latency", "old", "new", "list", "item", "search", "create", "slo"]);
    expect(order(example("chart-api-latency"), 0)).toEqual(["latency", "old", "list", "item", "search", "create", "slo"]);
  });
});

describe("chart: every object of the examples is described at every step where it is drawn", () => {
  it.each([["chart-api-latency"], ["chart-ci-duration"], ["chart-ci-stages"]])("%s", (name) => {
    describesEveryObject(name);
  });
});

describe("chart: the viewer", () => {
  agentChecks(chartScene, 1, "old.list", "item");
  viewerChecks(chartScene, 0, "old.list", "p95", "new.list");
});

describe("chart: how the viewer reaches the parts", () => {
  it("a bar selects its value, a category label its category, a legend entry its series, the frame the plot", () => {
    const r = rig(chartScene(), 1);
    const viewer = viewerOf(r.viz);
    for (const id of ["old.list", "new.item", "list", "old", "new", "p95", "latency"]) expect(viewer.hit(spot(r, id).x, spot(r, id).y)).toEqual({ kind: "object", id });
  });

  it("a point selects its value and the threshold line selects the threshold", () => {
    const r = rig(lineScene(), 1);
    const viewer = viewerOf(r.viz);
    for (const id of ["total.a", "total.c", "budget", "runs"]) expect(viewer.hit(spot(r, id).x, spot(r, id).y)).toEqual({ kind: "object", id });
  });

  it("a segment of a stacked bar selects its value", () => {
    const r = rig(stackedScene(), 2);
    const viewer = viewerOf(r.viz);
    for (const id of ["install.before", "rest.before", "install.after", "after"]) expect(viewer.hit(spot(r, id).x, spot(r, id).y)).toEqual({ kind: "object", id });
  });

  it("a step change drops what is no longer drawn", () => {
    const r = rig(lineScene(), 1);
    r.viz.select(["total.c", "total.a"]);
    void r.viz.setStep(3, { animate: false });
    expect(selected(r)).toEqual(["total.a"]);
  });
});
