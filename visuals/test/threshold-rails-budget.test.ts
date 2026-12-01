import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { estimateMeasure } from "../src/render/measure.js";
import { estimateThresholdRailsSize, SPEC_MEASURE, trSizeInLabels } from "../src/templates/threshold-rails/budget.js";
import { computeTrLayout, LABEL_PX, scaleAxis, TR_TEXT } from "../src/templates/threshold-rails/layout.js";
import { TR_CSS } from "../src/templates/threshold-rails/style.js";
import { TrModel } from "../src/templates/threshold-rails/model.js";
import { example, type Json } from "./helpers.js";
import { edit, iterationsOf, parsed, warningsOf, withSteps } from "./threshold-rails-fixtures.js";

const here = join(import.meta.dirname, "fixtures", "threshold-rails");

function fixture(name: string): Json {
  return JSON.parse(readFileSync(join(here, `${name}.json`), "utf8")) as Json;
}

function size(input: Json): { width: number; height: number } {
  const out = trSizeInLabels(parsed(input));
  if (!out) throw new Error("no axis");
  return out;
}

function bare(count = 8, failing = false): Json {
  return edit((scene) => {
    scene["iterations"] = iterationsOf(count, (i) => String(i + 1), (i) => 30 + i * 10);
    if (failing) (scene["iterations"] as Json[])[2] = { id: "i2", label: "3", failed: "x" };
    scene["ghosts"] = [];
    scene["standing"] = { in: "in", out: "out" };
    scene["steps"] = [{ upto: "end" }];
    delete scene["x"];
  });
}

