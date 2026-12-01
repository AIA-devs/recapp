import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import type { Measure, Rect } from "../src/core/template.js";
import { TEXT } from "../src/render/fonts.js";
import { HUD, titleInset, titleWidth } from "../src/render/hud-layout.js";
import { estimateMeasure, wrap } from "../src/render/measure.js";
import { fitView, toScreen, type CameraView, type Viewport } from "../src/runtime/camera.js";
import { BOX, computeBmLayout, U } from "../src/templates/branch-map/layout.js";
import { crossesRect, overlaps, segsCross, segsOf } from "../src/templates/branch-map/geometry.js";
import { clone, example, type Json } from "./helpers.js";
import { bmScene, engineOf, viewOf } from "./branch-map-fixtures.js";

type Size = [number, number];

const FIXTURES: [string, () => Json][] = readdirSync("test/fixtures/branch-map").map((file): [string, () => Json] => [file.replace(".json", ""), () => JSON.parse(readFileSync(`test/fixtures/branch-map/${file}`, "utf8")) as Json]);
const SCENES: [string, () => Json][] = [["local-fixes", () => example("branch-map-local-fixes")], ["open-branches", () => example("branch-map-open-branches")], ["base", () => bmScene()], ...FIXTURES];

const wider = (factor: number): Measure => ({ width: (text, font) => estimateMeasure.width(text, font) * factor });

function area(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 1e-6 && h > 1e-6 ? w * h : 0;
}

function cameraAt(engine: ReturnType<typeof engineOf>, view: ReturnType<typeof viewOf>, step: number, size: Size): { camera: CameraView; viewport: Viewport } {
  const titles = engine.scene.steps.flatMap((entry) => (entry.title !== undefined ? [entry.title] : []));
  const top = titleInset(titles, size[0], estimateMeasure);
  const viewport: Viewport = { width: size[0], height: size[1], top: Math.max(top, engine.scene.illustrative === true ? HUD.titleY + 19 + HUD.titleGap - PICTURE.pad / 2 : 0), pad: PICTURE.pad };
  return { camera: fitView(view.bounds(engine.state(step).region, { step, frame: null }), viewport), viewport };
}

function onScreen(rect: Rect, camera: CameraView, viewport: Viewport): Rect {
  const a = toScreen(camera, viewport, rect.x, rect.y);
  return { x: a.x, y: a.y, width: rect.width * camera.zoom, height: rect.height * camera.zoom };
}

