import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { segmentHitsRect, type Point, type Rect } from "../src/layout/geometry.js";
import { BADGE, badgeWidthFor } from "../src/render/facts.js";
import { TEXT } from "../src/render/fonts.js";
import { estimateMeasure, widest, wrap } from "../src/render/measure.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { ESTIMATE_MEASURES, estimatePipelineSize, pictureInLabels } from "../src/templates/pipeline/budget.js";
import { chooseCandidate, computePipelineLayout, fitZoom, foldCandidates, LANE, layoutFor, pathBetween, REFERENCE_ASPECT, STAGE, stageTextHeight, type PipelineLayout } from "../src/templates/pipeline/layout.js";
import { PipelineModel } from "../src/templates/pipeline/model.js";
import { titleInset } from "../src/render/hud-layout.js";
import { PICTURE } from "../src/core/picture.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { allPipelineScenes, pipelineFixture, validPipeline } from "./pipeline-fixtures.js";

const ASPECTS: [string, number][] = [
  ["1280 by 720", 1280 / 720],
  ["640 by 720", 640 / 720],
  ["390 by 700", 390 / 700],
  ["square", 1],
  ["wide strip", 3],
];

const SLOW = { timeout: 60000 };
const LAYOUTS = new Map<string, { model: PipelineModel; layout: PipelineLayout }>();

function layoutOf(scene: Json, aspect: number): { model: PipelineModel; layout: PipelineLayout } {
  const key = `${String(aspect)}|${JSON.stringify(scene)}`;
  const known = LAYOUTS.get(key);
  if (known) return known;
  const model = new PipelineModel(validPipeline(scene));
  const out = { model, layout: computePipelineLayout(model, estimateMeasure, aspect) };
  LAYOUTS.set(key, out);
  return out;
}

function overlap(a: Rect, b: Rect, by = 0): boolean {
  return a.x < b.x + b.width - by && b.x < a.x + a.width - by && a.y < b.y + b.height - by && b.y < a.y + a.height - by;
}

function inside(inner: Rect, outer: Rect): boolean {
  return inner.x >= outer.x - 0.01 && inner.y >= outer.y - 0.01 && inner.x + inner.width <= outer.x + outer.width + 0.01 && inner.y + inner.height <= outer.y + outer.height + 0.01;
}

function shrink(r: Rect, by: number): Rect {
  return { x: r.x + by, y: r.y + by, width: r.width - 2 * by, height: r.height - 2 * by };
}

function tokenRect(layout: PipelineLayout, p: Point): Rect {
  return { x: p.x - layout.token.width / 2, y: p.y - layout.token.height / 2, width: layout.token.width, height: layout.token.height };
}

