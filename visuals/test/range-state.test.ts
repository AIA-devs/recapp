import { describe, expect, it } from "vitest";
import { schedule } from "../src/core/timeline.js";
import type { Motion } from "../src/core/frame.js";
import { placeOf } from "../src/templates/range/model.js";
import { drainedIds, filledFrom, tileNumberAt } from "../src/templates/range/state.js";
import type { RangeEngine } from "../src/templates/range/engine.js";
import { example } from "./helpers.js";
import { engineOf, rangeScene, withStep, withSteps } from "./range-fixtures.js";

function frameAt(engine: RangeEngine, step: number, t: number, motion: Motion = "full") {
  const timeline = schedule(engine.seeds(step), { motion, kinds: engine.kinds });
  return engine.frame(step, t, timeline, motion);
}

describe("range: sides at a position (section 2)", () => {
  const band = { from: 20, to: 40 };

  it("below when to <= x, above when from >= x, at when between; the edges belong to the sides", () => {
    expect(placeOf(band, 40)).toBe("below");
    expect(placeOf(band, 45)).toBe("below");
    expect(placeOf(band, 20)).toBe("above");
    expect(placeOf(band, 10)).toBe("above");
    expect(placeOf(band, 30)).toBe("at");
  });

  it("the active value is the value of the band at x, or 0 in a gap, hidden bands included", () => {
    const engine = engineOf(rangeScene());
    expect(engine.model.activeValue(30)).toBe(8);
    expect(engine.model.activeValue(20)).toBe(0);
    expect(engine.model.activeValue(65)).toBe(0);
    expect(engine.model.activeValue(80)).toBe(6);
    expect(engine.state(0).visible.has("d")).toBe(false);
  });
});

describe("range: the lasting fields (section 6)", () => {
  it("the cursor starts at plot.cursor.at, moves with cursor and returns with null", () => {
    const engine = engineOf(rangeScene());
    expect([-1, 0, 1, 2, 3, 4, 5].map((i) => engine.state(i).lasting.cursor)).toEqual([30, 30, 45, 45, 45, 45, 30]);
  });

  it("a drain keeps its tile until a step returns the side with null; a drained side is read at the cursor of that step", () => {
    const engine = engineOf(rangeScene());
    expect([-1, 0, 1, 2, 3, 4, 5].map((i) => engine.state(i).lasting.drains.above)).toEqual([null, null, null, "t0", "t0", "t0", null]);
    expect([...drainedIds(engine.model, engine.state(2).lasting)]).toEqual(["d"]);
    expect([...drainedIds(engine.model, engine.state(5).lasting)]).toEqual([]);
    expect(filledFrom(engine.state(3).lasting, "t0")).toBe("above");
    expect(filledFrom(engine.state(5).lasting, "t0")).toBeNull();
  });

  it("a hidden band on a drained side is drained, and appears drained when it is shown", () => {
    const engine = engineOf(rangeScene());
    expect(engine.state(2).visible.has("d")).toBe(false);
    expect(drainedIds(engine.model, engine.state(2).lasting).has("d")).toBe(true);
    const shown = engineOf(withStep(3, { show: ["d"] }));
    expect(shown.state(3).drawn.has("d")).toBe(true);
    const frame = frameAt(shown, 3, 2000);
    expect(frame.bands.get("d")?.sunk).toBe(1);
    const entering = frameAt(shown, 3, 400);
    expect(entering.bands.get("d")?.sunk).toBe(1);
  });

  it("a drain target shows its dash until the first step at which a drain into it is in effect, and its value after the side is restored", () => {
    const engine = engineOf(rangeScene());
    const texts = [-1, 0, 1, 2, 3, 4, 5].map((i) => tileNumberAt(engine.model, engine.state(i).lasting, "t0"));
    expect(texts).toEqual([null, null, null, 9, 9, 9, 9]);
    expect([-1, 5].map((i) => tileNumberAt(engine.model, engine.state(i).lasting, "ref"))).toEqual([9.05, 9.05]);
    expect([-1, 5].map((i) => tileNumberAt(engine.model, engine.state(i).lasting, "t1"))).toEqual([13, 13]);
  });

  it("a tile named only as a hidden drain target is filled although it is not drawn", () => {
    const engine = engineOf(withSteps([{ drain: { above: "t1" } }, { show: ["t1"] }]));
    expect(engine.state(0).drawn.has("t1")).toBe(false);
    expect(tileNumberAt(engine.model, engine.state(0).lasting, "t1")).toBe(13);
  });

  it("the state at a step depends only on the steps up to it", () => {
    const full = engineOf(rangeScene());
    const cut = engineOf({ ...rangeScene(), steps: (rangeScene()["steps"] as unknown[]).slice(0, 4) });
    for (let i = -1; i < 4; i++) {
      expect(cut.state(i).lasting).toEqual(full.state(i).lasting);
      expect([...cut.state(i).drawn]).toEqual([...full.state(i).drawn]);
    }
  });

  it("no cursor in the plot: no cursor in any state and every bar is dark", () => {
    const scene = { ...rangeScene(), plot: { ...(rangeScene()["plot"] as object), cursor: undefined, sides: undefined, active: undefined }, steps: [{ say: "x" }] };
    const engine = engineOf(JSON.parse(JSON.stringify(scene)));
    expect(engine.state(0).lasting.cursor).toBeNull();
    const frame = frameAt(engine, 0, 0);
    expect(frame.cursor).toBeNull();
    expect([...frame.bands.values()].map((band) => band.fill.to)).toEqual(["dark", "dark", "dark", "dark"]);
  });
});

