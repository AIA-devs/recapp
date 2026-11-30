import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateScene, validateVisual } from "../src/index.js";
import { TEMPLATES } from "../src/templates/index.js";
import { chartScene, lineScene, stackedScene, withPlot, withSteps } from "./chart-fixtures.js";
import { clone, example, expectClean, expectError, expectValid, expectWarning, issuesOf, type Json } from "./helpers.js";

const EXAMPLES = ["chart-api-latency", "chart-ci-duration", "chart-ci-stages"];

function plotOf(scene: Json): Json {
  return scene["plot"] as Json;
}

function seriesOf(scene: Json): Json[] {
  return plotOf(scene)["series"] as Json[];
}

describe("chart: registration and examples", () => {
  it("is drawn by this build", () => {
    expect(TEMPLATES.has("chart")).toBe(true);
  });

  it.each(EXAMPLES)("%s is valid without warnings, as a scene and as a visual", (name) => {
    const scene = example(name);
    expectClean(scene);
    const { template, steps, version: _version, ...data } = scene;
    const result = validateVisual({ template: template as string, data, steps: steps as unknown[] });
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("the fixtures are clean", () => {
    for (const scene of [chartScene(), stackedScene(), lineScene()]) expectClean(scene);
  });

  it("fills the defaults when it normalises", () => {
    const scene = chartScene();
    delete scene["tiles"];
    const value = expectValid(withPlot(scene, { delta: undefined, thresholds: undefined })).value as unknown as Json;
    expect(value["tiles"]).toEqual([]);
    expect(plotOf(value)).toMatchObject({ stacked: false, horizontal: false, delta: false, thresholds: [] });
  });

  it("has the summary of the guidance in two sentences", () => {
    const summary = TEMPLATES.get("chart")?.summary ?? "";
    expect(summary.split(/(?<=\.)\s/)).toHaveLength(2);
    const guidance = readFileSync(new URL("../gen/guidance/chart.md", import.meta.url), "utf8");
    const words = (text: string) => text.replace(/[.;]/g, " ").split(/\s+/).filter(Boolean);
    const source = /## Summary\s+([\s\S]*?)\n## /.exec(guidance)?.[1] ?? "";
    expect(words(summary).join(" ").toLowerCase()).toBe(words(source).join(" ").toLowerCase());
  });
});

describe("chart: the errors of section 13, each with its hint", () => {
  it("neither tiles nor a plot", () => {
    const scene = chartScene();
    delete scene["plot"];
    scene["tiles"] = [];
    scene["steps"] = [{}];
    const issue = expectError(scene, "", /A chart needs at least one tile or a plot\./);
    expect(issue.hint).toBe('Add a "plot", or at least one tile.');
  });

  it("stacked or horizontal on a line plot", () => {
    const scene = withPlot(lineScene(), { stacked: true, horizontal: true });
    expect(expectError(scene, "plot.stacked", /^"stacked" is only for bar plots\.$/).hint).toBe('Remove it, or use "kind": "bar".');
    expect(expectError(scene, "plot.horizontal", /^"horizontal" is only for bar plots\.$/).hint).toBe('Remove it, or use "kind": "bar".');
    expectClean(withPlot(lineScene(), { stacked: false, horizontal: false }));
  });

  it("delta on a line plot, on a stacked plot, or without both roles", () => {
    const message = /^"delta" needs bars side by side and a series with each of the roles "before" and "after"\.$/;
    const hint = 'Give one series "role": "before" and one "role": "after", or remove "delta".';
    expect(expectError(withPlot(lineScene(), { delta: true }), "plot.delta", message).hint).toBe(hint);
    expect(expectError(withPlot(stackedScene(), { delta: true }), "plot.delta", message).hint).toBe(hint);
    const noRole = chartScene();
    delete (seriesOf(noRole)[0] as Json)["role"];
    expect(expectError(noRole, "plot.delta", message).hint).toBe(hint);
  });

  it("a key of values in a series that names no category", () => {
    const scene = chartScene();
    (seriesOf(scene)[1] as Json)["values"] = { lst: 140, item: 120 };
    const issue = expectError(scene, "plot.series[1].values.lst", /^Series "new" has a value for "lst", which is not a category\.$/);
    expect(issue.hint).toBe('Did you mean "list"? Categories: list, item.');
  });

  it("a values step key that names no value or tile", () => {
    const issue = expectError(withSteps(chartScene(), [{ values: { "new.lst": 100 } }]), 'steps[0].values["new.lst"]', /^No value or tile with id "new\.lst"\.$/);
    expect(issue.hint).toBe('Did you mean "new.list"? Value ids are "<series>.<category>", for example "old.list".');
    expect(expectError(withSteps(chartScene(), [{ values: { zzz: 1 } }]), "steps[0].values.zzz").hint).toBe('Value ids are "<series>.<category>", for example "old.list".');
  });

  it("a values step key that names a series, a category, the plot or a threshold", () => {
    const series = expectError(withSteps(chartScene(), [{ values: { new: 100 } }]), "steps[0].values.new", /^"new" is a series\. "values" takes value ids and tile ids\.$/);
    expect(series.hint).toBe('Write "<series>.<category>", for example "new.list".');
    expect(expectError(withSteps(chartScene(), [{ values: { item: 1 } }]), "steps[0].values.item", /^"item" is a category\./).hint).toBe('Write "<series>.<category>", for example "old.item".');
    expectError(withSteps(chartScene(), [{ values: { slo: 1 } }]), "steps[0].values.slo", /^"slo" is a threshold\./);
    expectError(withSteps(chartScene(), [{ values: { latency: 1 } }]), "steps[0].values.latency", /^"latency" is a plot\./);
  });

  it("two series with the same role", () => {
    const scene = chartScene();
    (seriesOf(scene)[0] as Json)["role"] = "after";
    const issue = expectError(scene, "plot.series[1].role", /^Series "old" and "new" both have the role "after"\.$/);
    expect(issue.hint).toBe("Give the role to one series.");
  });

  it("more than three series", () => {
    const scene = withPlot(stackedScene(), {
      series: ["a", "b", "c", "d"].map((id) => ({ id, label: id.toUpperCase(), values: { before: 1, after: 1 } })),
    });
    const issue = expectError(scene, "plot.series", /^A plot has at most three series\.$/);
    expect(issue.hint).toBe("Split the comparison into two scenes, or drop a series.");
    const three = withSteps(withPlot(stackedScene(), { series: ["a", "b", "c"].map((id) => ({ id, label: id.toUpperCase(), values: { before: 1, after: 1 } })) }), [{}]);
    expect(validateScene(three).ok).toBe(true);
  });

  it("a negative number on a stacked plot, in the definition and in a step", () => {
    const defined = clone(stackedScene());
    (seriesOf(defined)[0] as Json)["values"] = { before: -5, after: 1 };
    expect(expectError(defined, "plot.series[0].values.before", /^Value "install\.before" is −5 in the definition, but stacked bars need numbers of at least 0\.$/).hint).toBe("Use side-by-side bars for numbers below 0.");
    const stepped = withSteps(stackedScene(), [{}, { show: ["rest"] }, { values: { "install.before": -5 } }]);
    expect(expectError(stepped, 'steps[2].values["install.before"]', /^Value "install\.before" is −5 at step 2, but stacked bars need numbers of at least 0\.$/).hint).toBe("Use side-by-side bars for numbers below 0.");
    const sideBySide = withSteps(chartScene(), [{ values: { "old.list": -5 } }]);
    expect(validateScene(sideBySide).ok).toBe(true);
  });

  it("a hidden series under a drawn one on a stacked plot", () => {
    const defined = clone(stackedScene());
    (seriesOf(defined)[0] as Json)["hidden"] = true;
    (seriesOf(defined)[1] as Json)["hidden"] = false;
    defined["steps"] = [{}];
    const first = expectError(defined, "plot.series[1].hidden", /^Series "install" is hidden in the definition, but "rest", stacked above it, is drawn\.$/);
    expect(first.hint).toBe('On a stacked plot, series appear from the bottom up. Put "install" after "rest" in "series", or show both at the same step.');
    const hidden = withSteps(stackedScene(), [{ show: ["rest"] }, { hide: ["install"] }]);
    expectError(hidden, "steps[1].hide[0]", /^Series "install" is hidden at step 1, but "rest", stacked above it, is drawn\./);
    const together = withSteps(stackedScene(), [{ show: ["rest"] }, { hide: ["install", "rest"] }, { show: ["install", "rest"] }]);
    expect(validateScene(together).ok).toBe(true);
  });

  it("better without before", () => {
    const scene = chartScene();
    delete ((scene["tiles"] as Json[])[0] as Json)["before"];
    const issue = expectError(scene, "tiles[0].better", /^Tile "p95" has "better" but no "before"\.$/);
    expect(issue.hint).toBe('Add "before", or remove "better".');
  });

  it("every number is 0", () => {
    const scene = withSteps(withPlot(chartScene(), { delta: false, thresholds: [], series: [{ id: "old", label: "Before", values: { list: 0, item: 0 } }] }), [{}]);
    const issue = expectError(scene, "plot", /^All values and thresholds are 0, so the axis has no range\.$/);
    expect(issue.hint).toBe("Give at least one value or threshold a number other than 0, or show the numbers as tiles.");
    expect(validateScene(withPlot(scene, { thresholds: [{ id: "slo", label: "slo", value: 5 }] })).ok).toBe(true);
  });

  it("no value or threshold has a number", () => {
    const scene = withSteps(withPlot(chartScene(), { delta: false, thresholds: [], series: [{ id: "old", label: "Before", values: { list: null, item: null } }] }), [{}]);
    const issue = expectError(scene, "plot", /^No value or threshold has a number, so the axis has no range\.$/);
    expect(issue.hint).toBe('Give the values numbers in "series", or show the numbers as tiles.');
  });

  it("focus, pulse, callout or camera on a value without a number", () => {
    const scene = withSteps(lineScene(), [{ focus: ["total.c"] }, { pulse: ["total.c"], camera: ["total.c"], callout: [{ at: "total.c", text: "New" }] }, { values: { "total.c": 7 } }, { focus: ["total.c"] }]);
    const issue = expectError(scene, "steps[0].focus[0]", /^Value "total\.c" has no number at step 0\.$/);
    expect(issue.hint).toMatch(/It is drawn at steps\[2\] to steps\[3\], where it has a number/);
    expectError(scene, "steps[1].pulse[0]", /^Value "total\.c" has no number at step 1\.$/);
    expectError(scene, "steps[1].camera[0]", /^Value "total\.c" has no number at step 1\.$/);
    expectError(scene, "steps[1].callout[0].at", /^Value "total\.c" has no number at step 1\.$/);
    const result = validateScene(scene);
    expect(issuesOf(result).filter((issue) => issue.path.startsWith("steps[3]"))).toEqual([]);
    const never = withSteps(lineScene(), [{ focus: ["total.c"] }]);
    expect(expectError(never, "steps[0].focus[0]").hint).toMatch(/no number at any step/);
  });

  it("a status other than idle, ok, error and off on a value", () => {
    const scene = withSteps(chartScene(), [{ set: { "old.list": { status: "busy" } } }]);
    const issue = expectError(scene, 'steps[0].set["old.list"].status', /status "busy"/);
    expect(issue.hint).toMatch(/"idle", "ok", "error", "off"/);
    expect(validateScene(withSteps(chartScene(), [{ set: { "old.list": { status: "off" } } }])).ok).toBe(true);
  });
});

describe("chart: object types and references", () => {
  it("values cannot be shown or hidden, and take no label", () => {
    expectError(withSteps(chartScene(), [{ show: ["old.list"] }]), "steps[0].show[0]", /"old\.list" is a value, which "show" does not take/);
    expectError(withSteps(chartScene(), [{ set: { "old.list": { label: "x" } } }]), 'steps[0].set["old.list"].label', /A value has no "label" to set/);
  });

  it("patch keys follow section 3", () => {
    expectError(withSteps(chartScene(), [{ set: { latency: { status: "ok" } } }]), "steps[0].set.latency.status", /A plot has no "status"/);
    expectError(withSteps(chartScene(), [{ set: { old: { badge: "x" } } }]), "steps[0].set.old.badge", /A series has no "badge"/);
    expectError(withSteps(chartScene(), [{ set: { slo: { sublabel: "x" } } }]), "steps[0].set.slo.sublabel", /A threshold has no "sublabel"/);
    expect(validateScene(withSteps(chartScene(), [{ set: { p95: { status: "busy", badge: "new", label: "p95 now", sublabel: "one day" }, latency: { badge: "prod", label: "Latency" }, list: { label: "Orders" } } }])).ok).toBe(true);
  });

  it("values and mark may name a value without a number", () => {
    expect(validateScene(withSteps(lineScene(), [{ mark: { "total.c": "added" }, set: { "total.c": { status: "ok" } } }])).ok).toBe(true);
  });

  it("focus on a value of a hidden series says why", () => {
    const issue = expectError(withSteps(chartScene(), [{ focus: ["new.list"] }]), "steps[0].focus[0]", /not visible at this step/);
    expect(issue.message).toMatch(/series "new" is hidden/);
  });

  it("ids are unique over tiles, the plot and its parts", () => {
    const scene = chartScene();
    (scene["tiles"] as Json[]).push({ id: "list", label: "x", value: 1 });
    expectError(scene, "plot.categories[0].id", /The id "list" is already used at tiles\[1\]/);
  });

  it("unknown fields are refused", () => {
    expectError(withPlot(chartScene(), { colour: "red" }), "plot.colour", /Unknown field "colour"/);
  });
});

describe("chart: limits and warnings", () => {
  it("a values entry that changes nothing", () => {
    const warning = expectWarning(withSteps(chartScene(), [{ values: { "old.list": 820 } }]), 'steps[0].values["old.list"]', /changes nothing/);
    expect(warning.hint).toBeDefined();
    expectWarning(withSteps(chartScene(), [{ values: { p95: null } }]), "steps[0].values.p95", /null returns it to its definition/);
  });

  it("recommended counts warn, hard counts fail", () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ id: `t${String(i)}`, label: `Tile ${String(i)}`, value: i }));
    const scene = chartScene();
    scene["tiles"] = many;
    expectWarning(scene, "tiles", /5 tiles; up to 4/);
    scene["tiles"] = [...many, { id: "t5", label: "x", value: 1 }, { id: "t6", label: "y", value: 2 }];
    expect(validateScene(scene).ok).toBe(false);
    const categories = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${String(i)}`, label: `C${String(i)}` }));
    expectWarning(withPlot(chartScene(), { categories: categories(9) }), "plot.categories", /9 categories on a bar plot; up to 8/);
    expectError(withPlot(chartScene(), { categories: categories(17) }), "plot.categories", /17 categories on a bar plot; the limit is 16/);
    const line = (n: number) => withSteps(withPlot(lineScene(), { categories: categories(n), series: [{ id: "total", label: "Total", values: { c0: 1 } }] }), [{}]);
    expect(validateScene(line(20)).ok).toBe(true);
    expectError(line(25), "plot.categories", /25 categories on a line plot; the limit is 24/);
    expectWarning(withPlot(chartScene(), { thresholds: [1, 2, 3].map((v) => ({ id: `s${String(v)}`, label: `s${String(v)}`, value: v * 100 })) }), "plot.thresholds", /3 thresholds/);
    expect(validateScene(withPlot(chartScene(), { thresholds: [1, 2, 3, 4, 5].map((v) => ({ id: `s${String(v)}`, label: `s${String(v)}`, value: v * 100 })) })).ok).toBe(false);
    expectWarning(withPlot(chartScene(), { unit: "seconds" }), "plot.unit", /The unit is 7 characters long; up to 6/);
    expect(validateScene(withPlot(chartScene(), { unit: "x".repeat(13) })).ok).toBe(false);
  });

  it("entries in values per step", () => {
    const scene = withPlot(lineScene(), { categories: Array.from({ length: 24 }, (_, i) => ({ id: `c${String(i)}`, label: `#${String(i)}` })), series: [1, 2, 3].map((n) => ({ id: `s${String(n)}`, label: `S${String(n)}`, values: {} })) });
    const values = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${String((i % 3) + 1)}.c${String(Math.floor(i / 3))}`, i + 1]));
    expectWarning(withSteps(scene, [{ values: values(9) }]), "steps[0].values", /9 entries in "values"; up to 8/);
    expectError(withSteps(scene, [{ values: values(49) }]), "steps[0].values", /49 entries in "values"; the limit is 48/);
  });

  it("three series side by side warn, three stacked do not", () => {
    const three = (scene: Json, values: Json) => withSteps(withPlot(scene, { delta: false, series: ["a", "b", "c"].map((id) => ({ id, label: id, values })) }), [{}, {}, {}, {}]);
    expectWarning(three(chartScene(), { list: 1, item: 2 }), "plot.series", /3 series; up to 2/);
    expectClean(three(stackedScene(), { before: 1, after: 2 }));
  });

  it("the size budget warns with the advice of section 13", () => {
    const categories = Array.from({ length: 12 }, (_, i) => ({ id: `c${String(i)}`, label: `GET /api/v2/orders/${String(i)}/items` }));
    const scene = withSteps(withPlot(chartScene(), { categories, series: [{ id: "old", label: "Before", role: "before", values: {} }, { id: "new", label: "After", role: "after", values: {} }] }), [{}, {}, {}, {}]);
    const warning = expectWarning(scene, "", /label sizes wide/);
    expect(warning.message).toMatch(/under 11 px in a picture of 1280 by 720/);
    expect(warning.hint).toMatch(/"horizontal": true for long or many category labels/);
  });
});