describe.each(SCENES)("branch-map layout: %s", (_name, make) => {
  const engine = engineOf(make());
  const layout = computeBmLayout(engine.model, engine.states, estimateMeasure);

  it("is the same picture for the same scene", () => {
    expect(JSON.stringify(computeBmLayout(engineOf(make()).model, engineOf(make()).states, estimateMeasure))).toBe(JSON.stringify(layout));
  });

  it.each([1, 1.18])("no two texts overlap, no line runs through a text or a dot, with text %s times as wide", (factor) => {
    const l = computeBmLayout(engine.model, engine.states, wider(factor));
    const problems: string[] = [];
    l.texts.forEach((a, i) => {
      for (const b of l.texts.slice(i + 1)) if (overlaps(a.rect, b.rect, -0.5)) problems.push(`${a.id} and ${b.id}`);
      for (const line of l.lines) if (crossesRect(line.seg, a.rect, -0.5)) problems.push(`${line.id} through the text of ${a.id}`);
    });
    for (const [id, dot] of l.dots) {
      for (const line of l.lines) {
        const link = engine.model.linkOf(line.id);
        const own = link !== undefined && (link.from === id || link.to === id);
        const along = Math.abs(line.seg.a.y - dot.y) < 1e-6 && Math.abs(line.seg.b.y - dot.y) < 1e-6;
        const ends = Math.abs(line.seg.a.y - dot.y) < 1e-6 || Math.abs(line.seg.b.y - dot.y) < 1e-6;
        if (!own && !along && !ends && crossesRect(line.seg, dot.rect, -1.2)) problems.push(`${line.id} through the dot ${id}`);
      }
      for (const text of l.texts) if (text.id !== id && overlaps(dot.rect, text.rect, -0.5)) problems.push(`the dot ${id} and the text of ${text.id}`);
    }
    expect(problems).toEqual([]);
  });

  it("everything lies inside the bounds", () => {
    const { bounds } = layout;
    const inside = (rect: Rect) => rect.x >= -1e-6 && rect.y >= -1e-6 && rect.x + rect.width <= bounds.width + 1e-6 && rect.y + rect.height <= bounds.height + 1e-6;
    for (const text of layout.texts) expect(inside(text.rect), text.id).toBe(true);
    for (const dot of layout.dots.values()) expect(inside(dot.rect), dot.id).toBe(true);
    for (const line of layout.lines) expect(inside({ x: Math.min(line.seg.a.x, line.seg.b.x), y: Math.min(line.seg.a.y, line.seg.b.y), width: Math.abs(line.seg.a.x - line.seg.b.x), height: Math.abs(line.seg.a.y - line.seg.b.y) }), line.id).toBe(true);
  });

  it("a lane is a label line, the dot line and the sha line, one below the other; lanes keep the order of branches", () => {
    for (const lane of layout.lanes) {
      expect(lane.dotY - lane.labelY).toBeCloseTo(BOX.line, 9);
      expect(lane.shaY - lane.dotY).toBeCloseTo(BOX.line, 9);
    }
    expect(layout.lanes.map((lane) => lane.top)).toEqual([...layout.lanes.map((lane) => lane.top)].sort((a, b) => a - b));
    for (const [id, dot] of layout.dots) {
      expect(dot.y).toBe(layout.lanes[engine.model.commits.get(id)?.lane ?? 0]?.dotY);
      expect(dot.label.x + dot.label.width / 2).toBeCloseTo(dot.x, 6);
      if (dot.sha) expect(dot.sha.x + dot.sha.width / 2).toBeCloseTo(dot.x, 6);
    }
  });

  it("the columns run left to right, a commit is in the column of section 2, the head column is right of the last", () => {
    for (const [id, dot] of layout.dots) expect(dot.x).toBeCloseTo(layout.columns[engine.model.columnOfCommit(id)]?.centre ?? NaN, 9);
    const last = layout.columns[layout.columns.length - 1];
    for (const rect of [...layout.counters.values(), ...layout.chips.values()]) expect(rect.x).toBeGreaterThanOrEqual((last?.x ?? 0) + (last?.width ?? 0));
    for (const [id, rect] of layout.counters) expect(rect.y + rect.height / 2).toBeCloseTo(layout.lanes[engine.model.laneOf(id)]?.dotY ?? NaN, 6);
  });

  it("connectors: at most three in a gutter, each on a track of its own, none crossing another", () => {
    const connectors = [...layout.forks, ...layout.merges];
    const gutters = new Map<number, number[]>();
    for (const [id, points] of connectors) {
      const vertical = segsOf(points).find((seg) => Math.abs(seg.a.x - seg.b.x) < 1e-6);
      expect(vertical, id).toBeDefined();
      const x = vertical?.a.x ?? 0;
      const g = layout.columns.findIndex((column) => x > column.x + column.text - 1e-6 && x < column.x + column.width + 1e-6);
      gutters.set(g, [...(gutters.get(g) ?? []), x]);
    }
    for (const xs of gutters.values()) {
      expect(xs.length).toBeLessThanOrEqual(3);
      expect(new Set(xs.map((x) => x.toFixed(3))).size).toBe(xs.length);
    }
    for (let i = 0; i < connectors.length; i++) {
      for (let j = i + 1; j < connectors.length; j++) {
        for (const a of segsOf(connectors[i]?.[1] ?? [])) for (const b of segsOf(connectors[j]?.[1] ?? [])) expect(segsCross(a, b), `${connectors[i]?.[0] ?? ""} and ${connectors[j]?.[0] ?? ""}`).toBe(false);
      }
    }
  });

  it("brackets: below the sha line, those of one lane whose columns overlap are on different lines", () => {
    for (const [id, box] of layout.brackets) {
      const lane = layout.lanes[box.lane];
      expect(box.tickTop, id).toBeGreaterThan((lane?.shaY ?? 0) + BOX.line / 2 - 1e-6);
      expect(box.label.y, id).toBeGreaterThan(box.lineY);
      for (const [other, second] of layout.brackets) if (other !== id && second.lane === box.lane && second.x1 < box.x2 && box.x1 < second.x2) expect(second.row, `${id} and ${other}`).not.toBe(box.row);
    }
  });

  it("a link ends in the dots of its commits with the arrowhead at its `to`, and keeps off every other dot", () => {
    for (const [id, box] of layout.links) {
      const link = engine.model.linkOf(id);
      const to = layout.dots.get(link?.to ?? "");
      const level = Math.abs(box.tip.at.y - (to?.y ?? 0));
      expect(Math.abs((box.tip.at.x - (to?.x ?? 0))), id).toBeCloseTo((to?.half ?? 0) - BOX.dot + Math.sqrt(BOX.dot ** 2 - level ** 2) + 1.5, 6);
      expect(level).toBeLessThanOrEqual(BOX.stub + 1e-6);
    }
  });
});