function sample(points: readonly Point[], step = 4): Point[] {
  const out: Point[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

const REVIEW = join(import.meta.dirname, "fixtures", "review-pipeline");
const reviewScenes = readdirSync(REVIEW)
  .filter((file) => file.endsWith(".json"))
  .sort()
  .map((file): [string, Json] => [`review ${file.replace(/\.json$/, "")}`, JSON.parse(readFileSync(join(REVIEW, file), "utf8")) as Json])
  .filter(([, scene]) => validateScene(scene).ok);
const scenes = [...allPipelineScenes(), ...reviewScenes];
const cases = scenes.flatMap(([name, scene]) => ASPECTS.map(([label, aspect]): [string, string, Json, number] => [name, label, scene, aspect]));

describe("pipeline layout: what never collides (section 13)", () => {
  it.each(cases)("%s at %s: stages keep apart, sit inside a part of their lane, and lanes do not overlap", SLOW, (_name, _label, scene, aspect) => {
    const { model, layout } = layoutOf(scene, aspect);
    const rects = model.stages.map((id) => layout.stages.get(id) as Rect);
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(overlap(rects[i] as Rect, rects[j] as Rect, -16)).toBe(false);
    for (const id of model.stages) {
      const rect = layout.stages.get(id) as Rect;
      expect(inside(rect, layout.bounds)).toBe(true);
      const lane = model.laneOf(id);
      if (lane !== null) expect((layout.lanes.get(lane) ?? []).filter((part) => inside(rect, part.rect))).toHaveLength(1);
    }
    const parts = [...layout.lanes.values()].flat();
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) expect(overlap((parts[i] as { rect: Rect }).rect, (parts[j] as { rect: Rect }).rect)).toBe(false);
    for (const lane of model.lanes) expect((layout.lanes.get(lane) ?? []).length).toBeGreaterThan(0);
  });

  it.each(cases)("%s at %s: the token never covers a stage, where it waits or where it moves", SLOW, (_name, _label, scene, aspect) => {
    const { model, layout } = layoutOf(scene, aspect);
    const bodies = model.stages.map((id) => layout.stages.get(id) as Rect);
    const positions = model.cursorPositions();
    const used = new Set(positions);
    for (const position of used) {
      const p = layout.places[position + 1] as Point;
      for (const body of bodies) expect(overlap(tokenRect(layout, p), body)).toBe(false);
    }
    for (let i = 1; i < positions.length; i++) {
      const from = positions[i - 1] as number;
      const to = positions[i] as number;
      if (to <= from) continue;
      for (const p of sample(pathBetween(layout, from, to))) for (const body of bodies) expect(overlap(tokenRect(layout, p), body)).toBe(false);
    }
  });

  it.each(cases)("%s at %s: connectors join neighbouring stages, cross no stage, no lane title and no lane badge", SLOW, (_name, _label, scene, aspect) => {
    const { model, layout } = layoutOf(scene, aspect);
    expect(layout.connectors.map((c) => `${c.from}>${c.to}`)).toEqual(model.stages.slice(1).map((id, i) => `${model.stages[i] ?? ""}>${id}`));
    const onEdge = (p: Point, r: Rect) => (Math.abs(p.x - r.x) < 0.01 || Math.abs(p.x - r.x - r.width) < 0.01 || Math.abs(p.y - r.y) < 0.01 || Math.abs(p.y - r.y - r.height) < 0.01) && inside({ x: p.x, y: p.y, width: 0, height: 0 }, r);
    const blockers: Rect[] = [];
    for (const lane of model.lanes) {
      const title = layout.laneTitles.get(lane);
      const badge = Math.max(0, ...model.variants(lane, "badge").map((b) => badgeWidthFor(b, estimateMeasure)));
      for (const part of layout.lanes.get(lane) ?? []) {
        const r = part.rect;
        blockers.push({ x: r.x + LANE.labelPad, y: r.y + LANE.titleTop, width: (title?.width ?? 0) + (model.marked(lane) ? LANE.markRoom : 0), height: (title?.lines ?? 1) * TEXT.groupLabel.line });
        if (badge > 0) blockers.push({ x: r.x + r.width - LANE.badgeEnd - badge, y: r.y + LANE.titleTop - 2, width: badge, height: 20 });
      }
    }
    for (const connector of layout.connectors) {
      const from = layout.stages.get(connector.from) as Rect;
      const to = layout.stages.get(connector.to) as Rect;
      expect(onEdge(connector.points[0] as Point, from)).toBe(true);
      expect(onEdge(connector.points[connector.points.length - 1] as Point, to)).toBe(true);
      for (let i = 1; i < connector.points.length; i++) {
        const a = connector.points[i - 1] as Point;
        const b = connector.points[i] as Point;
        for (const id of model.stages) expect(segmentHitsRect(a.x, a.y, b.x, b.y, shrink(layout.stages.get(id) as Rect, 1))).toBe(false);
        for (const blocker of blockers) expect(segmentHitsRect(a.x, a.y, b.x, b.y, blocker)).toBe(false);
      }
    }
  });

  it.each(cases)("%s at %s: a line that joins two rows is short: it never runs back across the picture", SLOW, (_name, _label, scene, aspect) => {
    const { layout } = layoutOf(scene, aspect);
    for (const connector of layout.connectors) {
      const xs = connector.points.map((p) => p.x);
      const from = layout.stages.get(connector.from) as Rect;
      const to = layout.stages.get(connector.to) as Rect;
      const between = Math.abs(from.x + from.width / 2 - (to.x + to.width / 2));
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(Math.max(between, 0.3 * layout.bounds.width));
    }
  });

  it.each(cases)("%s at %s: every text fits its box: stage text, the item in the token, lane titles beside their badges", SLOW, (_name, _label, scene, aspect) => {
    const { model, layout } = layoutOf(scene, aspect);
    for (const id of model.stages) {
      const rect = layout.stages.get(id) as Rect;
      const box = layout.boxes.get(id);
      if (!box) throw new Error(id);
      for (const label of model.variants(id, "label")) {
        const labelLines = wrap(label, TEXT.label, box.textWidth, estimateMeasure);
        expect(widest(labelLines, TEXT.label, estimateMeasure)).toBeLessThanOrEqual(rect.width - 2 * STAGE.padX + 0.5);
        for (const sub of [...model.variants(id, "sublabel"), null]) {
          const subLines = sub === null ? [] : wrap(sub, box.subStyle, box.textWidth, estimateMeasure);
          expect(stageTextHeight(labelLines.length, subLines.length, box.subStyle)).toBeLessThanOrEqual(rect.height - 2 * STAGE.padY + 0.5);
          if (sub !== null) expect(widest(subLines, box.subStyle, estimateMeasure)).toBeLessThanOrEqual(rect.width - 2 * STAGE.padX + 0.5);
        }
      }
    }
    if (model.scene.item !== undefined) expect(widest(layout.token.lines, TEXT.packet, estimateMeasure)).toBeLessThanOrEqual(layout.token.width - 19.5);
    for (const lane of model.lanes) {
      const title = layout.laneTitles.get(lane);
      const badge = Math.max(0, ...model.variants(lane, "badge").map((b) => badgeWidthFor(b, estimateMeasure)));
      for (const part of layout.lanes.get(lane) ?? []) {
        expect(LANE.labelPad + (title?.width ?? 0) + (model.marked(lane) ? LANE.markRoom : 0)).toBeLessThan(part.rect.width - LANE.badgeEnd - badge);
        expect(part.title).toBeGreaterThanOrEqual((title?.lines ?? 1) * TEXT.groupLabel.line + 2 * LANE.titleTop - 0.01);
      }
    }
  });

  it.each(cases)("%s at %s: every badge a stage has at any step stays clear of its status glyph, of other badges and of other stages", SLOW, (_name, _label, scene, aspect) => {
    const { model, layout } = layoutOf(scene, aspect);
    const pills: { id: string; rect: Rect }[] = [];
    for (const id of model.stages) {
      const stage = layout.stages.get(id) as Rect;
      for (const badge of model.variants(id, "badge")) {
        const width = badgeWidthFor(badge, estimateMeasure);
        const pill = { x: stage.x + stage.width + BADGE.overhang - width, y: stage.y - BADGE.height / 2, width, height: BADGE.height };
        expect([id, badge, pill.x >= stage.x + STAGE.glyph + STAGE.badgeClear - 0.01]).toEqual([id, badge, true]);
        for (const other of model.stages) {
          if (other === id) continue;
          const body = layout.stages.get(other) as Rect;
          expect([id, other, overlap(pill, { x: body.x - STAGE.glyph, y: body.y - STAGE.glyph, width: body.width + 2 * STAGE.glyph, height: body.height + 2 * STAGE.glyph })]).toEqual([id, other, false]);
        }
        pills.push({ id, rect: pill });
      }
    }
    for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) if (pills[i]?.id !== pills[j]?.id) expect(overlap((pills[i] as { rect: Rect }).rect, (pills[j] as { rect: Rect }).rect)).toBe(false);
  });

  it.each(scenes)("%s: the layout is the same every time it is computed", (_name, scene) => {
    const model = new PipelineModel(validPipeline(scene));
    expect(computePipelineLayout(model, estimateMeasure, 16 / 9)).toEqual(computePipelineLayout(model, estimateMeasure, 16 / 9));
  });
});

