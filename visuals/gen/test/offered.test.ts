import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GUIDANCE_SECTIONS, guidanceOf, loadCatalog, splitSections, templateNames, type Catalog, type TemplateDoc } from "../src/catalog.js";
import { measureLimits } from "../src/limits.js";
import { runPipeline } from "../src/pipeline.js";
import { guideSection, offeredOnly, outlineSchema } from "../src/stages.js";
import { KIT_TEMPLATES, limitsText, preparesText, reachedText, sizesText, sourcesText, stepCountsText } from "../src/templates.js";
import type { CheckLog } from "../src/types.js";
import { packageRoot, readJson } from "../src/util.js";
import { standInValidator } from "../src/validator.js";
import { CHECK_FULL, OBJECTS, OUTLINE_VISUAL, STEPS, ScriptedModel, SpyModel, sampleContext, sampleRepo, tempDir } from "./helpers.js";

const standIn = await loadCatalog({ root: join(packageRoot(), "stand-in"), source: "stand-in" });
const flowDoc = standIn.templates.get("flow") as TemplateDoc;

function ownDoc(name: string): TemplateDoc {
  const known = standIn.templates.get(name);
  if (known) return known;
  const guidanceFile = join(packageRoot(), "guidance", `${name}.md`);
  const guidance = splitSections(readFileSync(guidanceFile, "utf8"));
  return { ...flowDoc, name, summary: guidance.Summary ?? "", guidance, guidanceFile };
}

function only(name: string): Catalog {
  return { ...standIn, templates: new Map([[name, ownDoc(name)]]) };
}

function section(prompt: string, heading: string): string {
  const start = prompt.indexOf(`## ${heading}`);
  const end = prompt.indexOf("\n## ", start + 3);
  return prompt.slice(start, end === -1 ? undefined : end);
}

