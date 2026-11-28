import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runPipeline } from "../src/pipeline.js";
import { GIVEN_EARLIER } from "../src/stages.js";
import type { CheckLog, Scene, ValidationLog, WorkContext } from "../src/types.js";
import { readJson } from "../src/util.js";
import { standInValidator } from "../src/validator.js";
import { CHECK_FULL, OBJECTS, OUTLINE_VISUAL, STEPS, ScriptedModel, checkWith, sampleContext, sampleRepo, tempDir } from "./helpers.js";

const outline = { visuals: [OUTLINE_VISUAL], skipped: "" };
const answers = { outline, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": CHECK_FULL };
const scene = (patch: Record<string, unknown> = {}, steps: unknown[] = STEPS.steps) => ({ version: 1, id: "main", template: "flow", ...OBJECTS, ...patch, steps });

describe("review 2: the same work in the same run folder (F1)", () => {
  it("resumes when the context differs only in key order", async () => {
    const root = await sampleRepo();
    const runDir = await tempDir();
    const context = sampleContext(root);
    await runPipeline({ runDir, model: new ScriptedModel(answers), context, validator: standInValidator, to: "outline" });
    const reordered = Object.fromEntries(Object.entries(context).reverse()) as unknown as WorkContext;
    const result = await runPipeline({ runDir, model: new ScriptedModel(answers), context: reordered, validator: standInValidator });
    expect(result.failures).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it("resumes when the report differs only in line endings and runs of spaces", async () => {
    const root = await sampleRepo();
    const runDir = await tempDir();
    const context: WorkContext = { ...sampleContext(root), done: "The API now reads orders.\nIt uses Postgres." };
    await runPipeline({ runDir, model: new ScriptedModel(answers), context, validator: standInValidator, to: "outline" });
    const same: WorkContext = { ...context, done: "The API now reads  orders.\r\nIt uses Postgres.\n" };
    const result = await runPipeline({ runDir, model: new ScriptedModel(answers), context: same, validator: standInValidator });
    expect(result.failures).toEqual([]);
  });
});

describe("review 2: an improvement that trades one limit for another (F3)", () => {
  it("does not keep an improvement that fixes one breach and adds a new one", async () => {
    const longLabel = { ...OBJECTS, nodes: [{ ...OBJECTS.nodes[0], label: "The orders API of the shop" + "!!!!" }, OBJECTS.nodes[1]] };
    const model = new ScriptedModel({
      outline,
      "objects/main": longLabel,
      "steps/main": STEPS,
      "check/main": checkWith({ C3: "the caveat about retries is missing" }),
      "improve/main": {
        improved: scene({}, [...STEPS.steps.slice(0, 3), { say: "It retries. It waits. It gives up. Then the caller sees an error." }]),
        changes: ["shortened the API label", "added the caveat to the last step"],
      },
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, maxRepairRounds: 0 });
    const validation = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(validation.rounds[0]?.breaches.map((issue) => issue.path)).toEqual(["nodes[0].label"]);
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    const kept = check.improveValidation?.rounds.at(-1)?.breaches.map((issue) => issue.path);
    expect(kept).toEqual(["steps[3].say"]);
    expect(check.outcome).toBe("improvement-invalid");
  });
});

describe("review 2: copy mode with an answer that ignores the shape it was given (F14)", () => {
  it("does not silently keep the unrepaired visual when the repair answer is the scene itself instead of { fixed, changes }", async () => {
    const longLabel = { ...OBJECTS, nodes: [{ ...OBJECTS.nodes[0], label: "The orders API of the shop!!!!" }, OBJECTS.nodes[1]] };
    const repaired = scene({ title: "Repaired" });
    const model = new ScriptedModel({
      outline: { answer: outline },
      "objects/main": { answer: longLabel },
      "steps/main": { answer: STEPS },
      "repair/main/1": { answer: repaired },
      "check/main": { answer: CHECK_FULL },
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, mode: "copy", maxRepairRounds: 1 });
    const validated = await readJson<Scene>(join(runDir, "visuals/main/validated.scene.json"));
    const log = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    const used = validated.title === "Repaired";
    const said = /could not be used|not in the shape|unusable|no "fixed"|without "fixed"/i.test(JSON.stringify(log));
    expect(used || said).toBe(true);
  });

  it("does not record an improvement as made when the answer has no improved visual", async () => {
    const model = new ScriptedModel({
      outline: { answer: outline },
      "objects/main": { answer: OBJECTS },
      "steps/main": { answer: STEPS },
      "check/main": { answer: checkWith({ C3: "the caveat about retries is missing" }) },
      "improve/main": { answer: scene({ title: "Improved" }) },
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, mode: "copy" });
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    const final = await readJson<Scene>(join(runDir, "visuals/main/final.scene.json"));
    expect(final.title === "Improved" || check.outcome !== "improved").toBe(true);
  });
});

describe("review 2: copy mode when the conversation does not hold what the prompt says it holds", () => {
  it("gives the steps stage the plan and the objects when the run is resumed with a new conversation", async () => {
    const root = await sampleRepo();
    const runDir = await tempDir();
    const context = sampleContext(root);
    await runPipeline({ runDir, model: new ScriptedModel({ outline, "objects/main": OBJECTS }), context, validator: standInValidator, mode: "copy", to: "objects" });
    const fresh = new ScriptedModel({ "steps/main": STEPS, "check/main": CHECK_FULL });
    const result = await runPipeline({ runDir, model: fresh, context, validator: standInValidator, mode: "copy" });
    expect(result.failures).toEqual([]);
    const steps = fresh.requests.find((request) => request.key === "steps/main")?.prompt ?? "";
    expect(steps).toContain(OUTLINE_VISUAL.beats[0]);
    expect(steps).toContain('"kind": "database"');
  });

  it("sends a block again when the call that carried it failed", async () => {
    const second = { ...OUTLINE_VISUAL, id: "second", title: "The second picture" };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL, second], skipped: "" },
      "objects/second": OBJECTS,
      "steps/second": STEPS,
      "check/second": CHECK_FULL,
    });
    await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: standInValidator, mode: "copy" });
    expect(model.keys()).toContain("objects/main");
    const objectsSecond = model.requests.find((request) => request.key === "objects/second")?.prompt ?? "";
    expect(objectsSecond).not.toContain(GIVEN_EARLIER);
  });
});
