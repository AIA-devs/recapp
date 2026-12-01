import { describe, expect, it } from "vitest";
import { motionCurve } from "../src/core/curve.js";
import type { StepInfo } from "../src/core/program.js";
import { schedule, type Action } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { listSteps } from "../src/scenes.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { frameAt, timelineEngine, withSteps } from "./timeline-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function table(steps: StepInfo[], index: number): { rows: string[]; minMs: number } {
  const step = steps[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("section 14: timeline-parallel-requests.json", () => {
  const steps = listSteps(example("timeline-parallel-requests"));

  it("steps[2]: the now line sweeps forward for 1200 ms and the pulse on paint waits for it; budget does not wait", () => {
    expect(table(steps, 2)).toEqual({ rows: ["set:budget [budget] 0+800", "focus [] 0+800", "callout:0 [paint] 0+300", "now [] 0+1200", "pulse:paint [paint] 1200+300"], minMs: 1500 });
  });

  it("steps[3]: four time actions in the order of times, and the line goes back to 0 in 800 ms with them", () => {
    expect(table(steps, 3)).toEqual({
      rows: [
        "mark:orders-call [orders-call] 0+800",
        "mark:stats-call [stats-call] 0+800",
        "focus [me-call,orders-call,stats-call] 0+800",
        "callout:0 [stats-call] 0+300",
        "time:orders-call [orders-call] 0+800",
        "time:stats-call [stats-call] 0+800",
        "time:render-call [render-call] 0+800",
        "time:paint [paint] 0+800",
        "now [] 0+800",
      ],
      minMs: 800,
    });
  });

  it("steps[4] and steps[5] as the review computed them", () => {
    expect(table(steps, 4)).toEqual({ rows: ["set:budget [budget] 0+800", "focus [] 0+800", "title [] 0+300", "now [] 0+1200", "pulse:paint [paint] 1200+300"], minMs: 1500 });
    expect(table(steps, 5)).toEqual({ rows: ["camera [stats,render] 0+800", "set:stats-call [stats-call] 800+800", "focus [stats-call] 800+800"], minMs: 1600 });
  });

  it("steps[1]: a line that appears fades in for 800 ms and nothing waits for it", () => {
    expect(table(steps, 1)).toEqual({ rows: ["focus [orders-call,stats-call] 0+800", "now [] 0+800"], minMs: 800 });
  });
});

describe("section 14: timeline-nightly-jobs.json", () => {
  const steps = listSteps(example("timeline-nightly-jobs"));

  it("steps[2]: the set on the report that ends at the new now waits for the move", () => {
    expect(table(steps, 2)).toEqual({ rows: ["set:b-reindex-run [b-reindex-run] 0+800", "focus [] 0+800", "pulse:traffic [traffic] 0+300", "now [] 0+1200", "set:b-report-run [b-report-run] 1200+300"], minMs: 1500 });
  });

  it("steps[3]: the group appears with its lanes and spans, and the now line leaves at T0", () => {
    expect(table(steps, 3)).toEqual({ rows: ["appear:after [after] 0+800", "focus [after] 0+800", "title [] 0+300", "now-off [] 0+800"], minMs: 800 });
  });

  it("steps[4]: the line only appears, after the camera, so the set on the report does not wait", () => {
    expect(table(steps, 4)).toEqual({ rows: ["camera [after,traffic] 0+800", "set:a-report-run [a-report-run] 800+800", "focus [] 800+800", "now [] 800+800"], minMs: 1600 });
  });

  it("steps[5]: spans move and the line sweeps with them; the pulse waits", () => {
    expect(table(steps, 5)).toEqual({
      rows: [
        "set:a-backup-run [a-backup-run] 0+800",
        "callout:0 [a-report-run] 0+300",
        "time:a-backup-run [a-backup-run] 0+800",
        "time:a-reindex-run [a-reindex-run] 0+800",
        "time:a-report-run [a-report-run] 0+800",
        "now [] 0+1200",
        "pulse:a-report-run [a-report-run] 1200+300",
      ],
      minMs: 1500,
    });
  });
});

describe("the now line as a mover (section 8)", () => {
  const steps = (list: Json[]) => listSteps(withSteps(list));

  it("waits for what appears: it starts at T1", () => {
    const list = steps([{ now: 100, hide: ["ready"] }, { now: 300, show: ["ready", "late"] }, {}, {}]);
    expect(table(list, 1).rows).toEqual(["appear:ready [ready] 0+800", "appear:late [late] 0+800", "now [] 800+1200"]);
  });

  it("moving back takes 800 ms; moving forward 1200 ms; the same number is no action", () => {
    const list = steps([{ now: 400 }, { now: 100 }, { now: 100 }, { now: 300 }]);
    expect(table(list, 1).rows).toEqual(["now [] 0+800"]);
    expect(table(list, 2).rows).toEqual([]);
    expect(table(list, 3).rows).toEqual(["now [] 0+1200"]);
  });

  it("a change waits only for an exact end or time, and only when the line moves", () => {
    const list = steps([{ now: 0 }, { now: 380, set: { "job-b": { status: "ok" }, "job-a": { status: "ok" } }, mark: { "job-b": "changed" } }, { now: null }, { now: 500, pulse: ["ready"] }]);
    expect(table(list, 1).rows).toEqual(["set:job-a [job-a] 0+800", "now [] 0+1200", "set:job-b [job-b] 1200+300", "mark:job-b [job-b] 1200+300"]);
    expect(table(list, 2).rows).toEqual(["now-off [] 0+800"]);
    expect(table(list, 3).rows).toEqual(["pulse:ready [ready] 0+300", "now [] 0+800"]);
  });

  it("an event moved by times to the new now waits too, and focus or callout never waits", () => {
    const list = steps([{ now: 0 }, { now: 250, times: { ready: { time: 250 } }, pulse: ["ready"], focus: ["ready"], callout: [{ at: "ready", text: "here" }] }, {}, {}]);
    expect(table(list, 1).rows).toEqual(["focus [ready] 0+800", "callout:0 [ready] 0+300", "time:ready [ready] 0+800", "now [] 0+1200", "pulse:ready [ready] 1200+300"]);
  });

  it("a times entry that changes nothing is still an action", () => {
    const list = listSteps(withSteps([{ times: { "job-a": { end: 200 } } }, {}, {}, {}]));
    expect(table(list, 0).rows).toEqual(["time:job-a [job-a] 0+800"]);
  });

  it("with reduced motion every timeline action is a 200 ms fade at its start, and the waiting change starts at T0", () => {
    const engine = timelineEngine(example("timeline-parallel-requests"));
    const reduced = schedule(engine.seeds(2), { kinds: engine.kinds, motion: "reduced" });
    expect(rows(reduced.actions)).toEqual(["set:budget [budget] 0+200", "focus [] 0+200", "pulse:paint [paint] 0+200", "callout:0 [paint] 0+200", "now [] 0+200"]);
  });

  it("retime moves the now action, and the waiting pulse follows it", () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), example("timeline-parallel-requests"), { step: -1 });
    viz.retime(2, { now: 500 });
    expect(rows(viz.steps[2]?.actions ?? [])).toEqual(["set:budget [budget] 0+800", "focus [] 0+800", "callout:0 [paint] 0+300", "now [] 500+1200", "pulse:paint [paint] 1700+300"]);
    viz.destroy();
  });
});