describe("a catalog that offers fewer templates than the kit knows", () => {
  it("knows all twenty templates, whatever the catalog lists", () => {
    expect([...KIT_TEMPLATES].sort()).toEqual(["anatomy", "branch-map", "buckets", "chart", "checklist", "code", "flow", "formula", "graph-walk", "layout", "pipeline", "range", "ruler", "schema", "sequence", "states", "table", "threshold-rails", "timeline", "tree"]);
    expect(standIn.known).toEqual([...KIT_TEMPLATES].sort());
  });

  it.each([...KIT_TEMPLATES])("never names another template in the guidance for a catalog of only %s", (name) => {
    const catalog = only(name);
    const others = standIn.known.filter((item) => item !== name);
    expect(templateNames(guideSection(catalog, "Choosing visuals"), others)).toEqual([]);
    for (const part of ["Objects", "Steps", "Narration"]) expect(templateNames(guideSection(catalog, part, name), others), part).toEqual([]);
    const doc = catalog.templates.get(name) as TemplateDoc;
    expect(doc.guidanceFile).toBe(join(packageRoot(), "guidance", `${name}.md`));
    for (const part of GUIDANCE_SECTIONS.filter((item) => item !== "Summary")) expect(templateNames(guidanceOf(doc, part), others), `guidance/${name}.md, ${part}`).toEqual([]);
    for (const text of [sizesText([name]), limitsText(name), sourcesText([name]), stepCountsText(name), preparesText(name), reachedText(name)]) expect(templateNames(text, others)).toEqual([]);
    expect(guideSection(catalog, "Choosing visuals")).toContain(`\`${name}\``);
  });

  it("keeps the rules of every template in the guidance for the full set", () => {
    const all: Catalog = { ...standIn, templates: new Map(KIT_TEMPLATES.map((name) => [name, ownDoc(name)])) };
    const choosing = guideSection(all, "Choosing visuals");
    for (const name of KIT_TEMPLATES) expect(choosing, name).toContain(`: \`${name}\``);
    expect(guideSection(all, "Steps", "code")).toContain("never a line by its number");
    expect(guideSection(all, "Steps", "flow")).not.toContain("never a line by its number");
    expect(guideSection(all, "Choosing visuals")).toContain("A template without a time axis of its own fits before and after in one visual");
    expect(guideSection(all, "Choosing visuals")).toContain("  - Where a template differs:");
    expect(guideSection(only("flow"), "Choosing visuals")).toContain("A template without a time axis of its own fits before and after in one visual");
    expect(guideSection(only("flow"), "Choosing visuals")).not.toContain("Where a template differs");
  });

  it("shows the outline only the offered template, says the others are not available, and allows no other in the answer", async () => {
    const catalog = only("flow");
    const model = new SpyModel(new ScriptedModel({ outline: { visuals: [OUTLINE_VISUAL], skipped: "" } }));
    await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog, to: "outline" });
    const prompt = model.prompts.get("outline") ?? "";
    const others = standIn.known.filter((item) => item !== "flow");
    const templates = section(prompt, "The templates");
    expect(templates).toContain("- `flow`: Things that send requests");
    expect(templates).toContain("not available here");
    expect(templateNames(templates.slice(templates.indexOf("Only these can be chosen")), others)).toEqual(["buckets", "pipeline", "sequence", "table"]);
    expect(templates).toContain("tell the rest with the templates listed");
    expect(templateNames(section(prompt, "How to cut work into visuals"), others)).toEqual([]);
    expect(templateNames(section(prompt, "Your task"), others)).toEqual([]);
    expect(section(prompt, "Your task")).toContain("twelve nodes for a `flow`");
    const schema = outlineSchema(catalog) as { properties: { visuals: { items: { properties: { template: { enum: string[] } } } } } };
    expect(schema.properties.visuals.items.properties.template.enum).toEqual(["flow"]);
  });

  it("says nothing about other templates when the catalog offers all the kit knows", async () => {
    const all: Catalog = { ...standIn, templates: new Map(KIT_TEMPLATES.map((name) => [name, ownDoc(name)])) };
    const model = new SpyModel(new ScriptedModel({ outline: { visuals: [OUTLINE_VISUAL], skipped: "" } }));
    await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: all, to: "outline" });
    expect(model.prompts.get("outline")).not.toContain("not available here");
  });

  it("asks again when the outline picks a template the catalog does not offer, and fails the stage if it insists", async () => {
    const outside = { ...OUTLINE_VISUAL, template: "sequence" };
    const model = new ScriptedModel({ outline: { visuals: [outside], skipped: "" }, "outline/retry": { visuals: [outside], skipped: "" } });
    const result = await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: only("flow") });
    expect(model.keys()).toEqual(["outline", "outline/retry"]);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result.failures)).toContain('template \\"sequence\\" is not in the catalog');
  });

  it("makes a repair or an improvement that switches to a template not offered an issue the repair loop must fix", async () => {
    const flowOnly = only("flow");
    const issue = offeredOnly({ ok: true, value: {}, warnings: [] }, { template: "sequence" }, flowOnly, "flow");
    expect(issue.ok ? [] : issue.issues[0]).toMatchObject({ path: "template", message: expect.stringContaining('"sequence" is not offered') });
    expect(offeredOnly({ ok: true, value: {}, warnings: [] }, { template: "flow" }, flowOnly, "flow").ok).toBe(true);
    const switched = { version: 1, id: "main", template: "sequence", title: "t", participants: [], messages: [], steps: STEPS.steps };
    const fixed = { version: 1, id: "main", template: "flow", ...OBJECTS, steps: STEPS.steps };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "check/main": { ...CHECK_FULL, verdicts: CHECK_FULL.verdicts.map((verdict, index) => (index === 0 ? { ...verdict, verdict: "fail", reason: "x" } : verdict)) },
      "improve/main": { improved: switched, changes: ["told it as a sequence"] },
      "improve-repair/main/1": { fixed, changes: ["back to the flow"] },
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: flowOnly });
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.improveValidation?.rounds[0]?.issues[0]?.message).toContain('"sequence" is not offered');
    expect(model.keys()).toContain("improve-repair/main/1");
  });
});

describe("what the kit tells the model per template", () => {
  it("names the fields that may prepare hidden objects and how a step shows where the story is", () => {
    expect(preparesText("flow")).toBe("`show`, `hide`, `set` and `mark`");
    expect(preparesText("buckets")).toBe("`show`, `hide`, `set`, `mark`, `holds` and `capacity`");
    expect(reachedText("timeline")).toContain("passed by the now line");
    expect(reachedText("flow")).toBe("in focus, moving, pulsing or called out");
    expect(limitsText("states")).toContain("up to 16 characters");
    expect(sizesText(["flow", "code"])).toBe("twelve nodes for a `flow`, two panes of thirty lines for `code`");
  });

  it("knows the fields, limits, sources and place of the story of the seven newer templates", () => {
    expect(preparesText("graph-walk")).toBe("`show`, `hide`, `set`, `mark`, `write` and `fail`");
    expect(preparesText("anatomy")).toBe("`show`, `hide`, `set`, `mark`, `figures`, `evaluate` and `decide`");
    expect(preparesText("range")).toBe("`show`, `hide`, `set`, `mark` and `drain`");
    expect(preparesText("ruler")).toBe("`show`, `hide`, `set`, `mark` and `place`");
    expect(preparesText("formula")).toBe("`show`, `hide`, `set`, `mark`, `put` and `strike`");
    expect(preparesText("threshold-rails")).toBe(preparesText("branch-map"));
    expect(reachedText("graph-walk")).toContain("reached by the walk");
    expect(reachedText("range")).toContain("under the cursor");
    expect(reachedText("threshold-rails")).toContain("reached by the cursor");
    for (const name of ["anatomy", "ruler", "formula", "branch-map"]) expect(reachedText(name)).toBe("in focus, moving, pulsing or called out");
    expect(limitsText("graph-walk")).toContain("a value and a `weight` up to 10");
    expect(limitsText("range")).toContain("every band at least a hundredth of the axis wide");
    expect(limitsText("branch-map")).toContain("ten commits on one branch");
    expect(sizesText(["graph-walk", "branch-map"])).toBe("sixteen nodes for a `graph-walk`, four branches for a `branch-map`");
    expect(sourcesText(["range", "formula"])).toContain("a measured number, with the part of the context that gives it, for a `range`; a number, with the part of the context that gives it, for a `formula`");
    expect(sourcesText(["branch-map"])).toBe("");
    for (const name of KIT_TEMPLATES) expect(stepCountsText(name)).toBe(name === "flow" ? "at most four packets and three callouts in a step" : "at most three callouts in a step");
  });
});