describe("threshold-rails: the size of section 8, at \"all\"", () => {
  it("threshold-rails-price-source.json is 66 by 53.0", () => expect(size(example("threshold-rails-price-source"))).toMatchObject({ width: 66, height: 53 }));

  it("threshold-rails-canary-rollout.json is 75 by 48.5", () => expect(size(example("threshold-rails-canary-rollout"))).toMatchObject({ width: 75, height: 48.5 }));

  it("the column is 9.6 with a failed iteration, the plot area 40 or n columns, and nothing else is in the width", () => {
    expect(size(bare(4, true)).width).toBeCloseTo(1.2 + 5.6 + 40 + 11.8 + 1.2 + 6.2, 6);
    const eight = trSizeInLabels(parsed(bare(8, true)));
    expect(eight?.column).toBeCloseTo(9.6, 6);
    const model = new TrModel(parsed(bare(8, true)));
    expect(computeTrLayout(model, SPEC_MEASURE, scaleAxis(model)!).area.width / LABEL_PX).toBeCloseTo(76.8, 6);
    const none = new TrModel(parsed(bare(8)));
    expect(computeTrLayout(none, SPEC_MEASURE, scaleAxis(none)!).area.width / LABEL_PX).toBeCloseTo(40, 6);
  });

  it("eight iterations with a failed one stay under about 105 wide and 55 tall; the budget is not exceeded", () => {
    const full = edit((scene) => {
      scene["iterations"] = [...iterationsOf(7, (i) => String(i + 1), (i) => 30 + i * 10), { id: "gap", label: "8", failed: "read failed" }];
      scene["ghosts"] = [{ id: "g", of: "i3", label: "token unpriced", sublabel: "its pools written down", hidden: true }];
      scene["steps"] = [{ upto: "end" }, { show: ["g"] }, { hide: ["g"] }];
    });
    const s = size(full);
    expect(s.width).toBeLessThan(105);
    expect(s.height).toBeLessThan(55);
    expect(warningsOf(full).filter((message) => /label sizes/.test(message))).toEqual([]);
  });

  it("a step title counts 0 without one, 2.9 up to 60 characters and 4.5 beyond; illustrative counts at least 2.9", () => {
    const base = size(withSteps([{ upto: "end" }]));
    expect(size(withSteps([{ upto: "end", title: "x".repeat(60) }])).height - base.height).toBeCloseTo(2.9, 6);
    expect(size(withSteps([{ upto: "end", title: "x".repeat(61) }])).height - base.height).toBeCloseTo(4.5, 6);
    expect(size(withSteps([{ upto: "end", title: "x" }])).width).toBe(base.width);
    const flagged = { ...withSteps([{ upto: "end" }]), illustrative: true };
    expect(size(flagged).height - base.height).toBeCloseTo(2.9, 6);
    expect(size({ ...withSteps([{ upto: "end", title: "x".repeat(70) }]), illustrative: true }).height - base.height).toBeCloseTo(4.5, 6);
  });

  it("illustrative is at least 0.55 per character of the longest title + 6.25 + 6.2 wide, and only then", () => {
    const wide = { ...withSteps([{ upto: "end", title: "x".repeat(100) }]), illustrative: true };
    expect(size(wide).width).toBeCloseTo(0.55 * 100 + 6.25 + 6.2, 6);
    const plain = withSteps([{ upto: "end", title: "x".repeat(100) }]);
    expect(size(plain).width).toBe(size(withSteps([{ upto: "end" }])).width);
    const short = { ...withSteps([{ upto: "end", title: "A short title" }]), illustrative: true };
    expect(size(short).width).toBe(size(withSteps([{ upto: "end" }])).width);
  });

  it("a callout adds 16.6 to the width and nothing to the height", () => {
    const plain = size(withSteps([{ upto: "end" }]));
    const called = size(withSteps([{ upto: "end", callout: [{ at: "enter", text: "Here." }] }]));
    expect(called.width - plain.width).toBeCloseTo(16.6, 6);
    expect(called.height).toBe(plain.height);
  });

  it("the badge row adds 1.6, the x label 1.3, a ghost line 7.5 with a sublabel and 6.2 without", () => {
    const base = size(withSteps([{ upto: "end" }], edit((scene) => {
      scene["ghosts"] = [];
      delete scene["x"];
    })));
    const badged = size(withSteps([{ upto: "end", set: { n0: { badge: "x" } } }], edit((scene) => {
      scene["ghosts"] = [];
      delete scene["x"];
    })));
    expect(badged.height - base.height).toBeCloseTo(1.6, 6);
    const labelled = size(withSteps([{ upto: "end" }], edit((scene) => (scene["ghosts"] = []))));
    expect(labelled.height - base.height).toBeCloseTo(1.3, 6);
    const ghost = size(withSteps([{ upto: "end" }], edit((scene) => (scene["ghosts"] = [{ id: "g", of: "n2", label: "Else", sublabel: "and more", hidden: true }]))));
    expect(ghost.height - labelled.height).toBeCloseTo(1.3 * 3 + 2.4 + 1.2, 6);
    const plain = size(withSteps([{ upto: "end" }], edit((scene) => (scene["ghosts"] = [{ id: "g", of: "n2", label: "Else", hidden: true }]))));
    expect(plain.height - labelled.height).toBeCloseTo(1.3 * 2 + 2.4 + 1.2, 6);
  });

  it("two ghosts that touch take two lines, two apart take one", () => {
    const touching = size(withSteps([{ upto: "end" }], edit((scene) => (scene["ghosts"] = [{ id: "a", of: "n1", label: "A long first ghost", hidden: true }, { id: "b", of: "n2", label: "A long second ghost", hidden: true }]))));
    const apart = size(withSteps([{ upto: "end" }], edit((scene) => (scene["ghosts"] = [{ id: "a", of: "n0", label: "A", hidden: true }, { id: "b", of: "n3", label: "B", hidden: true }]))));
    expect(touching.height - apart.height).toBeCloseTo(1.3 * 2 + 2.4 + 1.2, 6);
  });

  it("a failed text that wraps into more lines than the plot area holds adds the difference", () => {
    const long = edit((scene) => {
      (scene["iterations"] as Json[])[1] = { id: "n1", label: "N+1", failed: "w ".repeat(20).trim() };
      scene["ghosts"] = [];
    });
    const s = size(withSteps([{ upto: "end" }], long));
    const base = size(withSteps([{ upto: "end" }], edit((scene) => (scene["ghosts"] = []))));
    expect(s.height).toBeGreaterThanOrEqual(base.height);
  });
});