describe("branch-map layout: what the contract fixes", () => {
  it("the fork connector leaves its base dot, runs in the gutter right of its column and turns into the first commit", () => {
    const engine = engineOf(example("branch-map-local-fixes"));
    const layout = computeBmLayout(engine.model, engine.states, estimateMeasure);
    const fork = layout.forks.get("fixes");
    const base = layout.dots.get("design");
    const first = layout.dots.get("fx-tests");
    expect(fork?.[0]).toEqual({ x: base?.x, y: base?.y });
    expect(fork?.[fork.length - 1]).toEqual({ x: first?.x, y: first?.y });
    const gutter = layout.columns[0];
    expect(fork?.[1]?.x).toBeGreaterThan((gutter?.x ?? 0) + (gutter?.text ?? 0));
    expect(fork?.[1]?.x).toBeLessThan((gutter?.x ?? 0) + (gutter?.width ?? 0));
  });

  it("the merge connector leaves the last dot of the merged branch to the right, runs up in the gutter left of the merge commit and turns into it", () => {
    const engine = engineOf(example("branch-map-open-branches"));
    const layout = computeBmLayout(engine.model, engine.states, estimateMeasure);
    const merge = layout.merges.get("design-merge");
    const last = layout.dots.get("d-docs");
    const at = layout.dots.get("design-merge");
    expect(merge?.[0]).toEqual({ x: last?.x, y: last?.y });
    expect(merge?.[merge.length - 1]).toEqual({ x: at?.x, y: at?.y });
    const gutter = layout.columns[3];
    expect(merge?.[1]?.x).toBeGreaterThan((gutter?.x ?? 0) + (gutter?.text ?? 0));
    expect(merge?.[1]?.x).toBeLessThan((gutter?.x ?? 0) + (gutter?.width ?? 0));
    expect(merge?.[2]?.y).toBe(at?.y);
  });

  it("forks from one commit: the deeper lane takes the track on the left, so they do not cross", () => {
    const engine = engineOf(example("branch-map-open-branches"));
    const layout = computeBmLayout(engine.model, engine.states, estimateMeasure);
    const x = (branch: string) => layout.forks.get(branch)?.[1]?.x ?? NaN;
    expect(x("rewrite")).toBeLessThan(x("design"));
    expect(x("experiment")).toBeLessThan(x("hooks"));
  });

  it("a run is a capsule as wide as two dots, a dot has a body 1.1 label sizes across", () => {
    const engine = engineOf(example("branch-map-local-fixes"));
    const layout = computeBmLayout(engine.model, engine.states, estimateMeasure);
    expect(layout.dots.get("fx-rest")?.rect.width).toBeCloseTo(2 * 1.1 * U, 9);
    expect(layout.dots.get("fx-carry")?.rect.width).toBeCloseTo(1.1 * U, 9);
    expect(layout.dots.get("fx-rest")?.sha).toBeNull();
  });
});