describe("pipeline layout: the shape of the picture", () => {
  it("a long pipeline continues in the next row and uses the height of the picture", () => {
    const { layout } = layoutOf(pipelineFixture("chain-12"), 16 / 9);
    const model = new PipelineModel(validPipeline(pipelineFixture("chain-12")));
    const single = layoutFor(model, estimateMeasure, 16 / 9, model.count);
    expect(layout.rows).toBeGreaterThan(1);
    expect(single.bounds.width / single.bounds.height).toBeGreaterThan(10);
    expect(layout.bounds.width / layout.bounds.height).toBeLessThan(3.2);
    expect(fitZoom(layout.bounds.width, layout.bounds.height, 16 / 9)).toBeGreaterThan(1.5 * fitZoom(single.bounds.width, single.bounds.height, 16 / 9));
  });

  it("rows read in turn left to right and right to left, so each row starts under the end of the one before", () => {
    const { model, layout } = layoutOf(pipelineFixture("chain-12"), 16 / 9);
    const per = layout.columns;
    for (let row = 1; row < layout.rows; row++) {
      const end = layout.stages.get(model.stages[row * per - 1] ?? "") as Rect;
      const start = layout.stages.get(model.stages[row * per] ?? "") as Rect;
      expect(start.x).toBe(end.x);
      expect(start.y).toBeGreaterThan(end.y);
    }
  });

  it("a narrow container gets one column, top to bottom", () => {
    const { layout } = layoutOf(pipelineFixture("retry"), 390 / 700);
    expect(layout.columns).toBe(1);
    const xs = new Set([...layout.stages.values()].map((r) => r.x));
    expect(xs.size).toBe(1);
  });

  it("lanes stay one frame each while the picture is readable that way", () => {
    const { model, layout } = layoutOf(pipelineFixture("lanes-jumps"), 16 / 9);
    for (const lane of model.lanes) expect(layout.lanes.get(lane)).toHaveLength(1);
  });

  it("rows are balanced: the folds tried are the fewest columns for each number of rows", () => {
    expect(foldCandidates(12)).toEqual([12, 6, 4, 3, 2, 1]);
    expect(foldCandidates(7)).toEqual([7, 4, 3, 2, 1]);
  });

  it("the choice: readable first, then whole lanes, then the easiest lines unless their text is more than a fifth smaller; when nothing is readable, the largest text, with ties to whole lanes", () => {
    const c = (columns: number, zoom: number, turns: number, split = 0) => ({ columns, zoom, turns, split });
    expect(chooseCandidate([c(8, 0.9, 0), c(4, 1.2, 1), c(2, 1.35, 3)]).columns).toBe(4);
    expect(chooseCandidate([c(8, 1.1, 0), c(4, 1.3, 1), c(2, 1.35, 3)]).columns).toBe(8);
    expect(chooseCandidate([c(8, 0.6, 0), c(4, 1.0, 1), c(2, 1.35, 3)]).columns).toBe(2);
    expect(chooseCandidate([c(8, 0.6, 0), c(4, 1.1, 1), c(2, 1.35, 3)]).columns).toBe(4);
    expect(chooseCandidate([c(8, 0.9, 0, 0), c(4, 1.3, 1, 2)]).columns).toBe(8);
    expect(chooseCandidate([c(8, 0.7, 0, 0), c(4, 1.0, 1, 2), c(4, 0.95, 1, 0)]).split).toBe(0);
    expect(chooseCandidate([c(8, 0.6, 0, 0), c(4, 0.7, 1, 2)]).columns).toBe(4);
    expect(chooseCandidate([c(8, 0.69, 0, 0), c(4, 0.7, 1, 2)]).columns).toBe(8);
  });

  it("a lane that holds a long run folds inside its own frame instead of being cut into parts", () => {
    const { model, layout } = layoutOf(example("pipeline-recapp"), 640 / 720);
    expect(layout.split).toBe(0);
    for (const lane of model.lanes) expect(layout.lanes.get(lane)).toHaveLength(1);
    expect(layout.rows).toBeGreaterThan(model.lanes.length);
  });
});