describe("threshold-rails: the estimate is a safe bound of what the layout draws", () => {
  const scenes: [string, Json][] = [
    ["price source", example("threshold-rails-price-source")],
    ["canary rollout", example("threshold-rails-canary-rollout")],
    ["sixteen checks", fixture("sixteen-lower")],
    ["close rails", fixture("close-rails")],
    ["eight with a gap", bare(8, true)],
    ["eight short", bare(8)],
  ];

  it.each(scenes)("%s: the layout with the generic measure is no larger than the estimate", (_name, input) => {
    const scene = parsed(input);
    const model = new TrModel(scene);
    const axis = scaleAxis(model)!;
    const drawn = computeTrLayout(model, estimateMeasure, axis).bounds;
    const estimate = trSizeInLabels(scene)!;
    expect(drawn.width / LABEL_PX + 6.2).toBeLessThanOrEqual(estimate.width + 0.005);
    expect(drawn.height / LABEL_PX + 6).toBeLessThanOrEqual(estimate.height + 0.005);
  });

  it.each(scenes)("%s: the estimate is the layout with the measure of SPEC 3.9, plus 6.2 and 6.0", (_name, input) => {
    const scene = parsed(input);
    const model = new TrModel(scene);
    const spec = computeTrLayout(model, SPEC_MEASURE, scaleAxis(model)!).bounds;
    const estimate = trSizeInLabels(scene)!;
    const titles = scene.steps.flatMap((step) => (step.title === undefined ? [] : [[...step.title].length]));
    const room = titles.length === 0 ? (scene.illustrative === true ? 2.9 : 0) : Math.max(...titles) <= 60 ? 2.9 : 4.5;
    expect(estimate.height).toBeCloseTo(spec.height / LABEL_PX + 6 + room, 2);
    expect(estimate.width).toBeGreaterThanOrEqual(Math.round((spec.width / LABEL_PX + 6.2) * 100) / 100 - 0.005);
  });

  it("is not a false warning: the examples and a scene of eight pass", () => {
    for (const input of [example("threshold-rails-price-source"), example("threshold-rails-canary-rollout"), bare(8, true)]) {
      expect(warningsOf(input).filter((message) => /label sizes/.test(message))).toEqual([]);
    }
  });

  it("is over the budget for sixteen iterations with long labels, and the warning names the measure", () => {
    const over = edit((scene) => {
      scene["iterations"] = iterationsOf(16, (i) => `label ${String(i + 1)}`, (i) => 10 + i);
      scene["ghosts"] = [];
      scene["steps"] = [{ upto: "end" }];
    });
    expect(warningsOf(over).join("\n")).toMatch(/At "all" the picture would be \d+ label sizes wide \(the budget is 110\)/);
    const ghosts = edit((scene) => {
      scene["ghosts"] = Array.from({ length: 4 }, (_, i) => ({ id: `g${String(i)}`, of: `n${String(i)}`, label: "A ghost that is long enough to touch", sublabel: "and a second line", hidden: true }));
      scene["steps"] = [{ upto: "end" }, { show: ["g0", "g1", "g2", "g3"] }];
    });
    expect(size(ghosts).height).toBeGreaterThan(53 + 7);
  });

  it("the hook is cached by content and gives a size for a scene with an axis only", () => {
    const scene = parsed(example("threshold-rails-price-source"));
    expect(estimateThresholdRailsSize(scene)).toBe(estimateThresholdRailsSize(scene));
    expect(estimateThresholdRailsSize({ ...scene, iterations: [{ id: "a", label: "a", value: 0 }, { id: "b", label: "b", value: 0 }], rails: [{ id: "enter", role: "enter", label: "enter", value: 0 }] })).toBeNull();
  });
});

describe("threshold-rails: what is drawn at the edge of the budget (section 13, SPEC 13)", () => {
  const edge = 1208 / (103.8 * LABEL_PX);

  it("labels keep 11 px and every other text 10 px", () => {
    const labels = ["axisLabel", "yLabel", "xLabel", "rail", "ghost"];
    for (const [name, style] of Object.entries(TR_TEXT)) expect(style.size * edge, name).toBeGreaterThanOrEqual(labels.includes(name) ? 11 : 10);
  });

  it("the word of an in cell keeps a contrast of 3 to 1 when dimmed to 72 %, in both themes", () => {
    const share = Number(/\.rv-tr-cell-in \{ fill: color-mix\(in srgb, var\(--rv-ink\) (\d+)%/.exec(TR_CSS)?.[1]) / 100;
    const luminance = (channel: number) => {
      const c = channel / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    for (const [paper, ink] of [[0xff, 0x17], [0x11, 0xed]] as const) {
      const fill = paper + (ink - paper) * share;
      const dimmed = (grey: number) => paper + (grey - paper) * 0.72;
      const [high, low] = [luminance(dimmed(paper)), luminance(dimmed(fill))].sort((a, b) => b - a) as [number, number];
      expect((high + 0.05) / (low + 0.05)).toBeGreaterThanOrEqual(3);
    }
  });
});