describe("the frame at t (section 8.2, section 14)", () => {
  it("timeline-parallel-requests steps[2] at t = 600: the line is at 660 ms and the tab reads 660 ms", () => {
    const engine = timelineEngine(example("timeline-parallel-requests"));
    const frame = frameAt(engine, 2, 600);
    expect(frame.now).toHaveLength(1);
    expect(frame.now[0]?.time).toBeCloseTo(420 + 480 * motionCurve(0.5));
    expect(frame.now[0]?.time).toBeCloseTo(660);
    expect(frame.now[0]?.tab).toBe("660 ms");
    expect(frameAt(engine, 2, 0).now[0]).toEqual({ time: 420, opacity: 1, tab: "420 ms" });
    expect(frameAt(engine, 2, 1200).now[0]).toEqual({ time: 900, opacity: 1, tab: "900 ms" });
  });

  it("timeline-nightly-jobs steps[5] at t = 600: the tab writes 05:07:30, and the report still runs past the line", () => {
    const engine = timelineEngine(example("timeline-nightly-jobs"));
    const frame = frameAt(engine, 5, 600);
    expect(frame.now[0]?.time).toBeCloseTo(247.5);
    expect(frame.now[0]?.tab).toBe("05:07:30");
    const report = frame.spans.get("a-report-run")?.copies[0];
    expect(report?.end).toBeCloseTo(240 + 15 * motionCurve(0.75));
    expect(report?.end).toBeCloseTo(253.06, 1);
    expect(report?.end ?? 0).toBeGreaterThan(frame.now[0]?.time ?? Infinity);
    expect(frameAt(engine, 5, 1500).now[0]?.tab).toBe("05:15");
  });

  it("a bar's two ends follow the curve; its duration text cross-fades linearly", () => {
    const engine = timelineEngine(example("timeline-parallel-requests"));
    const frame = frameAt(engine, 3, 200);
    const e = motionCurve(0.25);
    const orders = frame.spans.get("orders-call");
    expect(orders?.copies).toHaveLength(1);
    expect(orders?.copies[0]?.start).toBeCloseTo(120 - 120 * e);
    expect(orders?.copies[0]?.end).toBeCloseTo(420 - 120 * e);
    expect(orders?.durations).toEqual([{ text: "300 ms", opacity: 1 }]);
    const stats = frame.spans.get("stats-call");
    expect(stats?.durations.map((d) => d.text)).toEqual(["360 ms"]);
    const render = frameAt(engine, 3, 400).spans.get("render-call");
    expect(render?.durations).toEqual([{ text: "120 ms", opacity: 1 }]);
    const paint = frameAt(engine, 3, 400).events.get("paint")?.copies[0];
    expect(paint?.time).toBeCloseTo(900 - 420 * motionCurve(0.5));
  });

  it("a duration that changes cross-fades from the old value to the new one", () => {
    const engine = timelineEngine(withSteps([{ times: { "job-a": { end: 100 } } }, {}, {}, {}]));
    expect(frameAt(engine, 0, 200).spans.get("job-a")?.durations).toEqual([
      { text: "200 ms", opacity: 0.75 },
      { text: "100 ms", opacity: 0.25 },
    ]);
    expect(frameAt(engine, 0, 800).spans.get("job-a")?.durations).toEqual([{ text: "100 ms", opacity: 1 }]);
  });

  it("with reduced motion a moved bar and the line cross-fade from the old place to the new one", () => {
    const engine = timelineEngine(withSteps([{ now: 100 }, { now: 300, times: { "job-a": { end: 150 } } }, {}, {}]));
    const frame = frameAt(engine, 1, 100, "reduced");
    expect(frame.spans.get("job-a")?.copies).toEqual([
      { start: 0, end: 200, opacity: 0.5 },
      { start: 0, end: 150, opacity: 0.5 },
    ]);
    expect(frame.now).toEqual([
      { time: 100, opacity: 0.5, tab: "100 ms" },
      { time: 300, opacity: 0.5, tab: "300 ms" },
    ]);
  });

  it("a line that appears fades in at its time; one that leaves fades out where it was", () => {
    const engine = timelineEngine(withSteps([{ now: 250 }, { now: null }, {}, {}]));
    expect(frameAt(engine, 0, 400).now).toEqual([{ time: 250, opacity: 0.5, tab: "250 ms" }]);
    expect(frameAt(engine, 1, 200).now).toEqual([{ time: 250, opacity: 0.75, tab: "250 ms" }]);
    expect(frameAt(engine, 1, 800).now).toEqual([]);
  });

  it("before T1 a moving line stays where it was", () => {
    const engine = timelineEngine(withSteps([{ now: 100 }, { now: 300, show: ["late"] }, {}, {}]));
    expect(frameAt(engine, 1, 400).now).toEqual([{ time: 100, opacity: 1, tab: "100 ms" }]);
    expect(frameAt(engine, 1, 800 + 600).now[0]?.time).toBeCloseTo(200);
  });
});