describe("pipeline: the size estimate (3.9) agrees with what is drawn", () => {
  it.each(scenes)("%s: the estimate is the largest picture the layout for 16:9 gives over the widened estimating measures, with the runtime's padding and title inset", (_name, scene) => {
    const value = validPipeline(scene);
    const model = new PipelineModel(value);
    const titles = value.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
    const sizes = ESTIMATE_MEASURES.map((measure) => {
      const layout = computePipelineLayout(model, measure, REFERENCE_ASPECT);
      return pictureInLabels(layout.bounds.width, layout.bounds.height, titleInset(titles, PICTURE.width, measure));
    });
    const worst = Math.max(...sizes.map((size) => Math.max(size.width / 110, size.height / 60)));
    const estimate = estimatePipelineSize(value);
    expect(Math.max(estimate.width / 110, estimate.height / 60)).toBeCloseTo(worst, 9);
    expect(sizes.some((size) => Math.abs(size.width - estimate.width) < 1e-9 && Math.abs(size.height - estimate.height) < 1e-9)).toBe(true);
  });

  it.each(scenes)("%s: drawn at \"all\" in 1280 by 720, labels are 11 px or more and sublabels and badges 10 px or more when the scene passes the budget", (_name, scene) => {
    const result = validateScene(scene);
    if (!result.ok) throw new Error("invalid");
    const passes = !result.warnings.some((w) => w.path === "" && /label sizes/.test(w.message));
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: -1 });
    host.frame();
    const world = container.querySelector(".rv-world");
    const match = /scale\(([\d.]+)\)/.exec(world?.getAttribute("transform") ?? "");
    const zoom = match ? Number(match[1]) : 1;
    viz.destroy();
    const estimate = estimatePipelineSize(validPipeline(scene));
    expect(passes).toBe(estimate.width <= 110 && estimate.height <= 60);
    if (passes) {
      expect(zoom * TEXT.label.size).toBeGreaterThanOrEqual(PICTURE.minText - 1e-9);
      expect(zoom * TEXT.groupLabel.size).toBeGreaterThanOrEqual(PICTURE.minText - 1e-9);
      expect(zoom * TEXT.packet.size).toBeGreaterThanOrEqual(PICTURE.minText - 1e-9);
      expect(zoom * Math.min(TEXT.sublabel.size, TEXT.badge.size)).toBeGreaterThanOrEqual(PICTURE.minSmallText - 1e-9);
    }
  });

  it("the example and the scenes within the recommended limits with moderate texts pass; the hard limits do not", () => {
    for (const [name, pass] of [["limits-8x3", true], ["long-text-recommended", true], ["chain-12", true], ["statuses-marks", true], ["limit-16x5", false], ["limits-8x3-long", false]] as const) {
      const estimate = estimatePipelineSize(validPipeline(pipelineFixture(name)));
      expect(estimate.width <= 110 && estimate.height <= 60, name).toBe(pass);
    }
  });
});
