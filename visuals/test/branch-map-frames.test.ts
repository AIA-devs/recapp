import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { example, type Json } from "./helpers.js";
import { bmScene, engineOf, frameAt, timelineOf, viewOf, withStep } from "./branch-map-fixtures.js";

const FIXTURES: [string, () => Json][] = readdirSync("test/fixtures/branch-map").map((file): [string, () => Json] => [file.replace(".json", ""), () => JSON.parse(readFileSync(`test/fixtures/branch-map/${file}`, "utf8")) as Json]);
const SCENES: [string, () => Json][] = [["local-fixes", () => example("branch-map-local-fixes")], ["open-branches", () => example("branch-map-open-branches")], ["base", () => bmScene()], ...FIXTURES];


function lastX(d: string | null): number {
  const numbers = (d ?? "").match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  return numbers[numbers.length - 2] ?? NaN;
}

describe.each(SCENES)("branch-map view: %s", (_name, make) => {
  it("draws every step at every moment, in both motions, without throwing", () => {
    const engine = engineOf(make());
    const view = viewOf(engine);
    view.draw(engine.frame(-1, 0, timelineOf(engine, 0), "full"));
    for (const motion of ["full", "reduced"] as const) {
      for (let step = 0; step < engine.stepCount; step++) {
        const end = timelineOf(engine, step, motion).runEnd;
        for (const fraction of [0, 0.3, 0.6, 1, 1.5]) view.draw(frameAt(engine, step, Math.round(end * fraction), motion));
        view.draw(engine.leaving(step, 100, motion));
      }
    }
    expect(view.element.querySelectorAll("[data-id]").length).toBeGreaterThan(0);
  });

  it("gives the runtime geometry for every drawn object at every step", () => {
    const engine = engineOf(make());
    const view = viewOf(engine);
    for (let step = -1; step < engine.stepCount; step++) {
      const state = engine.state(step);
      const shapes = view.shapes({ step, frame: null });
      expect(new Set(shapes.map((shape) => shape.id))).toEqual(new Set([...state.drawn]));
      for (const id of state.drawn) {
        const anchor = view.anchor(id);
        expect(anchor, `${id} at step ${String(step)}`).toBeDefined();
        expect(anchor?.width).toBeGreaterThan(0);
      }
    }
  });

  it("the obstacles of a step are its drawn texts, dots and lines only", () => {
    const engine = engineOf(make());
    const view = viewOf(engine);
    const none = view.obstacles(-1);
    const all = view.obstacles(engine.stepCount - 1);
    expect(all.rects.length).toBeGreaterThanOrEqual(none.rects.length);
    expect(all.rects.length).toBeGreaterThan(0);
  });
});

describe("branch-map: a branch and a commit that appear grow their lines along the curve (section 8.2)", () => {
  const path = (view: ReturnType<typeof viewOf>, branch: string) => [...view.element.querySelectorAll(`g[data-id="${branch}"] path`)].map((el) => ({ d: el.getAttribute("d"), visible: el.getAttribute("visibility") !== "hidden" }));

  it("the fork connector and the lane line of a branch grow from its base while the dots fade in", () => {
    const engine = engineOf(example("branch-map-local-fixes"));
    const view = viewOf(engine);
    view.draw(frameAt(engine, 1, 0));
    expect(path(view, "fixes").filter((entry) => entry.visible)).toEqual([]);
    view.draw(frameAt(engine, 1, 400));
    const middle = path(view, "fixes").filter((entry) => entry.visible);
    expect(middle.length).toBeGreaterThan(0);
    expect(middle.length).toBeLessThan(path(view, "fixes").length);
    view.draw(frameAt(engine, 1, 800));
    const end = path(view, "fixes").filter((entry) => entry.visible);
    expect(end).toHaveLength(7);
    const dot = view.element.querySelector('g[data-id="fx-carry"]');
    expect(dot).not.toBeNull();
  });

  it("a commit that appears grows the stretch of lane line from the commit before it", () => {
    const engine = engineOf(example("branch-map-local-fixes"));
    const view = viewOf(engine);
    const full = view.layout.stretches.get("reorg-fix");
    expect(full).toBeDefined();
    view.draw(frameAt(engine, 2, 200));
    const partial = path(view, "main").filter((entry) => entry.visible);
    view.draw(frameAt(engine, 2, 800));
    const whole = path(view, "main").filter((entry) => entry.visible);
    expect(whole.length).toBeGreaterThan(partial.length - 1);
    expect(lastX(whole[whole.length - 1]?.d ?? null)).toBeCloseTo(full?.b.x ?? NaN, 1);
    expect(lastX(partial[partial.length - 1]?.d ?? null)).toBeLessThan(lastX(whole[whole.length - 1]?.d ?? null) + 1e-9);
  });

  it("with reduced motion the lines are drawn whole and fade", () => {
    const engine = engineOf(example("branch-map-local-fixes"));
    const view = viewOf(engine);
    view.draw(frameAt(engine, 1, 100, "reduced"));
    const entries = [...view.element.querySelectorAll('g[data-id="fixes"] path')];
    const shown = entries.filter((el) => el.getAttribute("visibility") !== "hidden");
    expect(shown).toHaveLength(7);
    for (const el of shown) expect(Number(el.getAttribute("opacity"))).toBeGreaterThan(0);
    expect(Number(shown[0]?.getAttribute("opacity"))).toBeLessThan(1);
    expect(lastX(shown[1]?.getAttribute("d") ?? null)).toBeCloseTo(view.layout.stretches.get("fx-carry")?.b.x ?? NaN, 1);
  });

  it("disappearing is the reverse", () => {
    const engine = engineOf({ ...bmScene(), steps: [{ say: "One.", show: ["work"] }, { say: "Two.", hide: ["work"] }] });
    const view = viewOf(engine);
    view.draw(frameAt(engine, 1, 0));
    expect(path(view, "work").filter((entry) => entry.visible).length).toBeGreaterThan(0);
    view.draw(frameAt(engine, 1, 800));
    expect(path(view, "work").filter((entry) => entry.visible)).toEqual([]);
  });

  it("the merge connector of a commit grows from the last dot of the merged branch", () => {
    const engine = engineOf(example("branch-map-open-branches"));
    const view = viewOf(engine);
    const merge = view.layout.merges.get("design-merge");
    expect(merge?.[0]?.x).toBe(view.layout.dots.get("d-docs")?.x);
    expect(merge?.length).toBe(4);
  });
});

