// Review V4 of the timeline template, round 1: issues a model must repair from, the text the agent gets,
// what is delivered to the core, and the promise that a visual passing validateVisual never makes mount throw.
// See visuals/reviews/V4-timeline-round-1.md. Each failing test is one finding there.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describeElement, listSteps, validateScene, validateVisual } from "../src/index.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { visualOf } from "./selection-fixtures.js";

const ROOT = new URL("../", import.meta.url);

describe("review V4 timeline: S3, showing a span whose group is hidden", () => {
  it("the issue names the hidden group, so the repair does not try to show a lane", () => {
    const scene = clone(example("timeline-nightly-jobs"));
    const span = (scene["spans"] as Json[]).find((s) => s["id"] === "a-report-run");
    if (!span) throw new Error("span");
    span["hidden"] = true;
    (scene["steps"] as Json[])[1] = { ...(scene["steps"] as Json[])[1], show: ["a-report-run"] };
    const result = validateScene(scene);
    expect(result.ok).toBe(false);
    const issue = result.ok ? undefined : result.issues.find((i) => i.path === "steps[1].show[0]");
    expect(issue).toBeDefined();
    expect(`${issue?.message ?? ""} ${issue?.hint ?? ""}`).toContain('"after"');
    const repaired = clone(scene);
    (repaired["steps"] as Json[])[1] = { ...(repaired["steps"] as Json[])[1], show: ["a-report"] };
    const followed = validateScene(repaired);
    expect(followed.ok).toBe(false);
    expect(issue?.message ?? "").not.toMatch(/its lane "a-report" is hidden/);
  });
});

describe("review V4 timeline: N2, the sentences of section 9 come after the focus sentence of the first line", () => {
  it("a span's times and progress are on its first line", () => {
    const element = describeElement(visualOf(example("timeline-parallel-requests")), "orders-call", 3);
    const first = element?.text.split("\n")[1] ?? "";
    expect(first).toBe('1. Span "orders" (id orders-call). Marked as changed. In focus. From 0 to 300 ms, 300 ms long. Before this step: from 120 to 420 ms. Not started at the now line (0 ms).');
  });
});

describe("review V4 timeline: B2, what the commit delivers to the core (section 12)", () => {
  it("catalog.json lists the timeline next to catalog/timeline.json", () => {
    const index = JSON.parse(readFileSync(new URL("catalog.json", ROOT), "utf8")) as { templates: { name: string }[] };
    expect(index.templates.map((t) => t.name)).toContain("timeline");
  });

  it("dist/visuals.js draws the timeline: validateVisual passes the catalog example", async () => {
    const lib = (await import(new URL("dist/visuals.js", ROOT).href)) as { validateVisual: (v: unknown) => { ok: boolean; issues?: unknown } };
    const result = lib.validateVisual(visualOf(example("timeline-parallel-requests")));
    expect(result.ok).toBe(true);
  });
});

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCALES = [1, 0.1, 0.25, 0.001, 1000, 1e-6, 1e7];

