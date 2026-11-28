// Review V4 of the pipeline template, round 1: the points the reviewer suspected most.
// A failing test here is a finding of visuals/reviews/V4-pipeline-round-1.md, not something to adjust.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mountWithHost, validateVisual, type Visual } from "../src/delivery.js";
import { listSteps, validateScene } from "../src/index.js";
import { schedule } from "../src/core/timeline.js";
import { BADGE, badgeWidthFor } from "../src/render/facts.js";
import { estimateMeasure } from "../src/render/measure.js";
import { computePipelineLayout } from "../src/templates/pipeline/layout.js";
import { PipelineModel } from "../src/templates/pipeline/model.js";
import { FakeHost } from "./host.js";
import { type Json } from "./helpers.js";
import { pipelineEngine, pipelineFixture, pipelineScene, serialisePipelineState, validPipeline, withSteps } from "./pipeline-fixtures.js";

const HERE = join(import.meta.dirname, "fixtures", "review-pipeline");
const SLOW = { timeout: 60000 };

function review(name: string): Json {
  return JSON.parse(readFileSync(join(HERE, `${name}.json`), "utf8")) as Json;
}

function rows(name: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(name)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: step.actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`), minMs: step.minMs };
}

describe("review V4: validation of section 7", () => {
  it("a stage may not be called \"start\": \"at\": \"start\" means the place before the first stage, so that stage could never hold the item", () => {
    const result = validateScene(review("stage-named-start"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.map((issue) => issue.path)).toContain("stages[0].id");
  });

  it("a stage may not be called \"end\" either: the step that writes \"at\": \"end\" shows every stage done, not that stage active", () => {
    const result = validateScene(review("stage-named-start"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.map((issue) => issue.path)).toContain("stages[2].id");
  });

  it("a scene whose stages are called start and end is refused, so \"at\": \"end\" can only mean the place (contract 0.29, section 7)", () => {
    const result = validateScene(review("stage-named-start"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.map((i) => i.path)).toEqual(["stages[0].id", "stages[2].id"]);
  });

  it("at a lane, show or hide of a stage, and empty lanes each give one error with a hint that repairs the scene", () => {
    const at = validateScene(withSteps(pipelineScene(), [{ at: "worker" }, {}, {}, {}]));
    expect(at.ok).toBe(false);
    if (!at.ok) expect(at.issues.map((i) => [i.path, i.hint])).toEqual([["steps[0].at", "Name a stage of that lane: \"run\", \"store\". \"at\" takes \"start\", \"end\" or the id of a stage: \"receive\", \"queue\", \"run\", \"store\"."]]);
    const show = validateScene(withSteps(pipelineScene(), [{ show: ["run"] }, {}, {}, {}]));
    expect(show.ok).toBe(false);
    if (!show.ok) expect(show.issues.map((i) => i.path)).toEqual(["steps[0].show[0]"]);
    const empty = validateScene({ ...pipelineScene(), lanes: [] });
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.issues.map((i) => i.path)).toEqual(["lanes"]);
  });
});

describe("review V4: time (3.8, section 7)", () => {
  const routes = review("cursor-routes");

  it("cursor-routes, by hand: a camera step puts the token at T1 = 800; title, focus and mark start at T0 = 800, and the set on the stage where the token arrives waits for it (contract 0.29)", () => {
    expect(rows(routes, 1)).toEqual({ rows: ["token [fraud] 0+800"], minMs: 800 });
    expect(rows(routes, 2)).toEqual({ rows: ["token [] 0+800"], minMs: 800 });
    expect(rows(routes, 3)).toEqual({ rows: ["token [] 0+800"], minMs: 800 });
    expect(rows(routes, 4)).toEqual({ rows: ["camera [limits,fraud] 0+800", "token [limits] 800+800"], minMs: 1600 });
    expect(rows(routes, 5)).toEqual({ rows: ["camera [] 0+800", "mark:ledger [ledger] 800+800", "focus [bank] 800+800", "title [] 800+300", "token [bank] 800+800", "set:bank [bank] 1600+300"], minMs: 1900 });
    expect(rows(routes, 6)).toEqual({ rows: ["set:bank [bank] 0+800", "focus [] 0+800"], minMs: 800 });
    expect(rows(routes, 7)).toEqual({ rows: ["token [request] 0+800"], minMs: 800 });
    expect(rows(routes, 8)).toEqual({ rows: ["mark:notify [notify] 0+800", "pulse:notify [notify] 0+300", "token [] 0+800"], minMs: 800 });
  });

  it("the state at every step is the same by a jump and by playing through (3.3)", () => {
    const scene = validPipeline(routes);
    const jumped = pipelineEngine(routes);
    for (let n = -1; n < scene.steps.length; n++) {
      const played = pipelineEngine(routes);
      for (let k = -1; k <= n; k++) played.state(k);
      expect(serialisePipelineState(played.state(n))).toEqual(serialisePipelineState(jumped.state(n)));
    }
  });

  it("the token carries the status the cursor derives even on a stage whose badge a step sets (3.8: token carries the stage statuses the cursor derives)", () => {
    const engine = pipelineEngine(withSteps(pipelineScene(), [{ at: "receive" }, { at: "run", set: { queue: { badge: "3 jobs" } } }, {}, {}]));
    const timeline = schedule(engine.seeds(1), { kinds: engine.kinds, retiming: new Map([["token", 1000]]) });
    const frame = engine.frame(1, 900, timeline, "full");
    expect(frame.objects.get("receive")?.status.p).toBe(0);
    expect(frame.objects.get("queue")?.status).toEqual({ from: "idle", to: "ok", p: 0 });
  });

  it("with reduced motion a step with a token move runs 200 ms, and its statuses settle with it", () => {
    const engine = pipelineEngine(routes);
    const timeline = schedule(engine.seeds(1), { kinds: engine.kinds, motion: "reduced" });
    expect(timeline.runEnd).toBe(200);
    const frame = engine.frame(1, 200, timeline, "reduced");
    expect(frame.objects.get("limits")?.status).toEqual({ from: "idle", to: "ok", p: 1 });
    expect(frame.token).toMatchObject({ to: 2, in: 1, out: 0 });
  });
});

describe("review V4: the picture (section 13)", () => {
  it("limits-8x3 at 16:9: the lane the item returns to stays one frame, since one frame for it fits as readably (section 13, a group is one frame)", SLOW, () => {
    const model = new PipelineModel(validPipeline(pipelineFixture("limits-8x3")));
    const layout = computePipelineLayout(model, estimateMeasure, 16 / 9);
    for (const lane of model.lanes) expect([lane, (layout.lanes.get(lane) ?? []).length]).toEqual([lane, 1]);
  });

  it("a badge within the hard limit covers neither its stage's status glyph nor the badge of the next stage (section 13: one place for each fact; text never overlaps)", SLOW, () => {
    const model = new PipelineModel(validPipeline(review("badges-hard")));
    for (const aspect of [16 / 9, 640 / 720, 390 / 700]) {
      const layout = computePipelineLayout(model, estimateMeasure, aspect);
      const pills: { id: string; rect: { x: number; y: number; width: number; height: number } }[] = [];
      for (const id of model.stages) {
        const stage = layout.stages.get(id);
        if (!stage) throw new Error(id);
        for (const badge of model.variants(id, "badge")) {
          const width = badgeWidthFor(badge, estimateMeasure);
          const pill = { x: stage.x + stage.width + BADGE.overhang - width, y: stage.y - BADGE.height / 2, width, height: BADGE.height };
          const glyph = { x: stage.x - 9, y: stage.y - 9, width: 18, height: 18 };
          expect([aspect, id, pill.x >= glyph.x + glyph.width]).toEqual([aspect, id, true]);
          pills.push({ id, rect: pill });
        }
      }
      for (let i = 0; i < pills.length; i++)
        for (let j = i + 1; j < pills.length; j++) {
          const a = (pills[i] as (typeof pills)[number]).rect;
          const b = (pills[j] as (typeof pills)[number]).rect;
          const hit = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
          expect([aspect, pills[i]?.id, pills[j]?.id, hit]).toEqual([aspect, pills[i]?.id, pills[j]?.id, false]);
        }
    }
  });
});

describe("review V4: delivery (section 12)", () => {
  const catalog = JSON.parse(readFileSync(join(import.meta.dirname, "..", "catalog", "pipeline.json"), "utf8")) as { name: string; summary: string; example: { data: Json; steps: Json[] } };

  it("the catalog example passes validateVisual with no warning and mounts; goTo reaches every step", SLOW, () => {
    const visual = { template: "pipeline", data: catalog.example.data, steps: catalog.example.steps } as Visual;
    const result = validateVisual(visual);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.warnings).toEqual([]);
    const host = new FakeHost();
    const container = host.container();
    const mounted = mountWithHost(host, container, visual, { theme: "light" });
    host.frame();
    for (let n = 0; n < catalog.example.steps.length; n++) {
      mounted.goTo(n, { animate: n % 2 === 0 });
      host.run(1000);
    }
    expect(container.querySelectorAll(".rv-pipe-stage").length).toBe((catalog.example.data["stages"] as unknown[]).length);
    expect(container.querySelectorAll(".rv-token").length).toBeGreaterThan(0);
    mounted.destroy();
    host.window.close();
  });

  it("the catalog summary is the ## Summary of gen/guidance/pipeline.md", () => {
    const guide = readFileSync(join(import.meta.dirname, "..", "gen", "guidance", "pipeline.md"), "utf8");
    const summary = /## Summary\n\n([\s\S]*?)\n\n## /.exec(guide)?.[1]?.trim();
    expect(catalog.summary).toBe(summary);
  });
});
