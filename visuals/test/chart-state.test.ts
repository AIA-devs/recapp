import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { assignLooks } from "../src/templates/chart/model.js";
import { axisOf, changeOf, sumText, tickStep, verdictOf } from "../src/templates/chart/numbers.js";
import { numberAt } from "../src/templates/chart/state.js";
import type { ChartEngine } from "../src/templates/chart/engine.js";
import { chartEngine, chartScene, lineScene, stackedScene } from "./chart-fixtures.js";
import { example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

function rows(name: string | Json): { rows: string[]; minMs: number }[] {
  return listSteps(typeof name === "string" ? example(name) : name).map((step) => ({ rows: step.actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`), minMs: step.minMs }));
}

function truncated(input: Json, count: number): Json {
  return { ...input, steps: (input["steps"] as Json[]).slice(0, count) };
}

function numbers(engine: ChartEngine, step: number): Record<string, number | null> {
  const state = engine.state(step);
  return Object.fromEntries([...state.lasting.numbers].sort(([a], [b]) => (a < b ? -1 : 1)));
}

describe("chart: numbers as text (section 10)", () => {
  it("the change in percent, rounded half away from zero, with U+2212", () => {
    expect(changeOf(820, 210, "ms").text).toBe("−74 %");
    expect(changeOf(41, 3, null).text).toBe("−93 %");
    expect(changeOf(78, 35, "%").text).toBe("−55 %");
    expect(changeOf(820, 230, "ms").text).toBe("−72 %");
    expect(changeOf(1450, 180, "ms").text).toBe("−88 %");
    expect(changeOf(1450, 260, "ms").text).toBe("−82 %");
    expect(changeOf(14.1, 9.2, "min").text).toBe("−35 %");
    expect(changeOf(14.1, 10.7, "min").text).toBe("−24 %");
    expect(changeOf(8, 2, null).text).toBe("−75 %");
    expect(changeOf(200, 201, null).text).toBe("+1 %");
    expect(changeOf(200, 199, null).text).toBe("−1 %");
    expect(changeOf(100, 150, null)).toEqual({ text: "+50 %", sign: 1 });
  });

  it("no change is 0 % without a sign, and is neutral", () => {
    expect(changeOf(210, 210, "ms")).toEqual({ text: "0 %", sign: 0 });
    expect(changeOf(1000, 1000.4, "ms")).toEqual({ text: "0 %", sign: 0 });
    expect(verdictOf(changeOf(1000, 1000.4, "ms"), "lower")).toBe("neutral");
  });

  it("a change from 0 is the difference with its unit", () => {
    expect(changeOf(0, 12, "ms").text).toBe("+12 ms");
    expect(changeOf(0, -0.3, null).text).toBe("−0.3");
    expect(changeOf(0, 0, "ms")).toEqual({ text: "0 ms", sign: 0 });
    expect(changeOf(0.25, 0, null).text).toBe("\u2212100 %");
  });

  it("better: an improvement, a regression, or neither", () => {
    expect(verdictOf(changeOf(820, 210, "ms"), "lower")).toBe("improvement");
    expect(verdictOf(changeOf(820, 900, "ms"), "lower")).toBe("regression");
    expect(verdictOf(changeOf(80, 90, "%"), "higher")).toBe("improvement");
    expect(verdictOf(changeOf(80, 90, "%"), null)).toBe("neutral");
  });

  it("the sum of a stacked bar is rounded to the decimals of its addends", () => {
    expect(sumText([0.1, 0.2])).toBe("0.3");
    expect(sumText([5.8, 8.3])).toBe("14.1");
    expect(sumText([0.9, 8.3])).toBe("9.2");
    expect(sumText([2.4, 8.3])).toBe("10.7");
    expect(sumText([1, 2.25])).toBe("3.25");
  });

  it("the tick step and the ticks of the examples (section 15)", () => {
    expect(axisOf([0, 1450, 300, 260])?.ticks.map((tick) => tick.text)).toEqual(["0", "200", "400", "600", "800", "1000", "1200", "1400", "1600"]);
    expect(axisOf([17, 9.5, 10])).toMatchObject({ lo: 0, hi: 20, step: 5 });
    expect(axisOf([14.1, 9.2, 10.7])).toMatchObject({ lo: 0, hi: 16, step: 2 });
    expect(axisOf([0, 4])?.ticks.map((tick) => tick.text)).toEqual(["0.0", "0.5", "1.0", "1.5", "2.0", "2.5", "3.0", "3.5", "4.0"]);
    expect(axisOf([-5, 12])?.ticks.map((tick) => tick.text)).toEqual(["−5", "0", "5", "10", "15"]);
    expect(axisOf([0.3])?.ticks.map((tick) => tick.text)).toEqual(["0.00", "0.05", "0.10", "0.15", "0.20", "0.25", "0.30"]);
    expect(tickStep(1450)).toEqual({ m: 2, k: 2 });
    expect(axisOf([0, 0])).toBeNull();
  });
});

describe("chart: the looks of the series (section 12)", () => {
  const looks = (series: { id: string; role?: "before" | "after" }[]) => {
    const map = assignLooks(series);
    return series.map((entry) => map.get(entry.id));
  };
  it("after takes the accent, before the light look", () => {
    expect(looks([{ id: "a", role: "before" }, { id: "b", role: "after" }])).toEqual(["light", "accent"]);
  });
  it("an unroled series next to after takes the light look while it is free", () => {
    expect(looks([{ id: "a" }, { id: "b", role: "after" }])).toEqual(["light", "accent"]);
    expect(looks([{ id: "a" }, { id: "b" }, { id: "c", role: "after" }])).toEqual(["dark", "light", "accent"]);
    expect(looks([{ id: "a", role: "after" }, { id: "b" }])).toEqual(["accent", "light"]);
    expect(looks([{ id: "x" }, { id: "a", role: "before" }, { id: "b", role: "after" }])).toEqual(["dark", "light", "accent"]);
  });
  it("without roles: dark, light, accent in order", () => {
    expect(looks([{ id: "a" }, { id: "b" }, { id: "c" }])).toEqual(["dark", "light", "accent"]);
  });
});

describe("chart: step as state", () => {
  it("values set numbers, null returns to the definition, and a tile's before never changes", () => {
    const engine = chartEngine(example("chart-api-latency"));
    expect(numberAt(engine.state(3).lasting, "new.search")).toBe(180);
    expect(numberAt(engine.state(4).lasting, "new.search")).toBe(260);
    expect(numberAt(engine.state(4).lasting, "p95")).toBe(230);
    expect(numberAt(engine.state(5).lasting, "new.search")).toBe(180);
    expect(numberAt(engine.state(5).lasting, "p95")).toBe(210);
  });

  it("a value is drawn only while it has a number and its series and category are drawn", () => {
    const engine = chartEngine(example("chart-ci-duration"));
    expect(engine.state(3).drawn.has("total.b317")).toBe(false);
    expect(engine.state(4).drawn.has("total.b317")).toBe(true);
    const latency = chartEngine(example("chart-api-latency"));
    expect(latency.state(1).drawn.has("new.list")).toBe(false);
    expect(latency.state(2).drawn.has("new.list")).toBe(true);
    const line = chartEngine(lineScene());
    expect([0, 1, 2, 3].map((n) => line.state(n).drawn.has("total.c"))).toEqual([false, true, true, false]);
  });

  it("changed values: drawn at N−1 and N with different numbers", () => {
    const engine = chartEngine(example("chart-api-latency"));
    expect([...engine.state(4).moment.changed]).toEqual([
      ["p95", { previous: 210, current: 230 }],
      ["new.search", { previous: 180, current: 260 }],
    ]);
    expect([...engine.state(5).moment.changed.keys()].sort()).toEqual(["new.search", "p95"]);
    const duration = chartEngine(example("chart-ci-duration"));
    expect([...duration.state(4).moment.changed.keys()]).toEqual(["median"]);
    expect([...duration.state(5).moment.changed]).toEqual([["total.b316", { previous: 7.6, current: 9.5 }]]);
  });

  it("a stacked bar shows its old sum when a segment changes and the text of the sum changes", () => {
    const engine = chartEngine(example("chart-ci-stages"));
    expect([...engine.state(4).moment.sums]).toEqual([["after", { previous: 9.2, current: 10.7 }]]);
    expect([...engine.state(1).moment.sums]).toEqual([]);
    const same = chartEngine({ ...stackedScene(), steps: [{ show: ["rest", "after"] }, { values: { "install.after": 2.4, "rest.after": 6.8 } }] });
    expect([...same.state(1).moment.changed.keys()].sort()).toEqual(["install.after", "rest.after"]);
    expect([...same.state(1).moment.sums]).toEqual([]);
  });

  it.each([["chart-api-latency"], ["chart-ci-duration"], ["chart-ci-stages"]])("%s: the state of step N does not depend on the steps after it", (name) => {
    const input = example(name);
    const full = chartEngine(input);
    for (let n = 0; n < full.stepCount; n++) {
      const short = chartEngine(truncated(input, n + 1));
      expect(numbers(short, n), `step ${String(n)}`).toEqual(numbers(full, n));
      expect([...short.state(n).drawn].sort()).toEqual([...full.state(n).drawn].sort());
      expect([...short.state(n).emphasis]).toEqual([...full.state(n).emphasis]);
      expect([...short.state(n).moment.changed]).toEqual([...full.state(n).moment.changed]);
    }
  });

  it.each([["chart-api-latency"], ["chart-ci-duration"], ["chart-ci-stages"], ["line", lineScene()], ["base", chartScene()]] as [string, Json?][])(
    "%s: the picture after a jump to any step is the picture after playing through",
    { timeout: 60000 },
    (name, scene) => {
      const input = scene ?? example(name);
      const host = new FakeHost(1280, 720);
      const playedBox = host.container();
      const jumpedBox = host.container();
      const played = createVizWithHost(host, playedBox, input, { step: -1, motion: "full" });
      const jumped = createVizWithHost(host, jumpedBox, input, { step: -1, motion: "full" });
      host.frame();
      const count = played.steps.length;
      const order = [...Array(count).keys()].reverse();
      const pictures = new Map<number, string>();
      const content = (box: HTMLElement) =>
        picture(box.querySelector(".rv-content") as Element)
          .split("\n")
          .filter((line) => !line.includes("class=rv-ring"))
          .join("\n");
      for (let n = 0; n < count; n++) {
        void played.next();
        host.run((played.steps[n]?.minMs ?? 0) + 400);
        pictures.set(n, content(playedBox));
      }
      for (const n of order) {
        void jumped.setStep(n, { animate: false });
        host.run(400);
        expect(content(jumpedBox), `step ${String(n)}`).toBe(pictures.get(n));
      }
      played.destroy();
      jumped.destroy();
    },
  );
});

describe("chart: actions and minMs (section 15)", () => {
  it("chart-api-latency", () => {
    const steps = rows("chart-api-latency");
    expect(steps[3]).toEqual({ rows: ["camera [] 0+800", "appear:p95 [p95] 800+800", "appear:timeouts [timeouts] 800+800", "appear:cpu [cpu] 800+800", "focus [p95,timeouts,cpu] 800+800"], minMs: 1600 });
    expect(steps[4]).toEqual({ rows: ["camera [search,slo] 0+800", "focus [] 800+800", "callout:0 [new.search] 800+300", "value:new.search [new.search] 800+800", "value:p95 [p95] 800+800"], minMs: 1600 });
  });

  it("chart-ci-duration", () => {
    const steps = rows("chart-ci-duration");
    expect(steps[3]).toEqual({ rows: ["camera [] 0+800", "appear:median [median] 800+800", "appear:reruns [reruns] 800+800", "set:tests.b314 [tests.b314] 800+800", "focus [median,reruns] 800+800"], minMs: 1600 });
    expect(steps[4]).toEqual({ rows: ["focus [b317,median] 0+800", "value:total.b317 [total.b317] 0+800", "value:tests.b317 [tests.b317] 0+800", "value:median [median] 0+800"], minMs: 800 });
    expect(steps[5]).toEqual({
      rows: ["camera [b315,b316,b317,budget] 0+800", "set:total.b316 [total.b316] 800+800", "focus [] 800+800", "callout:0 [total.b316] 800+300", "title [] 800+300", "value:total.b316 [total.b316] 800+800"],
      minMs: 1600,
    });
  });

  it("chart-ci-stages", () => {
    const steps = rows("chart-ci-stages");
    expect(steps[1]).toEqual({ rows: ["appear:rest [rest] 0+800", "focus [] 0+800", "callout:0 [install.before] 0+300"], minMs: 800 });
    expect(steps[2]).toEqual({ rows: ["appear:after [after] 0+800", "focus [after] 0+800", "title [] 0+300"], minMs: 800 });
    expect(steps[4]).toEqual({ rows: ["focus [after,total] 0+800", "callout:0 [install.after] 0+300", "value:install.after [install.after] 0+800", "value:total [total] 0+800"], minMs: 800 });
  });

  it("an entry that changes nothing is still an action; values have no appear of their own", () => {
    const steps = rows({ ...chartScene(), steps: [{ values: { "old.list": 820 } }, { show: ["new"] }] });
    expect(steps[0]).toEqual({ rows: ["value:old.list [old.list] 0+800"], minMs: 800 });
    expect(steps[1]).toEqual({ rows: ["appear:new [new] 0+800"], minMs: 800 });
  });

  it("the value kind comes after token and before the table kinds, in the order of values", () => {
    const steps = rows({ ...chartScene(), steps: [{ values: { "old.item": 100, p95: 300, "old.list": 10 }, pulse: ["p95"] }] });
    expect(steps[0]?.rows).toEqual(["pulse:p95 [p95] 0+300", "value:old.item [old.item] 0+800", "value:p95 [p95] 0+800", "value:old.list [old.list] 0+800"]);
  });
});

describe("chart: frames at chosen moments (sections 8 and 15)", () => {
  const timeline = (engine: ChartEngine, step: number, motion: "full" | "reduced" = "full") => {
    const info = listSteps(engine.scene)[step];
    if (!info) throw new Error("no step");
    return { motion, actions: info.actions, byId: new Map(info.actions.map((a) => [a.id, a])), runEnd: info.minMs, t0: 0, t1: 0, waiting: new Set<string>(), packetSpan: null };
  };

  it("chart-api-latency steps[4] at 1200: the bar ends at 220, its label cross-fades, the ghost is in, the pill cross-fades", () => {
    const engine = chartEngine(example("chart-api-latency"));
    const frame = engine.frame(4, 1200, timeline(engine, 4), "full");
    const value = frame.values.get("new.search");
    expect(value?.now?.end).toBeCloseTo(220, 6);
    expect(value?.text).toEqual({ from: "180", to: "260", p: 0.5 });
    expect(value?.struck).toEqual([{ text: "180", opacity: 1, leaving: false }]);
    expect(value?.ghosts.map((ghost) => [ghost.at, ghost.opacity])).toEqual([[180, 1]]);
    expect(frame.pills.get("search")?.look.from?.text).toBe("−88 %");
    expect(frame.pills.get("search")?.look.to?.text).toBe("−82 %");
    expect(frame.pills.get("search")?.look.p).toBe(0.5);
    const tile = frame.tiles.get("p95");
    expect(tile?.number).toEqual({ from: "210", to: "230", p: 0.5 });
    expect(tile?.pill.from?.text).toBe("−74 %");
    expect(tile?.pill.to?.text).toBe("−72 %");
    const early = engine.frame(4, 950, timeline(engine, 4), "full");
    expect(early.values.get("new.search")?.struck[0]?.opacity).toBeCloseTo(0.5, 6);
  });

  it("chart-api-latency steps[5]: the ghost of step 4 leaves over 300 ms while the new one comes", () => {
    const engine = chartEngine(example("chart-api-latency"));
    const frame = engine.frame(5, 150, timeline(engine, 5), "full");
    const struck = frame.values.get("new.search")?.struck ?? [];
    expect(struck.find((piece) => piece.leaving)).toEqual({ text: "180", opacity: 0.5, leaving: true });
    expect(engine.frame(5, 300, timeline(engine, 5), "full").values.get("new.search")?.struck.filter((piece) => piece.leaving)).toEqual([]);
  });

  it("chart-ci-stages steps[2] at 400: the bar of the category that appears grows from the baseline, its sum rides with it", () => {
    const engine = chartEngine(example("chart-ci-stages"));
    const frame = engine.frame(2, 400, timeline(engine, 2), "full");
    expect(frame.values.get("install.after")?.now?.end).toBeCloseTo(0.45, 6);
    expect(frame.values.get("rest.after")?.now?.start).toBeCloseTo(0.45, 6);
    expect(frame.values.get("rest.after")?.now?.end).toBeCloseTo(4.6, 6);
    const sum = frame.sums.get("after");
    expect(sum?.end).toBeCloseTo(4.6, 6);
    expect(sum?.opacity).toBeCloseTo(0.5, 6);
    expect(sum?.text.to).toBe("9.2");
  });

  it("chart-ci-stages steps[4] at 400: the segment above moves with the one that grows, the old sum is struck", () => {
    const engine = chartEngine(example("chart-ci-stages"));
    const frame = engine.frame(4, 400, timeline(engine, 4), "full");
    expect(frame.values.get("install.after")?.now?.end).toBeCloseTo(1.65, 6);
    expect(frame.values.get("rest.after")?.now).toEqual({ start: expect.closeTo(1.65, 6) as number, end: expect.closeTo(9.95, 6) as number });
    const sum = frame.sums.get("after");
    expect(sum?.text).toEqual({ from: "9.2", to: "10.7", p: 0.5 });
    expect(sum?.struck).toEqual([{ text: "9.2", opacity: 1, leaving: false }]);
    expect(sum?.ghosts.map((ghost) => ghost.at)).toEqual([9.2]);
    expect(frame.tiles.get("total")?.pill.to?.text).toBe("−24 %");
  });

  it("chart-ci-stages steps[1] at 400: the top series grows on the one below and the sum cross-fades", () => {
    const engine = chartEngine(example("chart-ci-stages"));
    const frame = engine.frame(1, 400, timeline(engine, 1), "full");
    expect(frame.values.get("rest.before")?.now).toEqual({ start: 5.8, end: expect.closeTo(5.8 + 4.15, 6) as number });
    expect(frame.sums.get("before")?.text).toEqual({ from: "5.8", to: "14.1", p: 0.5 });
    expect(frame.sums.get("before")?.struck).toEqual([]);
  });

  it("chart-ci-duration steps[4] at 400: new points fade in at their place, half way", () => {
    const engine = chartEngine(example("chart-ci-duration"));
    const frame = engine.frame(4, 400, timeline(engine, 4), "full");
    for (const id of ["total.b317", "tests.b317"]) {
      expect(frame.values.get(id)?.nowOpacity).toBeCloseTo(0.5, 6);
      expect(frame.values.get(id)?.struck).toEqual([]);
    }
    expect(frame.values.get("total.b317")?.now?.end).toBe(7.1);
  });

  it("chart-ci-duration steps[5]: the changed point moves and shows its label with the old number", () => {
    const engine = chartEngine(example("chart-ci-duration"));
    const frame = engine.frame(5, 1100, timeline(engine, 5), "full");
    const value = frame.values.get("total.b316");
    expect(value?.now?.end).toBeGreaterThan(7.6);
    expect(value?.now?.end).toBeLessThan(9.5);
    expect(value?.textOpacity).toBe(1);
    expect(value?.ghosts[0]?.neighbours).toEqual([
      { category: "b315", at: 7.4 },
      { category: "b317", at: 7.1 },
    ]);
  });

  it("reduced motion: a changed bar cross-fades from the old picture to the new one in 200 ms", () => {
    const engine = chartEngine(example("chart-api-latency"));
    const reduced = listSteps(engine.scene)[4];
    expect(reduced).toBeDefined();
    const line = { ...timeline(engine, 4, "reduced") };
    const action = { id: "value:new.search", kind: "value", targets: ["new.search"], start: 800, duration: 200 };
    line.byId = new Map([...line.byId, [action.id, action]]);
    const frame = engine.frame(4, 900, line, "reduced");
    const value = frame.values.get("new.search");
    expect(value?.now).toEqual({ start: 0, end: 260 });
    expect(value?.then).toEqual({ start: 0, end: 180 });
    expect(value?.nowOpacity).toBeCloseTo(0.5, 6);
    expect(value?.thenOpacity).toBeCloseTo(0.5, 6);
  });

  it("a jump draws the numbers, ghosts and struck numbers of step N", () => {
    const engine = chartEngine(example("chart-api-latency"));
    const info = listSteps(engine.scene)[4];
    const frame = engine.frame(4, info?.minMs ?? 0, timeline(engine, 4), "full");
    expect(frame.values.get("new.search")?.now?.end).toBe(260);
    expect(frame.values.get("new.search")?.struck).toEqual([{ text: "180", opacity: 1, leaving: false }]);
    expect(frame.tiles.get("p95")?.struck).toEqual([{ text: "210", opacity: 1, leaving: false }]);
  });
});
