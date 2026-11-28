import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { measureLimits, sentences } from "../src/limits.js";
import { ReplayModel } from "../src/model/replay.js";
import { ANSWER_ENVELOPE, COPY_INTRO, offeredCatalog, runPipeline } from "../src/pipeline.js";
import { loadCatalog } from "../src/catalog.js";
import { GIVEN_EARLIER } from "../src/stages.js";
import type { CheckLog, Scene, ValidationLog } from "../src/types.js";
import { packageRoot, readJson, writeJson } from "../src/util.js";
import { libraryValidator, standInValidator } from "../src/validator.js";
import { CHECK_FULL, MODEL_POINTS, OBJECTS, OUTLINE_VISUAL, STEPS, ScriptedModel, checkWith, fullAnswers, record, sampleContext, sampleRepo, tempDir } from "./helpers.js";

const outline = { visuals: [OUTLINE_VISUAL], skipped: "" };

describe("limits the kit counts itself", () => {
  it("counts sentences the way a narrator speaks them", () => {
    expect(sentences("One. Two! Three? Four.")).toBe(4);
    expect(sentences("It takes 1.5 s, e.g. on a cold start. Then it is fast.")).toBe(2);
    expect(sentences("no full stop")).toBe(1);
  });

  it("reports what goes over a recommended limit as soft and over a hard limit as hard", () => {
    const scene = {
      template: "flow",
      title: "t",
      nodes: [{ id: "a", kind: "service", label: "x".repeat(30), data: { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7 } }, { id: "b", kind: "service", label: "y".repeat(70) }],
      steps: [{ say: "One. Two. Three. Four.", callout: [{ at: "a", text: "c" }, { at: "a", text: "c" }, { at: "a", text: "c" }, { at: "a", text: "c" }] }],
    };
    const report = measureLimits(scene);
    expect(report.hard.map((issue) => issue.path)).toEqual(["nodes[1].label"]);
    expect(report.soft.map((issue) => issue.path).sort()).toEqual(["nodes[0].data", "nodes[0].label", "steps", "steps[0].callout", "steps[0].say"]);
  });
});