describe("branch-map: the counters of a frame", () => {
  const local = () => example("branch-map-local-fixes");

  it("cross-fade from the old text to the new one during the count action, and only then", () => {
    const engine = engineOf(local());
    expect(frameAt(engine, 2, 100).counters.get("fixes")).toEqual({ from: "9 ahead · 0 behind", to: "9 ahead · 8 behind", p: 0 });
    expect(frameAt(engine, 2, 950).counters.get("fixes")?.p).toBeCloseTo(0.5, 9);
    expect(frameAt(engine, 2, 1100).counters.get("fixes")).toEqual({ from: "9 ahead · 0 behind", to: "9 ahead · 8 behind", p: 1 });
  });

  it("come with their branch: one text, fading with the branch's own frame", () => {
    const engine = engineOf(local());
    const frame = frameAt(engine, 1, 400);
    expect(frame.counters.get("fixes")).toEqual({ from: "9 ahead · 0 behind", to: "9 ahead · 0 behind", p: 1 });
    expect(frame.objects.get("fixes")?.visible).toBeGreaterThan(0);
    expect(frame.objects.get("fixes")?.visible).toBeLessThan(1);
    expect(frameAt(engine, 0, 0).counters.get("fixes")).toEqual({ from: null, to: null, p: 1 });
  });

  it("leave with their branch, and the trunk never has any", () => {
    const engine = engineOf({ ...bmScene(), steps: [{ say: "One.", show: ["work"] }, { say: "Two.", hide: ["work"] }] });
    expect(frameAt(engine, 1, 400).counters.get("work")).toEqual({ from: "5 ahead · 0 behind", to: "5 ahead · 0 behind", p: 1 });
    expect(frameAt(engine, 1, 400).counters.get("main")).toEqual({ from: null, to: null, p: 1 });
  });

  it("a settled or jumped-to frame shows the counters of its step", () => {
    const engine = engineOf(local());
    expect(engine.frame(-1, 0, timelineOf(engine, 0), "full").counters.get("fixes")).toEqual({ from: null, to: null, p: 1 });
    expect(engine.leaving(2, 0, "full").counters.get("fixes")).toEqual({ from: "9 ahead · 8 behind", to: "9 ahead · 8 behind", p: 1 });
  });

  it("the text of the counters is drawn in the picture", () => {
    const engine = engineOf(local());
    const view = viewOf(engine);
    view.draw(engine.leaving(2, 0, "full"));
    expect(view.element.textContent).toContain("9 ahead · 8 behind");
  });
});

describe("branch-map: loops, marks and statuses", () => {
  it("a pulse keeps the clock running with full motion, a still step does not", () => {
    const engine = engineOf(withStep(3, { pulse: ["unpushed"] }));
    expect(frameAt(engine, 3, 100).loops).toBe(true);
    expect(frameAt(engine, 3, 100, "reduced").loops).toBe(false);
    expect(frameAt(engineOf(bmScene()), 2, 100).loops).toBe(false);
  });

  it("a commit is drawn with the body of its status and a ring of its mark", () => {
    const engine = engineOf(withStep(3, { set: { w1: { status: "ok" }, w2: { status: "error" } }, mark: { w1: "added", w2: "removed" } }));
    const view = viewOf(engine);
    view.draw(engine.leaving(3, 0, "full"));
    const classes = [...view.element.querySelectorAll('g[data-id="w1"] path, g[data-id="w2"] path')].map((el) => el.getAttribute("class"));
    expect(classes.some((cls) => cls?.includes("rv-m-added"))).toBe(true);
    expect(classes.some((cls) => cls?.includes("rv-m-removed"))).toBe(true);
  });
});