describe.each(SCENES)("branch-map: the step title lies on clear ground: %s", (_name, make) => {
  const sizes: Size[] = [[1280, 720], [900, 600], [390, 700], [390, 300]];
  it.each(sizes)("a title at every step, in %i × %i: no text under it", (w, h) => {
    const input = make();
    const engine = engineOf({ ...input, steps: (input["steps"] as Json[]).map((step) => ({ ...step, title: "A title that is long enough to wrap onto a second line in a narrow picture" })) });
    const view = viewOf(engine, [w, h]);
    const lines = wrap("A title that is long enough to wrap onto a second line in a narrow picture", TEXT.title, titleWidth(w), estimateMeasure);
    const widest = Math.max(...lines.map((line) => estimateMeasure.width(line, TEXT.title)));
    const titleRect: Rect = { x: HUD.titleX, y: HUD.titleY, width: 13 + widest, height: lines.length * TEXT.title.line };
    for (let step = 0; step < engine.stepCount; step++) {
      const { camera, viewport } = cameraAt(engine, view, step, [w, h]);
      const under = view.obstacles(step).rects.map((rect) => onScreen(rect, camera, viewport)).filter((rect) => area(rect, titleRect) > 4);
      expect(under, `step ${String(step)}`).toEqual([]);
    }
  });

  it.each(sizes)("a camera on one commit or branch of every lane, in %i × %i: no text under the title", (w, h) => {
    const input = clone(make());
    const strip = (list: unknown) => (list as Json[] | undefined)?.forEach((entry) => delete entry["hidden"]);
    strip(input["branches"]);
    for (const branch of input["branches"] as Json[]) strip(branch["commits"]);
    strip(input["chips"]);
    strip(input["brackets"]);
    strip(input["links"]);
    const title = "A title that is long enough to wrap onto a second line in a narrow picture";
    const steps: Json[] = [];
    for (const branch of input["branches"] as Json[]) {
      const commits = branch["commits"] as Json[];
      steps.push({ say: "A commit.", title, camera: [commits[commits.length - 1]?.["id"]] }, { say: "A branch.", title, camera: [branch["id"]] });
    }
    const engine = engineOf({ ...input, steps });
    const view = viewOf(engine, [w, h]);
    const lines = wrap(title, TEXT.title, titleWidth(w), estimateMeasure);
    const titleRect: Rect = { x: HUD.titleX, y: HUD.titleY, width: 13 + Math.max(...lines.map((line) => estimateMeasure.width(line, TEXT.title))), height: lines.length * TEXT.title.line };
    for (let step = 0; step < engine.stepCount; step++) {
      const { camera, viewport } = cameraAt(engine, view, step, [w, h]);
      expect(view.obstacles(step).rects.map((rect) => onScreen(rect, camera, viewport)).filter((rect) => area(rect, titleRect) > 4), `step ${String(step)}`).toEqual([]);
    }
  });

  it("an illustrative scene keeps clear of the chip", () => {
    const engine = engineOf({ ...make(), illustrative: true });
    const view = viewOf(engine);
    const chip: Rect = { x: 1280 - HUD.titleX - 70, y: HUD.titleY - 1, width: 70, height: 19 };
    for (let step = 0; step < engine.stepCount; step++) {
      const { camera, viewport } = cameraAt(engine, view, step, [1280, 720]);
      expect(view.obstacles(step).rects.map((rect) => onScreen(rect, camera, viewport)).filter((rect) => area(rect, chip) > 4)).toEqual([]);
    }
  });
});

describe("branch-map: the camera", () => {
  it("a list of ids fits their regions; \"all\" fits the whole picture", () => {
    const engine = engineOf(example("branch-map-open-branches"));
    const view = viewOf(engine);
    const all = view.bounds({ kind: "all" }, { step: 0, frame: null }).rect;
    expect(all).toEqual(computeBmLayout(engine.model, engine.states, estimateMeasure).bounds);
    const one = view.bounds({ kind: "ids", ids: ["hook-fix"] }, { step: 2, frame: null }).rect;
    expect(one.width).toBeLessThan(all.width / 2);
    const branch = view.bounds({ kind: "ids", ids: ["rewrite"] }, { step: 4, frame: null }).rect;
    expect(branch.x).toBeLessThanOrEqual(BOX.pad);
    expect(branch.x + branch.width).toBeGreaterThanOrEqual(all.width - BOX.pad - 1);
  });

  it("the regions of section 7: a branch is its row, a bracket its line with its label", () => {
    const engine = engineOf(clone(example("branch-map-local-fixes")));
    const view = viewOf(engine);
    const layout = view.layout;
    const rect = view.anchor("the-fixes");
    expect(rect?.width).toBeGreaterThan(0);
    const shapes = view.shapes({ step: 4, frame: null });
    expect(shapes.find((shape) => shape.id === "the-fixes")?.form).toBe("line");
    expect(shapes.find((shape) => shape.id === "fixes")?.form).toBe("inset");
    expect(shapes.find((shape) => shape.id === "fx-carry")?.form).toBe("body");
    expect(layout.cells.get("fixes")?.rect.height).toBeCloseTo(3 * BOX.line, 9);
  });
});
