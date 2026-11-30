import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import { example, type Json } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";
import { rangeScene, withStep, withPlot } from "./range-fixtures.js";

const POOL = () => example("range-pool-gap");
const TIMEOUTS = () => example("range-request-timeouts");

describe("range: payload and text (section 10)", () => {
  it("the plot: axis, quantity, cursor, active value, drained sides, its sides in words and what it contains", () => {
    const { element, item } = described(POOL(), "ticks", 3);
    expect(item).toMatchObject({ id: "ticks", type: "plot", label: "Liquidity by price range", axis: { label: "price tick", unit: null, from: -120, to: 120 }, quantity: { label: "liquidity", unit: null }, cursor: { at: 5, label: "current price" }, active: 0, drained: { above: "t0" } });
    expect(item.relations.map((r) => [r.role, r.id])).toEqual(["b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8"].map((id) => ["contains", id]));
    expect(element.text).toContain('1. Plot "Liquidity by price range" (id ticks), liquidity over price tick, from −120 to 120. Cursor "current price" at 5. active liquidity at the cursor: 0.');
    expect(element.text).toContain("   Below the cursor: holds token1. Above: holds token0.");
    expect(element.text).toContain('   Drained: above into "token0 out".');
    expect(element.text).toContain("   Contains: −120 to −90, −90 to −60,");
  });

  it("the plot at a step with no drain, no readout or no cursor leaves the sentence out", () => {
    expect(described(POOL(), "ticks", 1).item.drained).toEqual({});
    expect(described(POOL(), "ticks", 1).element.text).not.toContain("Drained:");
    expect(described(TIMEOUTS(), "latency", 0).item).toMatchObject({ active: null, cursor: { at: 300, label: "client timeout" } });
    expect(described(TIMEOUTS(), "latency", 0).element.text).toContain("Cursor \"client timeout\" at 300 ms.");
    expect(described(TIMEOUTS(), "latency", 0).element.text).not.toContain("at the cursor:");
    const bare = withPlot({ cursor: undefined, sides: undefined, active: undefined }, { ...rangeScene(), steps: [{ say: "x" }] });
    expect(described(bare, "load", 0).item).toMatchObject({ cursor: null, active: null });
    expect(described(bare, "load", 0).element.text).not.toContain("Cursor");
  });

  it("a band: its numbers, its side, the sides' words, whether it is drained, and the tile it is drained into", () => {
    const at = described(POOL(), "b4", 0);
    expect(at.item).toMatchObject({ type: "band", label: "−30 to −10", from: -30, to: -10, value: 1.2, unit: null, side: "at", drained: false });
    expect(at.element.text).toContain('1. Band "−30 to −10" (id b4), in "Liquidity by price range": 1.2 from −30 to −10. At the cursor.');
    const below = described(POOL(), "b4", 1);
    expect(below.item).toMatchObject({ side: "below", drained: false });
    expect(below.element.text).toContain("Below the cursor: holds token1.");
    const drained = described(POOL(), "b5", 3);
    expect(drained.item).toMatchObject({ side: "above", drained: true });
    expect(drained.item.relations).toEqual([{ role: "inside", id: "ticks", label: "Liquidity by price range" }, { role: "drained-into", id: "t0", label: "token0 out" }]);
    expect(drained.element.text).toContain('Above the cursor: holds token0. Drained into "token0 out".');
  });

  it("a band with the axis and quantity units, a label of its own, and a band without a cursor", () => {
    const { element, item } = described(TIMEOUTS(), "r4", 1);
    expect(item).toMatchObject({ value: 900, unit: null, side: "above", drained: true });
    expect(element.text).toContain('Band "300 to 400" (id r4), in "Searches by response time": 900 from 300 to 400 ms. Above the cursor: cut off. Drained into "cut off at 300 ms".');
    const scene = withPlot({ quantity: { label: "requests", unit: "req" } }, rangeScene());
    expect(described(scene, "c", 0).element.text).toContain('Band "mid" (id c), in "Load by response time": 3 req from 40 to 60 ms. Above the cursor: dropped.');
    const bare = withPlot({ cursor: undefined, sides: undefined, active: undefined }, { ...rangeScene(), steps: [{ say: "x" }] });
    expect(described(bare, "a", 0).item).toMatchObject({ side: null, drained: false });
    expect(described(bare, "a", 0).element.text).not.toContain("cursor.");
  });

  it("a band set a label by a step is selected under it", () => {
    const scene = withStep(1, { set: { a: { label: "quick" } } });
    expect(described(scene, "a", 1).item.label).toBe("quick");
    expect(described(scene, "a", 0).item.label).toBe("0 to 20");
  });

  it("a tile: its number, its unit, the side that fills it; not filled yet before its drain", () => {
    const { element, item } = described(POOL(), "t0", 3);
    expect(item).toMatchObject({ type: "tile", label: "token0 out", value: 41.7, unit: "token0", filledFrom: "above" });
    expect(element.text).toContain('1. Tile "token0 out" (id t0), 41.7 token0. Filled by draining the side above the cursor.');
    const later = described(POOL(), "t0", 5);
    expect(later.item).toMatchObject({ value: 41.7, filledFrom: "above" });
    const restored = described(TIMEOUTS(), "cut300", 3);
    expect(restored.item).toMatchObject({ value: 2100, filledFrom: null });
    expect(restored.element.text).not.toContain("Filled by");
    const early = withStep(0, { show: ["t0"] });
    const unfilled = described(early, "t0", 0);
    expect(unfilled.item.value).toBeNull();
    expect(unfilled.element.text).toContain('1. Tile "dropped" (id t0), not filled yet.');
  });

  it("a comparison: what it compares, the verdict and the difference as section 11 writes it", () => {
    const { element, item } = described(POOL(), "match0", 5);
    expect(item).toMatchObject({ type: "comparison", a: "t0", b: "sum0", within: 0.01, relative: true, holds: true, difference: "0.007 %" });
    expect(item.relations.map((r) => [r.role, r.id])).toEqual([["compares", "t0"], ["compares", "sum0"]]);
    expect(element.text).toContain('1. Comparison "matches the tick sum" (id match0), token0 out 41.7 ≈ token0 by ticks 41.703, within 0.01 %. Holds: they differ by 0.007 %.');
    expect(described(TIMEOUTS(), "log", 2).element.text).toContain("cut off at 300 ms 2100 ≈ timeouts in the log 2093, within 1 %. Does not hold: they differ by 0.3 %.".replace("Does not hold", "Holds"));
  });

  it("a comparison that fails, one without a number, one in the unit of the tiles, one against 0", () => {
    const scene = (tiles: Json[], row: Json) => ({ ...rangeScene(), tiles, comparisons: [{ id: "c0", label: "check", a: "t0", b: "ref", ...row }], steps: [{ show: ["t0", "ref", "c0"], drain: { above: "t0" } }] });
    const tile = (id: string, value: number | string, extra: Json = {}) => ({ id, label: id, value, ...extra });
    const fails = described(scene([tile("t0", 10), tile("ref", 9.75)], { within: 1 }), "c0", 0);
    expect(fails.element.text).toContain("t0 10 ≈ ref 9.75, within 1 %. Does not hold: they differ by 2.6 %.");
    expect(fails.item).toMatchObject({ holds: false, difference: "2.6 %" });
    const text = described(scene([tile("t0", 10), tile("ref", "n/a")], { within: 1 }), "c0", 0);
    expect(text.element.text).toContain('Not compared at this step: "ref" has no number.');
    expect(text.item).toMatchObject({ holds: null, difference: null });
    const absolute = described(scene([tile("t0", 10.5, { unit: "ms" }), tile("ref", 10, { unit: "ms" })], { within: 1, relative: false }), "c0", 0);
    expect(absolute.element.text).toContain("t0 10.5 ≈ ref 10, within 1 ms. Holds: they differ by 0.5 ms.");
    const zero = described(scene([tile("t0", 0), tile("ref", 0)], { within: 1 }), "c0", 0);
    expect(zero.element.text).toContain("Holds: both are 0.");
    expect(zero.item).toMatchObject({ holds: true, difference: null });
    const dash = described({ ...scene([tile("t0", 10), tile("ref", 10)], { within: 1 }), steps: [{ show: ["t0", "ref", "c0"] }, { drain: { above: "t0" } }] } as Json, "c0", 0);
    expect(dash.element.text).toContain('t0 — ≈ ref 10, within 1 %. Not compared at this step: "t0" has no number.');
    expect(dash.item).toMatchObject({ holds: null, difference: null });
  });

  it("a ghost: what would have happened otherwise, beside its tile", () => {
    const { element, item } = described(POOL(), "frozen", 6);
    expect(item).toMatchObject({ type: "ghost", label: "row frozen", sublabel: "value from August", of: "t0" });
    expect(item.relations).toEqual([{ role: "beside", id: "t0", label: "token0 out" }]);
    expect(element.text).toContain('1. Ghost "row frozen" (id frozen), "value from August", beside tile "token0 out": what would have happened otherwise, not what happened.');
  });

  it("a scene with illustrative says so, once, after the first sentence", () => {
    const { element, item } = described(POOL(), "t0", 3);
    expect(element.text.split("\n")[1]).toBe("This picture is marked as an example: its names and numbers show how it works and were not measured.");
    expect(element.payload.illustrative).toBe(true);
    expect(item).not.toHaveProperty("illustrative");
    expect(described(TIMEOUTS(), "cut300", 1).element.payload).not.toHaveProperty("illustrative");
  });

  it("the Tab order: tiles, comparisons, the plot, the bands in order, the ghosts, drawn objects only", () => {
    expect(order(POOL(), 5)).toEqual(["t0", "t1", "sum0", "match0", "ticks", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8"]);
    expect(order(POOL(), 6)).toEqual(["t0", "t1", "sum0", "match0", "ticks", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "frozen"]);
    expect(order(POOL(), 0)).toEqual(["ticks", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8"]);
  });

  it("a hidden band that is drained is not selectable, but its side counts at the plot", () => {
    const scene = rangeScene();
    expect(order(scene, 2)).not.toContain("d");
    expect(described(scene, "load", 2).item.drained).toEqual({ above: "t0" });
  });
});

describe("range: every drawn object of the examples is described, and the viewer and the agent can select them (section 10, SPEC 10)", () => {
  it.each(["range-pool-gap", "range-request-timeouts"])("describesEveryObject: %s", (name) => describesEveryObject(name));

  it("describeElement answers for an object that is drawn and null for one that is not", () => {
    const visual = visualOf(POOL());
    expect(describeElement(visual, "t0", 3)?.id).toBe("t0");
    expect(describeElement(visual, "t0", 2)).toBeNull();
    expect(describeElement(visual, "nothing", 3)).toBeNull();
  });

  describe("pool-gap at the step of the first drain", () => {
    viewerChecks(POOL, 3, "t0", "b3", "t1");
    agentChecks(POOL, 3, "b2", "t0");
  });

  describe("request-timeouts at the check", () => {
    viewerChecks(TIMEOUTS, 2, "log", "r2", "cut800");
    agentChecks(TIMEOUTS, 2, "r5", "cut300");
  });
});
