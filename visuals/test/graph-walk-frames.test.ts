import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createVizWithHost } from "../src/runtime/viz.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { rig } from "./selection-rig.js";
import { walkScene } from "./graph-walk-fixtures.js";

const SCENES: [string, () => Json][] = [
  ["token-prices", () => example("graph-walk-token-prices")],
  ["settings-race", () => example("graph-walk-settings-race")],
  ["package-resolution", () => example("graph-walk-package-resolution")],
  ["walk", () => walkScene()],
  ...readdirSync("test/fixtures/graph-walk").map((file): [string, () => Json] => [file, () => JSON.parse(readFileSync(`test/fixtures/graph-walk/${file}`, "utf8")) as Json]),
];

function opacityOf(el: Element | null): number {
  let out = 1;
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.getAttribute("visibility") === "hidden") return 0;
    const value = node.getAttribute("opacity");
    if (value !== null) out *= Number(value);
  }
  return out;
}

describe.each(SCENES)("graph-walk frames: %s", (_name, make) => {
  for (const motion of ["full", "reduced"] as const) {
    it(`draws every step at four moments with ${motion} motion`, () => {
      const host = new FakeHost();
      const viz = createVizWithHost(host, host.container(), make(), { step: -1, motion });
      host.frame();
      const count = viz.steps.length;
      for (let step = -1; step < count; step++) {
        const minMs = step >= 0 ? (viz.steps[step]?.minMs ?? 0) : 0;
        for (const f of [0, 0.3, 0.6, 1]) {
          viz.seek(step, Math.round(minMs * f));
          host.frame();
        }
      }
      viz.destroy();
    });
  }
});

