import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogLocation, loadCatalog, type Catalog, type TemplateDoc } from "../src/catalog.js";
import { ReplayModel } from "../src/model/replay.js";
import { runPipeline } from "../src/pipeline.js";
import type { CheckLog, ValidationLog } from "../src/types.js";
import { readJson } from "../src/util.js";
import { standInValidator } from "../src/validator.js";
import { OBJECTS, OUTLINE_VISUAL, STEPS, ScriptedModel, checkWith, record, sampleContext, sampleRepo, tempDir } from "./helpers.js";

const standIn = await loadCatalog(catalogLocation("stand-in"));
const library = await loadCatalog(catalogLocation("library"));
const sequenceDoc = standIn.templates.get("sequence") as TemplateDoc;
const withoutRefs = (value: unknown): unknown => (Array.isArray(value) ? value.map(withoutRefs) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).filter(([key]) => key !== "ref").map(([key, item]) => [key, withoutRefs(item)])) : value);
const sequenceScene = withoutRefs({ version: 1, id: "main", template: "sequence", ...(sequenceDoc.example?.data ?? {}), steps: sequenceDoc.example?.steps ?? [] }) as Record<string, unknown>;
const flowScene = { version: 1, id: "main", template: "flow", ...OBJECTS, steps: STEPS.steps };
const failOnce = checkWith({ C2: "the main change is not shown" });

function only(catalog: Catalog, names: string[]): Catalog {
  return { ...catalog, templates: new Map(names.map((name) => [name, catalog.templates.get(name) as TemplateDoc])) };
}

const notOffered = library.known.find((name) => !library.templates.has(name));
const offered = [...library.templates.keys()].join(", ");

describe("review 3: an outline that picks a template the catalog does not offer (the first known template the library's catalog does not offer; skipped once it offers every one)", () => {
  it.skipIf(notOffered === undefined)("is asked again and fails in copy mode, where no answer schema holds the model to the catalog", async () => {
    const outside = { ...OUTLINE_VISUAL, template: notOffered };
    const model = new ScriptedModel({ outline: { visuals: [outside], skipped: "" }, "outline/retry": { visuals: [outside], skipped: "" } });
    const result = await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: library, mode: "copy" });
    expect(model.keys()).toEqual(["outline", "outline/retry"]);
    expect(result.ok).toBe(false);
    expect(result.visuals).toEqual([]);
  });

  it.skipIf(notOffered === undefined)("is asked again when one of two visuals is outside the catalog, and goes on with the answer that keeps to it", async () => {
    const second = { ...OUTLINE_VISUAL, id: "rows", template: notOffered };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL, second], skipped: "" },
      "outline/retry": { visuals: [OUTLINE_VISUAL], skipped: "The schema change is left out: no template for it here." },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: library, to: "steps" });
    expect(result.failures).toEqual([]);
    const retry = model.requests.find((request) => request.key === "outline/retry");
    expect(retry?.prompt).toContain(`visuals[1].template "${String(notOffered)}" is not in the catalog. Use one of: ${offered}.`);
    expect(model.keys()).not.toContain("objects/rows");
  });

  it.skipIf(notOffered === undefined)("says why when a recorded run is replayed with a catalog that no longer offers its template", async () => {
    const recorded = await tempDir();
    await record(recorded, "outline", { visuals: [{ ...OUTLINE_VISUAL, template: notOffered }], skipped: "" });
    const result = await runPipeline({ runDir: await tempDir(), model: new ReplayModel(recorded), context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: library });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result.failures)).toContain(`template \\"${String(notOffered)}\\" is not in the catalog`);
  });
});

describe("review 3: a repair or an improvement that switches template", () => {
  it("in the core's form, an improvement to a template that is not offered gets an issue on template and is repaired", async () => {
    const switched = { template: "sequence", data: sequenceDoc.example?.data ?? {}, steps: sequenceDoc.example?.steps ?? [] };
    const back = { template: "flow", data: OBJECTS, steps: STEPS.steps };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "check/main": failOnce,
      "improve/main": { improved: switched, changes: ["told as a sequence"] },
      "improve-repair/main/1": { fixed: { ...back, data: { ...OBJECTS, title: "Reading an order" } }, changes: ["back to the flow"] },
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: only(standIn, ["flow"]), form: "visual" });
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.improveValidation?.rounds[0]?.issues[0]).toMatchObject({ path: "template", message: expect.stringContaining('"sequence" is not offered') });
    const final = await readJson<{ template: string }>(join(runDir, "visuals/main/final.visual.json"));
    expect(final.template).toBe("flow");
  });

  it("keeps the draft when every repair answers with a template that is not offered", async () => {
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": { steps: [...STEPS.steps, { say: "x", focus: ["nope"] }] },
      "repair/main/1": { fixed: sequenceScene, changes: ["a sequence"] },
      "repair/main/2": { fixed: sequenceScene, changes: ["a sequence"] },
      "repair/main/3": { fixed: sequenceScene, changes: ["a sequence"] },
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: only(standIn, ["flow"]), to: "validate" });
    const validation = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(validation.ok).toBe(false);
    const kept = await readJson<{ template: string }>(join(runDir, "visuals/main/validated.scene.json"));
    expect(kept.template).toBe("flow");
  });

  it("does not take an improvement in copy mode that turns the planned flow into another offered template", async () => {
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "check/main": failOnce,
      "improve/main": { improved: sequenceScene, changes: ["told as a sequence"] },
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: standIn, mode: "copy", maxRepairRounds: 0 });
    const valid = standInValidator.validateScene(sequenceScene);
    expect(valid.ok).toBe(true);
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.improveValidation?.refsOk).toBe(true);
    const final = await readJson<{ template: string }>(join(runDir, "visuals/main/final.scene.json"));
    expect(final.template).toBe(flowScene.template);
  });
});
