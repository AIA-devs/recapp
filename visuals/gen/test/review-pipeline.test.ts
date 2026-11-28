import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runPipeline } from "../src/pipeline.js";
import { loadRubric } from "../src/rubric.js";
import { writeReport } from "../src/sim/simulate.js";
import type { CheckLog, ValidationLog, WorkContext } from "../src/types.js";
import { readJson } from "../src/util.js";
import { libraryValidator, standInValidator } from "../src/validator.js";
import { CHECK_PASS, OBJECTS, OUTLINE_VISUAL, STEPS, ScriptedModel, sampleContext, sampleRepo, tempDir } from "./helpers.js";

const outline = { visuals: [OUTLINE_VISUAL], skipped: "" };

describe("review: pipeline", () => {
  it("does not record a self-check that judged one point of the rubric as a pass of the whole rubric", async () => {
    const model = new ScriptedModel({ outline, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": CHECK_PASS });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    const modelPoints = (await loadRubric()).filter((point) => point.judgedBy.includes("model"));
    expect(check.verdicts.length).toBe(1);
    expect(check.outcome === "no-fail" && check.verdicts.length < modelPoints.length).toBe(false);
  });

  it("does not record an unusable self-check answer as no-fail", async () => {
    const model = new ScriptedModel({ outline, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": "I could not read the repository." });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.outcome).not.toBe("no-fail");
  });

  it("does not hand back the visuals of an earlier context when the same run folder is reused for new work", async () => {
    const root = await sampleRepo();
    const runDir = await tempDir();
    const first = new ScriptedModel({ outline, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": CHECK_PASS });
    await runPipeline({ runDir, model: first, context: sampleContext(root), validator: standInValidator });
    const other: WorkContext = { ...sampleContext(root), asked: "Now add a cache in front of the orders table." };
    const second = new ScriptedModel({ outline: { visuals: [{ ...OUTLINE_VISUAL, id: "cache" }], skipped: "" }, "objects/cache": OBJECTS, "steps/cache": STEPS, "check/cache": CHECK_PASS });
    const result = await runPipeline({ runDir, model: second, context: other, validator: standInValidator });
    const stored = await readJson<WorkContext>(join(runDir, "context.json"));
    const refused = result.failures.length > 0;
    expect(refused || stored.asked === other.asked).toBe(true);
    expect(refused || result.visuals.map((visual) => visual.id).includes("cache")).toBe(true);
  });

  it("can finish a run in the visual form that was started in the scene form", async () => {
    const root = await sampleRepo();
    const runDir = await tempDir();
    const answers = { outline, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": CHECK_PASS };
    await runPipeline({ runDir, model: new ScriptedModel(answers), context: sampleContext(root), validator: standInValidator, to: "validate" });
    const resumed = await runPipeline({ runDir, model: new ScriptedModel(answers), validator: standInValidator, form: "visual" });
    expect(resumed.failures).toEqual([]);
  });

  it("keeps the changes the model says it made in each repair round, for RUBRIC V2", async () => {
    const titleValidator = libraryValidator("fake library", (input) =>
      (input as { title?: string }).title === "Fixed" ? { ok: true, value: input, warnings: [] } : { ok: false, issues: [{ path: "title", message: "The title must be Fixed." }], warnings: [] },
    );
    const model = new ScriptedModel({
      outline,
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "repair/main/1": { fixed: { ...OBJECTS, version: 1, id: "main", template: "flow", title: "Fixed", steps: STEPS.steps.slice(0, 1) }, changes: ["renamed the title", "dropped three steps"] },
      "check/main": CHECK_PASS,
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: titleValidator });
    const log = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(JSON.stringify(log)).toContain("dropped three steps");
  });

  it("fails the run when a code reference is still broken after the repair rounds", async () => {
    const wrongRef = { ...OBJECTS, nodes: [{ ...OBJECTS.nodes[0], ref: [{ file: "src/missing.ts", symbol: "readOrder" }] }, OBJECTS.nodes[1]] };
    const same = { fixed: { version: 1, id: "main", template: "flow", ...wrongRef, steps: STEPS.steps }, changes: [] };
    const model = new ScriptedModel({ outline, "objects/main": wrongRef, "steps/main": STEPS, "repair/main/1": same, "repair/main/2": same, "repair/main/3": same, "check/main": CHECK_PASS });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    expect(result.visuals[0]).toMatchObject({ valid: true, refsOk: false });
    const report = await writeReport(runDir, null, { validator: "stand-in" });
    expect(report.exitCode).toBe(1);
  });

  it("shows the self-check of one visual the other visuals, so C1 and C4 can be judged across the set", async () => {
    const first = { ...OUTLINE_VISUAL, title: "Orders are read from Postgres", purpose: "Shows the read path." };
    const second = { ...OUTLINE_VISUAL, id: "second", title: "What the second picture shows", purpose: "Shows something else." };
    const model = new ScriptedModel({
      outline: { visuals: [first, second], skipped: "" },
      "objects/main": { ...OBJECTS, title: first.title },
      "steps/main": STEPS,
      "check/main": CHECK_PASS,
      "objects/second": { ...OBJECTS, title: second.title },
      "steps/second": STEPS,
      "check/second": CHECK_PASS,
    });
    await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const prompt = model.requests.find((request) => request.key === "check/second")?.prompt ?? "";
    expect(prompt).toContain(first.title);
  });
});