describe("graph-walk frames: what is drawn", () => {
  const at = (scene: Json, step: number, ms: number) => {
    const r = rig(scene, step);
    r.viz.seek(step, ms);
    r.host.frame();
    return r;
  };

  it("a hop is drawn as a capsule while it travels and is gone when it has arrived", () => {
    const early = at(example("graph-walk-token-prices"), 1, 600);
    expect(early.root.querySelectorAll(".rv-gw-hop").length).toBe(2);
    const late = at(example("graph-walk-token-prices"), 1, 1500);
    expect(late.root.querySelectorAll(".rv-gw-hop").length).toBe(0);
  });

  it("the race loser is struck through at the end of its path, and gone at 2100", () => {
    const refused = at(example("graph-walk-settings-race"), 2, 1950);
    expect(refused.root.querySelectorAll(".rv-gw-hop-refused").length).toBe(1);
    expect(at(example("graph-walk-settings-race"), 2, 2100).root.querySelectorAll(".rv-gw-hop").length).toBe(0);
  });

  it("the value of a node comes into its plate when the hop arrives, and not before", () => {
    const value = (r: ReturnType<typeof at>) => Math.max(0, ...[...r.root.querySelectorAll('.rv-gw-node[data-id="cake"] .rv-gw-value')].filter((el) => el.textContent === "$2.41").map((el) => opacityOf(el)));
    expect(value(at(example("graph-walk-token-prices"), 1, 600))).toBe(0);
    expect(value(at(example("graph-walk-token-prices"), 1, 1500))).toBe(1);
  });

  it("the stipple of a taint comes in wave by wave", () => {
    const stipple = (ms: number, id: string) => opacityOf(at(example("graph-walk-token-prices"), 2, ms).root.querySelector(`.rv-gw-node[data-id="${id}"] .rv-gw-stipple`));
    expect(stipple(200, "x")).toBeGreaterThan(0);
    expect(stipple(200, "y")).toBe(0);
    expect(stipple(800, "y")).toBeGreaterThan(0.9);
  });

  it("chips: one for each node that is queued or visited, in the panel", () => {
    const r = at(example("graph-walk-token-prices"), 1, 1500);
    const shown = [...r.root.querySelectorAll(".rv-gw-chip")].filter((el) => opacityOf(el) > 0.5).map((el) => el.getAttribute("data-id"));
    expect(shown.sort()).toEqual(["cake", "usdt", "wbnb"]);
  });

  it("a ghost is drawn only while it is shown", () => {
    const ghost = (step: number) => opacityOf(at(example("graph-walk-token-prices"), step, 1000).root.querySelector('.rv-gw-ghost[data-id="ghost-pool-x"]'));
    expect(ghost(12)).toBe(0);
    expect(ghost(13)).toBe(1);
    expect(ghost(14)).toBe(0);
  });

  it("while an edge is open the graph and the panel are not drawn, its end nodes are", () => {
    const r = at(example("graph-walk-token-prices"), 9, 1600);
    expect(opacityOf(r.root.querySelector('.rv-gw-node[data-id="cake"]'))).toBe(0);
    expect(opacityOf(r.root.querySelector(".rv-gw-panel"))).toBe(0);
    expect(opacityOf(r.root.querySelector('.rv-gw-node[data-id="wbnb"]'))).toBeGreaterThan(0.9);
    expect(opacityOf(r.root.querySelector('.rv-edge[data-id="wbnb-x"]'))).toBe(0);
    expect(opacityOf(r.root.querySelector(".rv-gw-open"))).toBe(1);
  });

  it("an opened edge with an anatomy inside draws the anatomy in its frame, and no placeholder", () => {
    const r = at(example("graph-walk-token-prices"), 9, 1600);
    const open = r.root.querySelector(".rv-gw-open");
    expect(opacityOf(open)).toBe(1);
    expect(open?.querySelector(".rv-an")).not.toBeNull();
    expect(open?.querySelector(".rv-placeholder-box")).toBeNull();
    expect([...(open?.querySelectorAll(".rv-an-part") ?? [])].map((el) => el.getAttribute("data-id"))).toEqual(["side-wbnb", "side-x"]);
    const texts = [...(open?.querySelectorAll("text") ?? [])].filter((el) => opacityOf(el) > 0.5).map((el) => el.textContent);
    expect(texts).toEqual(expect.arrayContaining(["Pool WBNB / X", "WBNB side", "X side", "$737k", "$1.48M", "?"]));
    expect(opacityOf(at(example("graph-walk-token-prices"), 8, 1000).root.querySelector(".rv-gw-open"))).toBe(0);
  });

  it("the anatomy inside an opened edge is evaluated and decides with the steps that name its objects", () => {
    const evaluated = (step: number) => [...at(example("graph-walk-token-prices"), step, 1000).root.querySelectorAll(".rv-an-evaluated text")].filter((el) => opacityOf(el) > 0.5).map((el) => el.textContent);
    expect(evaluated(9)).toEqual([]);
    expect(evaluated(10)).toEqual(["L", "=", "$737k", "+", "?", "=", "?"]);
    const outcome = (step: number) => [...at(example("graph-walk-token-prices"), step, 1000).root.querySelectorAll(".rv-an-decision text")].filter((el) => opacityOf(el) > 0.5).map((el) => el.textContent);
    expect(outcome(10)).toContain("?");
    expect(outcome(11)).toEqual(expect.arrayContaining(["skip write", "keep stored"]));
  });

  it("the example chip is drawn in an illustrative scene, at every step, and not in another", () => {
    const chip = (scene: Json, step: number) => rig(scene, step).root.querySelectorAll(".rv-example-chip").length;
    expect(chip(example("graph-walk-token-prices"), -1)).toBe(1);
    expect(chip(example("graph-walk-token-prices"), 9)).toBe(1);
    expect(chip(example("graph-walk-settings-race"), 2)).toBe(0);
  });

  it("a scene with no visit or enqueue draws no panel", () => {
    const scene: Json = { ...walkScene(), steps: [{ say: "Only the graph." }] };
    expect(rig(scene, 0).root.querySelector(".rv-gw-panel")).toBeNull();
  });
});