describe("the limits of the nine templates", () => {
  const soft = (scene: unknown) => measureLimits(scene).soft.map((issue) => issue.message);
  const hard = (scene: unknown) => measureLimits(scene).hard.map((issue) => issue.message);

  it.each([
    ["a states label over 16 characters", { template: "states", states: [{ id: "a", label: "Awaiting the payment" }, { id: "b", label: "B" }, { id: "c", label: "C" }] }, "The label is 20 characters; up to 16"],
    ["a tree label over 20 characters in the tree look", { template: "tree", look: "tree", nodes: [{ id: "a", label: "OrderHistoryContainer" }] }, "The label is 21 characters; up to 20"],
    ["a detail over 48 characters", { template: "checklist", asks: [{ id: "a", label: "A", details: ["x".repeat(49)] }] }, "A detail is 49 characters"],
    ["a unit over 6 characters", { template: "chart", tiles: [{ id: "t", label: "T", value: 1, unit: "seconds" }] }, "The unit is 7 characters"],
    ["a line of code over 80 characters", { template: "code", panes: [{ id: "p", label: "f.ts", lines: ["\t".repeat(2) + "x".repeat(75)] }] }, "A line of code is 83 characters wide"],
    ["a field type over 24 characters", { template: "schema", entities: [{ id: "a", label: "a", fields: [{ id: "f", label: "f", type: "x".repeat(25) }] }, { id: "b", label: "b", fields: [{ id: "g", label: "g" }] }] }, "The type is 25 characters"],
    ["a bucket with nine slots", { template: "buckets", buckets: [{ id: "q", label: "Q", capacity: 9 }, { id: "w", label: "W" }] }, "9 slots of bucket q"],
    ["three modals", { template: "layout", screen: { id: "s", label: "S", children: [1, 2, 3].map((n) => ({ id: `m${n}`, kind: "modal", label: "M" })) } }, "3 modals"],
    ["five spans in one lane", { template: "timeline", unit: "ms", lanes: [{ id: "l", label: "L" }], spans: [0, 1, 2, 3, 4].map((n) => ({ id: `s${n}`, lane: "l", label: "S", start: n, end: n + 1 })) }, "5 spans in lane l"],
    ["two states", { template: "states", states: [{ id: "a", label: "A" }, { id: "b", label: "B" }] }, "2 states; 3 to 8 reads best"],
    ["a span under a hundredth of the axis", { template: "timeline", unit: "ms", lanes: [{ id: "l", label: "L" }], spans: [{ id: "big", lane: "l", label: "B", start: 0, end: 900 }, { id: "tiny", lane: "l", label: "T", start: 900, end: 909 }] }, 'Span "tiny" is shorter than a hundredth of the axis (1000 ms) at step -1'],
    ["a span that times make too short", { template: "timeline", unit: "min", lanes: [{ id: "l", label: "L" }], spans: [{ id: "job", lane: "l", label: "J", start: 0, end: 330 }, { id: "load", lane: "l", label: "L", start: 330, end: 340 }], steps: [{ say: "x", times: { load: { end: 333 } } }] }, 'Span "load" is shorter than a hundredth of the axis (360 min) at step 0'],
  ])("warns about %s", (_what, scene, message) => {
    expect(soft(scene).join("\n")).toContain(message);
  });

  it("treats blocks nested three deep and more than three panes as errors", () => {
    expect(hard({ template: "code", panes: [{ id: "p", label: "f", lines: [{ id: "a", lines: [{ id: "b", lines: [{ id: "c", lines: ["x"] }] }] }] }] }).join()).toContain("nested more than two deep");
    expect(hard({ template: "code", panes: [1, 2, 3, 4].map((n) => ({ id: `p${n}`, label: "f", lines: ["x"] })) }).join()).toContain("4 panes; the limit is 3");
  });
});
