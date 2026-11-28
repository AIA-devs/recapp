import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ReplayModel } from "../src/model/replay.js";
import { runPipeline, runStage } from "../src/pipeline.js";
import type { Manifest } from "../src/run.js";
import { standInValidator, libraryValidator } from "../src/validator.js";
import type { CheckLog, Scene, ValidationLog, Visual } from "../src/types.js";
import { readJson } from "../src/util.js";
import { CHECK_FULL, OBJECTS, checkWith, OUTLINE_VISUAL, STEPS, ScriptedModel, SpyModel, fullAnswers, record, sampleContext, sampleRepo, tempDir } from "./helpers.js";

const fixedTitle = (input: unknown): boolean => {
  const record = input as Record<string, unknown>;
  const title = record.title ?? (record.data as Record<string, unknown> | undefined)?.title;
  return title === "Fixed";
};

const titleValidator = libraryValidator("fake library", (input) =>
  fixedTitle(input) ? { ok: true, value: input, warnings: [] } : { ok: false, issues: [{ path: "title", message: "The title must be Fixed.", hint: 'Set title to "Fixed".' }], warnings: [] },
);

describe("pipeline", () => {
  it("runs the stages in order and saves every result in the run folder", async () => {
    const answers = await tempDir();
    await fullAnswers(answers);
    const root = await sampleRepo();
    const runDir = await tempDir();
    const model = new SpyModel(new ReplayModel(answers));
    const result = await runPipeline({ runDir, model, context: sampleContext(root), validator: standInValidator });
    expect(result.failures).toEqual([]);
    expect(model.keys).toEqual(["outline", "objects/main", "steps/main", "check/main"]);
    expect(result.ran).toEqual(["context", "outline", "objects/main", "steps/main", "validate/main", "check/main"]);
    for (const file of [
      "run.json",
      "context.json",
      "context.md",
      "outline.json",
      "visuals/main/objects.json",
      "visuals/main/steps.json",
      "visuals/main/draft.scene.json",
      "visuals/main/validation.json",
      "visuals/main/validated.scene.json",
      "visuals/main/refs.json",
      "visuals/main/check.json",
      "visuals/main/final.scene.json",
      "visuals/main/final.visual.json",
      "visuals/main/final.refs.json",
      "model/outline.json",
      "model/objects__main.json",
      "result.json",
    ]) {
      expect(existsSync(join(runDir, file)), file).toBe(true);
    }
    const manifest = await readJson<Manifest>(join(runDir, "run.json"));
    expect(manifest.stages.context?.status).toBe("done");
    expect(manifest.stages.outline?.status).toBe("done");
    expect(Object.values(manifest.visuals.main ?? {}).map((record) => record?.status)).toEqual(["done", "done", "done", "done"]);
    expect(manifest.calls.map((call) => call.key)).toEqual(["outline", "objects/main", "steps/main", "check/main"]);
    const scene = await readJson<Scene>(join(runDir, "visuals/main/final.scene.json"));
    expect(scene).toMatchObject({ version: 1, id: "main", template: "flow", title: OBJECTS.title, steps: STEPS.steps });
    expect(Object.keys(scene).at(-1)).toBe("steps");
    const visual = await readJson<Visual>(join(runDir, "visuals/main/final.visual.json"));
    expect(visual.template).toBe("flow");
    expect(visual.data.nodes).toEqual(OBJECTS.nodes);
    expect(visual.data).not.toHaveProperty("id");
    expect(result.visuals[0]).toMatchObject({ id: "main", valid: true, refsOk: true, repairRounds: 0, formsAgree: true });
    expect(result.ok).toBe(true);
    const prompt = await readJson<{ prompt: string; system: string }>(join(runDir, "model/objects__main.json"));
    expect(prompt.prompt).toContain("Make the API read orders.");
    expect(prompt.system).toContain("Facts come from the code");
  });

  it("gives the model the repository as its working directory", async () => {
    const root = await sampleRepo();
    const model = new ScriptedModel({ outline: { visuals: [OUTLINE_VISUAL], skipped: "" }, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": CHECK_FULL });
    await runPipeline({ runDir: await tempDir(), model, context: sampleContext(root), validator: standInValidator });
    expect(model.requests.every((request) => request.cwd === root)).toBe(true);
  });

  it("resumes a run where it stopped and does not ask again for what is saved", async () => {
    const answers = await tempDir();
    await fullAnswers(answers);
    const root = await sampleRepo();
    const runDir = await tempDir();
    const first = new SpyModel(new ReplayModel(answers));
    const partial = await runPipeline({ runDir, model: first, context: sampleContext(root), validator: standInValidator, to: "steps" });
    expect(first.keys).toEqual(["outline", "objects/main", "steps/main"]);
    expect(partial.visuals[0]?.valid).toBe(false);
    expect(existsSync(join(runDir, "visuals/main/validation.json"))).toBe(false);
    const second = new SpyModel(new ReplayModel(answers));
    const resumed = await runPipeline({ runDir, model: second, validator: standInValidator });
    expect(second.keys).toEqual(["check/main"]);
    expect(resumed.ran).toEqual(["validate/main", "check/main"]);
    expect(resumed.ok).toBe(true);
    const third = new SpyModel(new ReplayModel(answers));
    await runPipeline({ runDir, model: third, validator: standInValidator });
    expect(third.keys).toEqual([]);
  });

  it("redoes the run from a named stage", async () => {
    const answers = await tempDir();
    await fullAnswers(answers);
    const runDir = await tempDir();
    await runPipeline({ runDir, model: new ReplayModel(answers), context: sampleContext(await sampleRepo()), validator: standInValidator });
    const again = new SpyModel(new ReplayModel(answers));
    const result = await runPipeline({ runDir, model: again, validator: standInValidator, from: "steps" });
    expect(again.keys).toEqual(["steps/main", "check/main"]);
    expect(result.ran).toEqual(["steps/main", "validate/main", "check/main"]);
  });

  it("runs one stage alone from the saved output and clears what later stages wrote", async () => {
    const answers = await tempDir();
    await fullAnswers(answers);
    const runDir = await tempDir();
    await runPipeline({ runDir, model: new ReplayModel(answers), context: sampleContext(await sampleRepo()), validator: standInValidator });
    const alone = new SpyModel(new ReplayModel(answers));
    const result = await runStage("steps", { runDir, model: alone, validator: standInValidator, visual: "main" });
    expect(alone.keys).toEqual(["steps/main"]);
    expect(result.ran).toEqual(["steps/main"]);
    expect(existsSync(join(runDir, "visuals/main/steps.json"))).toBe(true);
    expect(existsSync(join(runDir, "visuals/main/validation.json"))).toBe(false);
    expect(existsSync(join(runDir, "visuals/main/final.scene.json"))).toBe(false);
    const manifest = await readJson<Manifest>(join(runDir, "run.json"));
    expect(manifest.visuals.main?.validate).toBeUndefined();
    expect(manifest.visuals.main?.check).toBeUndefined();
    const validate = await runStage("validate", { runDir, model: alone, validator: standInValidator });
    expect(validate.ran).toEqual(["validate/main"]);
    expect(existsSync(join(runDir, "visuals/main/validated.scene.json"))).toBe(true);
    expect(existsSync(join(runDir, "visuals/main/final.scene.json"))).toBe(false);
  });

  it("fails a stage run alone when the stage before it has not written its output", async () => {
    const runDir = await tempDir();
    const model = new ScriptedModel({ outline: { visuals: [OUTLINE_VISUAL], skipped: "" } });
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, to: "outline" });
    const result = await runStage("steps", { runDir, model, validator: standInValidator });
    expect(result.failures).toHaveLength(1);
    expect(result.failures[0]?.error).toContain("visuals/main/objects.json");
    expect(model.keys()).toEqual(["outline"]);
  });

  it("repairs from the validator's issues and records every round", async () => {
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "repair/main/1": { fixed: { ...OBJECTS, version: 1, id: "main", template: "flow", title: "Fixed", steps: STEPS.steps }, changes: ["title"] },
      "check/main": CHECK_FULL,
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: titleValidator });
    expect(model.keys()).toEqual(["outline", "objects/main", "steps/main", "repair/main/1", "check/main"]);
    const repair = model.requests.find((request) => request.key === "repair/main/1");
    expect(repair?.prompt).toContain("`title`: The title must be Fixed. Hint: Set title to \"Fixed\".");
    expect(repair?.stage).toBe("validate");
    const log = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(log.rounds.map((round) => round.ok)).toEqual([false, true]);
    expect(log.rounds.map((round) => round.file)).toEqual(["visuals/main/draft.scene.json", "visuals/main/repair-1.scene.json"]);
    expect(log.validator).toBe("fake library");
    expect(result.visuals[0]).toMatchObject({ valid: true, repairRounds: 1 });
  });

  it("stops after three repair rounds and reports the visual as invalid", async () => {
    const broken = { fixed: { ...OBJECTS, version: 1, id: "main", template: "flow", title: "Still wrong", steps: STEPS.steps }, changes: [] };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "repair/main/1": broken,
      "repair/main/2": broken,
      "repair/main/3": broken,
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: titleValidator });
    expect(model.keys()).toEqual(["outline", "objects/main", "steps/main", "repair/main/1", "repair/main/2", "repair/main/3"]);
    const log = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(log.rounds).toHaveLength(4);
    expect(log.ok).toBe(false);
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.outcome).toBe("skipped");
    expect(result.ok).toBe(false);
    expect(result.visuals[0]).toMatchObject({ valid: false, repairRounds: 3 });
    expect(result.visuals[0]?.issues[0]?.message).toBe("The title must be Fixed.");
  });

  it("keeps the best round when a repair makes the visual worse", async () => {
    const wrongRef = { ...OBJECTS, nodes: [{ ...OBJECTS.nodes[0], ref: [{ file: "src/missing.ts" }] }, OBJECTS.nodes[1]] };
    const worse = { fixed: { version: 1, id: "main", template: "flow", ...OBJECTS, nodes: [{ id: "api", kind: "disk", label: "API" }], steps: STEPS.steps }, changes: [] };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": wrongRef,
      "steps/main": STEPS,
      "repair/main/1": worse,
      "repair/main/2": worse,
      "repair/main/3": worse,
      "check/main": CHECK_FULL,
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const log = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(log.rounds.map((round) => round.ok)).toEqual([true, false, false, false]);
    expect(log.final).toBe("visuals/main/draft.scene.json");
    expect(log.ok).toBe(true);
    expect(log.refsOk).toBe(false);
    expect(result.visuals[0]).toMatchObject({ valid: true, refsOk: false });
    const scene = await readJson<Scene>(join(runDir, "visuals/main/final.scene.json"));
    expect((scene.nodes as { kind: string }[])[0]?.kind).toBe("service");
  });

  it("sends broken code references to the repair and checks them again", async () => {
    const wrongRef = { ...OBJECTS, nodes: [{ ...OBJECTS.nodes[0], ref: [{ file: "src/missing.ts", symbol: "readOrder" }] }, OBJECTS.nodes[1]] };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": wrongRef,
      "steps/main": STEPS,
      "repair/main/1": { fixed: { version: 1, id: "main", template: "flow", ...OBJECTS, steps: STEPS.steps }, changes: ["ref"] },
      "check/main": CHECK_FULL,
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const repair = model.requests.find((request) => request.key === "repair/main/1");
    expect(repair?.prompt).toContain("`nodes[0].ref[0]`: The file \"src/missing.ts\" does not exist");
    const log = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(log.rounds[0]?.ok).toBe(true);
    expect(log.rounds[0]?.refIssues).toHaveLength(1);
    expect(log.rounds[1]?.refIssues).toHaveLength(0);
    expect(result.visuals[0]).toMatchObject({ valid: true, refsOk: true, repairRounds: 1 });
  });

  it("applies one improvement after a failed self-check when it stays valid", async () => {
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": { ...OBJECTS, title: "Fixed" },
      "steps/main": STEPS,
      "check/main": { ...checkWith({ S4: "steps[0] names a colour" }), fixes: ["reword steps[0].say"] },
      "improve/main": { improved: { version: 1, id: "main", template: "flow", ...OBJECTS, title: "Fixed", steps: [{ say: "Better." }, ...STEPS.steps.slice(1)] }, changes: ["say"] },
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: titleValidator });
    expect(model.keys()).toEqual(["outline", "objects/main", "steps/main", "check/main", "improve/main"]);
    const improve = model.requests.find((request) => request.key === "improve/main");
    expect(improve?.prompt).toContain("- S4: steps[0] names a colour");
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.outcome).toBe("improved");
    expect(result.visuals[0]?.improved).toBe(true);
    expect((result.visuals[0]?.scene?.steps[0] as { say: string }).say).toBe("Better.");
  });

  it("keeps the earlier visual when the improvement is still invalid after repair", async () => {
    const invalid = { version: 1, id: "main", template: "flow", ...OBJECTS, title: "Broken", steps: STEPS.steps };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": { ...OBJECTS, title: "Fixed" },
      "steps/main": STEPS,
      "check/main": checkWith({ S1: "two ideas" }),
      "improve/main": { improved: invalid, changes: [] },
      "improve-repair/main/1": { fixed: invalid, changes: [] },
      "improve-repair/main/2": { fixed: invalid, changes: [] },
      "improve-repair/main/3": { fixed: invalid, changes: [] },
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: titleValidator });
    expect(model.keys().filter((key) => key.startsWith("improve-repair"))).toHaveLength(3);
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.outcome).toBe("improvement-invalid");
    expect(check.improveValidation?.rounds).toHaveLength(4);
    expect(result.visuals[0]).toMatchObject({ valid: true, improved: false, title: OUTLINE_VISUAL.title });
    expect((result.visuals[0]?.scene as Scene).title).toBe("Fixed");
  });

  it("works in the visual form and validates with validateVisual", async () => {
    const seen: string[] = [];
    const validator = libraryValidator(
      "fake library",
      (input) => {
        seen.push("scene");
        return fixedTitle(input) ? { ok: true, value: input, warnings: [] } : { ok: false, issues: [{ path: "title", message: "bad" }], warnings: [] };
      },
      (input) => {
        seen.push("visual");
        return fixedTitle(input) ? { ok: true, value: input, warnings: [] } : { ok: false, issues: [{ path: "data.title", message: "The title must be Fixed." }], warnings: [] };
      },
    );
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "repair/main/1": { fixed: { template: "flow", data: { ...OBJECTS, title: "Fixed" }, steps: STEPS.steps }, changes: [] },
      "check/main": CHECK_FULL,
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator, form: "visual" });
    expect(existsSync(join(runDir, "visuals/main/draft.visual.json"))).toBe(true);
    const draft = await readJson<Visual>(join(runDir, "visuals/main/draft.visual.json"));
    expect(Object.keys(draft)).toEqual(["template", "data", "steps"]);
    const repair = model.requests.find((request) => request.key === "repair/main/1");
    expect(repair?.prompt).toContain("`data.title`: The title must be Fixed.");
    expect(repair?.prompt).toContain("visual (the core's form");
    expect(seen.slice(0, 2)).toEqual(["visual", "visual"]);
    expect(result.visuals[0]).toMatchObject({ valid: true, formsAgree: true, repairRounds: 1 });
    const scene = await readJson<Scene>(join(runDir, "visuals/main/final.scene.json"));
    expect(scene).toMatchObject({ id: "main", template: "flow", title: "Fixed" });
  });

  it("clears the old visuals when the outline is made again", async () => {
    const answers = await tempDir();
    await fullAnswers(answers);
    const runDir = await tempDir();
    await runPipeline({ runDir, model: new ReplayModel(answers), context: sampleContext(await sampleRepo()), validator: standInValidator });
    const other = await tempDir();
    await record(other, "outline", { visuals: [{ ...OUTLINE_VISUAL, id: "other" }], skipped: "" });
    await record(other, "objects/other", OBJECTS);
    await record(other, "steps/other", STEPS);
    await record(other, "check/other", CHECK_FULL);
    const result = await runPipeline({ runDir, model: new ReplayModel(other), validator: standInValidator, from: "outline" });
    expect(result.visuals.map((visual) => visual.id)).toEqual(["other"]);
    expect(existsSync(join(runDir, "visuals/main"))).toBe(false);
    const manifest = await readJson<Manifest>(join(runDir, "run.json"));
    expect(Object.keys(manifest.visuals)).toEqual(["other"]);
  });

  it("asks again once when the outline cannot be used, and fails the stage when it still cannot", async () => {
    const model = new ScriptedModel({
      outline: { visuals: [{ ...OUTLINE_VISUAL, template: "pie" }], skipped: "" },
      "outline/retry": { visuals: [{ ...OUTLINE_VISUAL, id: "Bad Id" }], skipped: "" },
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    expect(model.keys()).toEqual(["outline", "outline/retry"]);
    expect(model.requests[1]?.prompt).toContain('template "pie" is not in the catalog');
    expect(result.failures[0]?.stage).toBe("outline");
    expect(result.failures[0]?.error).toContain("Bad Id");
    const manifest = await readJson<Manifest>(join(runDir, "run.json"));
    expect(manifest.stages.outline?.status).toBe("failed");
    expect(manifest.calls).toHaveLength(2);
  });

  it("names the missing recorded answer when replaying", async () => {
    const answers = await tempDir();
    await record(answers, "outline", { visuals: [OUTLINE_VISUAL], skipped: "" });
    const result = await runPipeline({ runDir: await tempDir(), model: new ReplayModel(answers), context: sampleContext(await sampleRepo()), validator: standInValidator });
    expect(result.failures[0]).toMatchObject({ stage: "objects", visual: "main" });
    expect(result.failures[0]?.error).toContain('No recorded answer for "objects/main"');
  });

  it("replays a finished run from its own run folder", async () => {
    const answers = await tempDir();
    await fullAnswers(answers);
    const first = await tempDir();
    await runPipeline({ runDir: first, model: new ReplayModel(answers), context: sampleContext(await sampleRepo()), validator: standInValidator });
    const second = await tempDir();
    const replay = new SpyModel(new ReplayModel(first));
    const result = await runPipeline({ runDir: second, model: replay, context: sampleContext(await sampleRepo()), validator: standInValidator });
    expect(replay.keys).toEqual(["outline", "objects/main", "steps/main", "check/main"]);
    expect(result.ok).toBe(true);
  });
});