function sceneFor(seed: number): Json {
  const rnd = random(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)] as T;
  const unit = pick(["ms", "s", "min", "h", "d"] as const);
  const scale = pick(SCALES);
  const num = (n: number) => Number((n * scale).toPrecision(6));
  const groupCount = Math.floor(rnd() * 3);
  const groups = Array.from({ length: groupCount }, (_, i) => ({ id: `g${String(i)}`, label: `Group ${String(i)}`, ...(i === 1 ? { hidden: true } : {}) }));
  const laneCount = 1 + Math.floor(rnd() * 5);
  const lanes = Array.from({ length: laneCount }, (_, i) => {
    const group = groupCount > 0 ? Math.min(groupCount - 1, Math.floor((i * groupCount) / laneCount)) : -1;
    return { id: `l${String(i)}`, label: pick(["API", "Worker", "GET /orders", "Nightly backup job", "DB"]), ...(rnd() < 0.3 ? { sublabel: "sub" } : {}), ...(group >= 0 ? { group: `g${String(group)}` } : {}) };
  });
  const spans: Json[] = [];
  const events: Json[] = [];
  for (const lane of lanes) {
    let t = Math.floor(rnd() * 3);
    const count = Math.floor(rnd() * 4);
    for (let k = 0; k < count; k++) {
      const length = 1 + Math.floor(rnd() * 6);
      spans.push({ id: `${lane.id}-s${String(k)}`, lane: lane.id, label: pick(["load", "save the order", "x", "render the dashboard"]), start: num(t), end: num(t + length), ...(rnd() < 0.15 ? { hidden: true } : {}), ...(rnd() < 0.2 ? { change: pick(["added", "changed", "removed"]) } : {}) });
      t += length + Math.floor(rnd() * 3);
    }
    if (rnd() < 0.4) events.push({ id: `${lane.id}-e`, lane: lane.id, label: "retry", time: num(Math.floor(rnd() * 10)) });
  }
  if (rnd() < 0.6) events.push({ id: "global", label: "first paint", time: num(Math.floor(rnd() * 12)) });
  if (spans.length === 0 && events.length === 0) events.push({ id: "only", label: "only", time: num(3) });
  const steps: Json[] = [];
  const stepCount = 1 + Math.floor(rnd() * 5);
  for (let s = 0; s < stepCount; s++) {
    const step: Json = { say: `Step ${String(s)}.` };
    const r = rnd();
    if (r < 0.6) step["now"] = num(Math.floor(rnd() * 14));
    else if (r < 0.7) step["now"] = null;
    if (rnd() < 0.4 && spans.length > 0) {
      const lane = pick(lanes).id;
      const own = spans.filter((sp) => sp["lane"] === lane);
      const shift = Math.floor(rnd() * 4);
      if (own.length > 0) step["times"] = Object.fromEntries(own.map((sp) => [sp["id"] as string, { start: Number(((sp["start"] as number) + shift * scale).toPrecision(6)), end: Number(((sp["end"] as number) + shift * scale).toPrecision(6)) }]));
    }
    if (rnd() < 0.3 && events.length > 0) step["times"] = { ...((step["times"] as Json | undefined) ?? {}), [pick(events)["id"] as string]: rnd() < 0.3 ? null : { time: num(Math.floor(rnd() * 12)) } };
    if (rnd() < 0.3 && spans.length > 0) step["set"] = { [pick(spans)["id"] as string]: { status: pick(["busy", "ok", "error", "off", "idle"]), badge: "slow" } };
    if (rnd() < 0.3 && groups.length > 1 && s === 0) step["show"] = ["g1"];
    if (rnd() < 0.3) step["pulse"] = [pick(lanes).id];
    if (rnd() < 0.2) step["title"] = "A title";
    steps.push(step);
  }
  const clock = (unit === "min" || unit === "h") && rnd() < 0.5 ? { clock: pick(["00:00", "23:30", "01:07"]) } : {};
  return { version: 1, template: "timeline", title: `Random ${String(seed)}`, unit, ...clock, groups, lanes, spans, events, steps };
}

describe("review V4 timeline: a visual that passes validateVisual never throws in mount, seek or describeElement (section 12)", () => {
  it("120 generated scenes with odd units, clocks and scales, at every step and moment, in 1280x720 and 390x700, both motions", { timeout: 240000 }, () => {
    let valid = 0;
    const failures: string[] = [];
    for (let seed = 1; seed <= 120; seed++) {
      const scene = sceneFor(seed);
      const visual = visualOf(scene);
      const checked = validateVisual(visual);
      if (!checked.ok) continue;
      valid++;
      try {
        const steps = listSteps(scene);
        for (const size of [[1280, 720], [390, 700]] as const) {
          const host = new FakeHost(size[0], size[1]);
          const viz = createVizWithHost(host, host.container(), scene, { step: -1 });
          host.frame();
          for (const motion of ["full", "reduced"] as const) {
            viz.setMotion(motion);
            for (let n = -1; n < steps.length; n++) {
              const minMs = n >= 0 ? (steps[n]?.minMs ?? 0) : 0;
              for (const ms of [0, minMs / 3, minMs / 2, minMs, minMs + 2000]) {
                viz.seek(n, ms);
                host.frame();
              }
            }
          }
          viz.destroy();
        }
        const ids = [...((scene["groups"] as Json[]) ?? []), ...(scene["lanes"] as Json[]), ...(scene["spans"] as Json[]), ...(scene["events"] as Json[])].map((o) => o["id"] as string);
        for (let n = -1; n < steps.length; n++) for (const id of ids) describeElement(visual, id, n);
      } catch (error) {
        failures.push(`seed ${String(seed)}: ${(error as Error).message}`);
      }
    }
    expect(valid).toBeGreaterThan(40);
    expect(failures).toEqual([]);
  });
});
