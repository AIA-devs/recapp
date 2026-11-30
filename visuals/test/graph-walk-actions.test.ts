import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import type { Action } from "../src/core/timeline.js";
import { example, type Json } from "./helpers.js";
import { withSteps } from "./graph-walk-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("graph-walk: the worked timing of section 14", () => {
  const prices = example("graph-walk-token-prices");
  const race = example("graph-walk-settings-race");
  const packages = example("graph-walk-package-resolution");

  it("token-prices steps[1]: a visit, a hop that queues and prices, a failure hop", () =>
    expect(stepOf(prices, 1)).toEqual({
      rows: [
        "visit [wbnb] 0+800",
        "hop:wbnb-cake [wbnb-cake,cake] 0+1200",
        "hop:wbnb-x [wbnb-x] 0+1200",
        "chip:wbnb [wbnb] 0+800",
        "chip:usdt [usdt] 0+800",
        "chip:cake [cake] 1200+300",
      ],
      minMs: 1500,
    }));

  it("token-prices steps[2]: the taint spreads in two waves of 400 ms", () =>
    expect(stepOf(prices, 2)).toEqual({ rows: ["focus [x,y,wbnb-x] 0+800", "taint [x,y] 0+800"], minMs: 800 }));

  it("token-prices steps[9]: an edge opens", () =>
    expect(stepOf(prices, 9)).toEqual({ rows: ["camera [wbnb-x] 0+800", "open [wbnb-x] 0+800", "focus [] 800+800"], minMs: 1600 }));

  it("settings-race steps[2]: a level at a time, a race that ends at 2100", () =>
    expect(stepOf(race, 2)).toEqual({
      rows: [
        "visit [growth,security,org] 0+800",
        "hop:growth->checkout [growth->checkout,checkout] 0+1200",
        "hop:security->checkout [security->checkout,checkout] 0+2100",
        "chip:growth [growth] 0+800",
        "chip:security [security] 0+800",
        "chip:checkout [checkout] 1200+300",
      ],
      minMs: 2100,
    }));

  it("settings-race steps[3]: a restart replays the first visit", () =>
    expect(stepOf(race, 3)).toEqual({
      rows: [
        "visit [org,security,growth] 0+800",
        "hop:org->growth [org->growth,growth] 0+1200",
        "hop:org->security [org->security,security] 0+1200",
        "chip:growth [growth] 0+800",
        "chip:security [security] 0+800",
        "chip:checkout [checkout] 0+800",
        "value:checkout [checkout] 0+800",
      ],
      minMs: 1200,
    }));

  it("package-resolution steps[4]: a failure hop in a directed walk", () =>
    expect(stepOf(packages, 4)).toEqual({
      rows: [
        "callout:0 [http->json] 0+300",
        "visit [http,logger] 0+800",
        "hop:http->tls [http->tls] 0+1200",
        "chip:http [http] 0+800",
        "chip:json [json] 0+800",
        "chip:colors [colors] 0+800",
      ],
      minMs: 1200,
    }));
});

describe("graph-walk: what waits for a hop (section 8.4)", () => {
  it("a set, a mark and a pulse on the node a hop reaches start when its capsule arrives", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a"], set: { a: { badge: "new" } }, mark: { a: "added" }, pulse: ["a"] }]);
    const step = stepOf(scene, 1);
    expect(step.rows).toContain("set:a [a] 1200+300");
    expect(step.rows).toContain("mark:a [a] 1200+300");
    expect(step.rows).toContain("pulse:a [a] 1200+300");
    expect(step.minMs).toBe(1500);
  });

  it("a set on the edge where a failure hop ends waits for it", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", fail: { "s->a": "no" }, set: { "s->a": { status: "off" } } }]);
    expect(stepOf(scene, 1).rows).toContain("set:s->a [s->a] 1200+300");
  });

  it("a value that no hop carries is its own action at T1; a failure with no current node too", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { write: { a: "$2" }, fail: { "s->a": "no" } }]);
    const step = stepOf(scene, 1);
    expect(step.rows).toEqual(["value:a [a] 0+800", "fail:s->a [s->a] 0+800"]);
  });

  it("with an object that opens at the step, the actions start at T0 = 800", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a"], camera: ["a"] }]);
    expect(stepOf(scene, 1).rows[0]).toBe("camera [a] 0+800");
    expect(stepOf(scene, 1).rows).toContain("visit [s] 800+800");
    expect(stepOf(scene, 1).rows).toContain("hop:s->a [s->a,a] 800+1200");
  });
});