describe("limits in the repair loop and the improvement", () => {
  it("sends broken limits to the repair and keeps the version within them", async () => {
    const long = { ...OBJECTS, nodes: [{ ...OBJECTS.nodes[0], label: "The orders API that reads every order" }, OBJECTS.nodes[1]] };
    const model = new ScriptedModel({
      outline,
      "objects/main": long,
      "steps/main": STEPS,
      "repair/main/1": { fixed: { version: 1, id: "main", template: "flow", ...OBJECTS, steps: STEPS.steps }, changes: ["shortened the API label"] },
      "check/main": CHECK_FULL,
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const repair = model.requests.find((request) => request.key === "repair/main/1");
    expect(repair?.prompt).toContain("## Limits it breaks");
    expect(repair?.prompt).toContain("`nodes[0].label`: The label is 37 characters; up to 28 reads best.");
    const log = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(log.rounds.map((round) => round.breaches.length)).toEqual([1, 0]);
    expect(log.rounds[1]?.changes).toEqual(["shortened the API label"]);
    expect(log.limitsOk).toBe(true);
    expect(result.visuals[0]?.breaches).toEqual([]);
  });

  it("throws away an improvement that breaks more limits than the version before", async () => {
    const model = new ScriptedModel({
      outline,
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "check/main": checkWith({ C3: "a caveat is missing" }),
      "improve/main": { improved: { version: 1, id: "main", template: "flow", ...OBJECTS, steps: [...STEPS.steps.slice(0, 3), { say: `${"The caveats. ".repeat(30)}` }] }, changes: ["pasted the caveats"] },
    });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.outcome).toBe("improvement-invalid");
    expect(check.rejected).toContain("the improvement breaks limits the version before did not");
    expect(check.improveChanges).toEqual(["pasted the caveats"]);
    expect(check.improveValidation?.stopped).toContain("improve-repair/main/1");
    expect((result.visuals[0]?.scene as Scene).steps).toEqual(STEPS.steps);
  });

  it("asks once more when the self-check leaves points out, and keeps the complete answer", async () => {
    const model = new ScriptedModel({ outline, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": { verdicts: [{ point: "T1", verdict: "pass", reason: "ok" }], fixes: [] }, "check/main/retry": CHECK_FULL });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    expect(model.keys()).toEqual(["outline", "objects/main", "steps/main", "check/main", "check/main/retry"]);
    expect(model.requests[4]?.prompt).toContain("It gave no verdict for T2");
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check).toMatchObject({ outcome: "no-fail", complete: true, missing: [] });
    expect(check.verdicts).toHaveLength(MODEL_POINTS.length);
  });
});

describe("replay", () => {
  it("refuses answers recorded in another form", async () => {
    const answers = await tempDir();
    await fullAnswers(answers);
    const recorded = await tempDir();
    await runPipeline({ runDir: recorded, model: new ReplayModel(answers), context: sampleContext(await sampleRepo()), validator: standInValidator });
    const result = await runPipeline({ runDir: await tempDir(), model: new ReplayModel(recorded), context: sampleContext(await sampleRepo()), validator: standInValidator, form: "visual" });
    expect(result.failures[0]?.error).toContain("recorded in the scene form, and this run asks for the visual form");
  });

  it("replays a call that failed as a failure", async () => {
    const answers = await tempDir();
    await record(answers, "outline", { visuals: [OUTLINE_VISUAL], skipped: "" });
    await writeJson(join(answers, "objects__main.json"), { key: "objects/main", answer: { data: null, durationMs: 1 }, error: "claude did not answer objects/main within 1200 s" });
    const result = await runPipeline({ runDir: await tempDir(), model: new ReplayModel(answers), context: sampleContext(await sampleRepo()), validator: standInValidator });
    expect(result.failures[0]?.error).toBe("Recorded as failed: claude did not answer objects/main within 1200 s");
  });
});

describe("a model that knows the work (copy mode)", () => {
  it("leaves the context out of every prompt, introduces the task once, and gives a block only once", async () => {
    const second = { ...OUTLINE_VISUAL, id: "second", title: "The second picture" };
    const model = new ScriptedModel({
      outline: { visuals: [OUTLINE_VISUAL, second], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "check/main": CHECK_FULL,
      "objects/second": OBJECTS,
      "steps/second": STEPS,
      "check/second": CHECK_FULL,
    });
    const context = sampleContext(await sampleRepo());
    const result = await runPipeline({ runDir: await tempDir(), model, context, validator: standInValidator, mode: "copy", concurrency: 3 });
    expect(result.ok).toBe(true);
    const [first, ...rest] = model.requests;
    expect(first?.prompt.startsWith(COPY_INTRO)).toBe(true);
    expect(first?.system).toContain("Facts come from the code");
    for (const request of rest) {
      expect(request.system, request.key).toBe("");
      expect(request.prompt.startsWith(COPY_INTRO), request.key).toBe(false);
    }
    for (const request of model.requests) {
      expect(request.prompt, request.key).not.toContain(context.asked);
      expect(request.prompt, request.key).not.toContain("<context>");
    }
    for (const request of model.requests) expect(request.schema, request.key).toEqual(ANSWER_ENVELOPE);
    expect(model.requests[0]?.prompt).toContain("## The shape of your answer");
    const objectsFirst = model.requests.find((request) => request.key === "objects/main")?.prompt ?? "";
    const objectsSecond = model.requests.find((request) => request.key === "objects/second")?.prompt ?? "";
    expect(objectsFirst).toContain('"$defs"');
    expect(objectsSecond).not.toContain('"$defs"');
    expect(objectsSecond).toContain(GIVEN_EARLIER);
    expect(model.keys()).toEqual(["outline", "objects/main", "steps/main", "check/main", "objects/second", "steps/second", "check/second"]);
    const fresh = new ScriptedModel({ outline, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": CHECK_FULL });
    await runPipeline({ runDir: await tempDir(), model: fresh, context, validator: standInValidator });
    const size = (requests: { prompt: string; system: string }[]) => requests.reduce((sum, request) => sum + request.prompt.length + request.system.length, 0);
    expect(size(model.requests.slice(0, 4))).toBeLessThan(size(fresh.requests));
  });
});

describe("a template the build does not draw", () => {
  it("is not counted as the scene and visual forms disagreeing, and is reported as not mountable by the core", async () => {
    const notDrawn = libraryValidator("library that draws nothing", (input) => ({ ok: true, value: input, warnings: [{ path: "template", message: 'The template "flow" is not drawn by this build of the library yet.' }] }));
    const model = new ScriptedModel({ outline, "objects/main": OBJECTS, "steps/main": STEPS, "check/main": CHECK_FULL });
    const result = await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: notDrawn });
    expect(result.visuals[0]).toMatchObject({ valid: true, formsAgree: true, coreReady: false });
    expect(result.visuals[0]?.coreIssues[0]?.path).toBe("template");
  });
});

describe("answers in copy mode", () => {
  it("unwraps the fixed answer envelope", async () => {
    const wrap = (data: unknown) => ({ answer: data });
    const model = new ScriptedModel({ outline: wrap(outline), "objects/main": wrap(OBJECTS), "steps/main": wrap(STEPS), "check/main": wrap(CHECK_FULL) });
    const result = await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: standInValidator, mode: "copy" });
    expect(result.ok).toBe(true);
    expect(result.visuals[0]?.selfCheck).toBe("no-fail");
  });
});

describe("the templates offered to the outline", () => {
  it("leaves out what the build cannot draw in the core's form, and says so", async () => {
    const catalog = await loadCatalog({ root: join(packageRoot(), "stand-in"), source: "stand-in" });
    const onlyFlow = libraryValidator("flow-only library", (input) =>
      (input as { template?: string }).template === "flow" ? { ok: true, value: input, warnings: [] } : { ok: true, value: input, warnings: [{ path: "template", message: "not drawn by this build" }] },
    );
    const visual = await offeredCatalog(catalog, onlyFlow, "visual");
    expect(visual.note.offered).toEqual(["flow"]);
    expect(visual.note.notDrawn).toEqual(["sequence", "pipeline", "table"]);
    expect(visual.note.lines.join(" ")).toContain("cannot draw them in the core's form: sequence, pipeline, table");
    const scene = await offeredCatalog(catalog, onlyFlow, "scene");
    expect(scene.note.offered).toEqual(["flow", "sequence", "pipeline", "table"]);
  });
});