describe("range: the frame at a time (sections 6, 9, 13)", () => {
  it("the fills follow the cursor: dark below, light above, accent at it", () => {
    const engine = engineOf(rangeScene());
    const frame = frameAt(engine, 0, 0);
    const fills = Object.fromEntries([...frame.bands].map(([id, band]) => [id, band.fill.to]));
    expect(fills).toEqual({ a: "dark", b: "accent", c: "light", d: "light" });
  });

  it("the cursor moves along the curve of 3.8 in 1200 ms from the old place to the new one, in both directions", () => {
    const engine = engineOf(rangeScene());
    expect(frameAt(engine, 1, 0).cursor?.at).toBe(30);
    expect(frameAt(engine, 1, 1200).cursor?.at).toBe(45);
    const half = frameAt(engine, 1, 600).cursor?.at ?? 0;
    expect(half).toBeCloseTo(37.5, 6);
    const back = frameAt(engine, 5, 600).cursor?.at ?? 0;
    expect(back).toBeCloseTo(37.5, 6);
  });

  it("the readout changes at once when the cursor crosses the edge of a band and is never between two values; the fills follow at every moment", () => {
    const engine = engineOf(rangeScene());
    const seen: string[] = [];
    const fillsOfB: string[] = [];
    for (let t = 0; t <= 1200; t += 10) {
      const frame = frameAt(engine, 1, t);
      const active = frame.cursor?.active?.to ?? "";
      if (seen[seen.length - 1] !== active) seen.push(active);
      const fill = frame.bands.get("b")?.fill.to ?? "";
      if (fillsOfB[fillsOfB.length - 1] !== fill) fillsOfB.push(fill);
      const at = frame.cursor?.at ?? 0;
      expect(frame.cursor?.active?.from).toBe(active);
      expect(["8", "0", "3"]).toContain(active);
      expect(active).toBe(String(engine.model.activeValue(at)));
    }
    expect(seen).toEqual(["8", "3"]);
    expect(fillsOfB).toEqual(["accent", "dark"]);
  });

  it("the tab reads the position in whole numbers while both ends have none, and the exact new number at the end", () => {
    const engine = engineOf(withStep(1, { cursor: 45.5 }));
    const texts = new Set<string>();
    for (let t = 0; t <= 1200; t += 50) texts.add(frameAt(engine, 1, t).cursor?.position.to ?? "");
    expect(frameAt(engine, 1, 0).cursor?.position.to).toBe("30");
    expect(frameAt(engine, 1, 1200).cursor?.position.to).toBe("45.5");
    for (const text of texts) expect(/^\d+(\.\d)?$/.test(text)).toBe(true);
    const whole = engineOf(rangeScene());
    for (let t = 0; t <= 1200; t += 50) expect(frameAt(whole, 1, t).cursor?.position.to).toMatch(/^\d+$/);
  });

  it("a drain sinks the fills of its side from T1 in 1200 ms, then the arrow fades and the number appears by 1500 ms", () => {
    const engine = engineOf(rangeScene());
    const at = (t: number) => frameAt(engine, 2, t);
    expect(at(0).bands.get("c")?.sunk).toBe(0);
    expect(at(799).arrows).toEqual([]);
    expect(at(800 + 600).bands.get("d")?.sunk).toBeGreaterThan(0.45);
    expect(at(800 + 1200).bands.get("d")?.sunk).toBe(1);
    expect(at(800 + 1200).arrows[0]?.growth).toBe(1);
    expect(at(800 + 1350).arrows[0]?.opacity).toBeCloseTo(0.5, 5);
    expect(at(800 + 1500).arrows).toEqual([]);
    expect(at(800 + 1200).tiles.get("t0")?.number).toEqual({ from: "—", to: "9", p: 0 });
    expect(at(800 + 1350).tiles.get("t0")?.number.p).toBeCloseTo(0.5, 5);
    expect(at(800 + 1500).tiles.get("t0")?.number.p).toBe(1);
    expect(frameAt(engine, 3, 0).tiles.get("t0")?.number).toEqual({ from: "9", to: "9", p: 1 });
  });

  it("a band that is not on the drained side is not touched, and the other side's bars stay filled", () => {
    const engine = engineOf(rangeScene());
    const frame = frameAt(engine, 2, 2300);
    expect([...frame.bands].map(([id, band]) => [id, band.sunk])).toEqual([["a", 0], ["b", 0], ["c", 0], ["d", 1]]);
  });

  it("the undrain rises the fills along the curve, and each bar takes the fill of the cursor's place at that moment", () => {
    const engine = engineOf(rangeScene());
    const start = frameAt(engine, 5, 0);
    expect(start.bands.get("d")?.sunk).toBe(1);
    expect(frameAt(engine, 5, 800).bands.get("d")?.sunk).toBe(0);
    const middle = frameAt(engine, 5, 400).bands.get("d");
    expect(middle?.sunk).toBeGreaterThan(0.4);
    expect(middle?.sunk).toBeLessThan(0.6);
    expect(frameAt(engine, 5, 1200).bands.get("b")?.fill.to).toBe("accent");
  });

  it("a verdict is computed from the texts the tiles show: it appears when the drain fills the tile", () => {
    const engine = engineOf(withSteps([{ show: ["t0", "ref", "c0"], drain: { above: "t0" } }]));
    expect(frameAt(engine, 0, 0).rows.get("c0")?.verdict).toEqual({ from: null, to: "holds", p: 0 });
    expect(frameAt(engine, 0, 2300).rows.get("c0")?.verdict).toEqual({ from: null, to: "holds", p: 1 });
    const far = engineOf(withSteps([{ show: ["t0", "ref", "c0"], drain: { above: "t0" } }], { ...rangeScene(), tiles: [{ id: "t0", label: "a", value: 9, hidden: true }, { id: "ref", label: "b", value: 12, hidden: true }, { id: "t1", label: "c", value: 1, hidden: true }] }));
    expect(frameAt(far, 0, 2300).rows.get("c0")?.verdict.to).toBe("fails");
  });

  it("reduced motion: the cursor, the fills and the sides cross-fade in 200 ms and no arrow is drawn", () => {
    const engine = engineOf(rangeScene());
    const middle = frameAt(engine, 1, 100, "reduced");
    expect(middle.cursor?.from).toBe(30);
    expect(middle.cursor?.at).toBe(45);
    expect(middle.cursor?.p).toBeCloseTo(0.5, 5);
    expect(middle.bands.get("b")?.fill).toEqual({ from: "accent", to: "dark", p: expect.closeTo(0.5, 5) });
    const drain = frameAt(engine, 2, 800 + 100, "reduced");
    expect(drain.arrows).toEqual([]);
    expect(drain.bands.get("d")?.sunk).toBeCloseTo(0.5, 5);
  });

  it("the examples jump to any step with the cursor, the sides and the fills of that step", () => {
    const engine = engineOf(example("range-request-timeouts"));
    expect(engine.state(3).lasting.cursor).toBe(800);
    expect(engine.state(3).lasting.drains.above).toBeNull();
    expect(engine.state(4).lasting.drains.above).toBe("cut800");
    const fills = [...frameAt(engine, 4, 3000).bands].map(([id, band]) => [id, band.fill.to, band.sunk]);
    expect(fills.filter(([, , sunk]) => sunk === 1).map(([id]) => id)).toEqual(["r9", "r10"]);
    expect(fills.filter(([, fill]) => fill === "dark").map(([id]) => id)).toEqual(["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8"]);
    expect(fills.filter(([, fill]) => fill === "accent")).toEqual([]);
  });
});
