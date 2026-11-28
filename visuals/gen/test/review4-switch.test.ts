import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogLocation, loadCatalog, type TemplateDoc } from "../src/catalog.js";
import { runPipeline } from "../src/pipeline.js";
import type { CheckLog, ValidationLog } from "../src/types.js";
import { readJson } from "../src/util.js";
import { standInValidator } from "../src/validator.js";
import { OBJECTS, OUTLINE_VISUAL, STEPS, ScriptedModel, checkWith, sampleContext, sampleRepo, tempDir } from "./helpers.js";

// Review 4: S3 and N4 once more. The stand-in catalog offers flow and sequence, so a switch from
// the planned flow to a valid sequence is one the catalog would accept: only the plan forbids it.

const standIn = await loadCatalog(catalogLocation("stand-in"));
const sequenceDoc = standIn.templates.get("sequence") as TemplateDoc;
const withoutRefs = (value: unknown): unknown => (Array.isArray(value) ? value.map(withoutRefs) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).filter(([key]) => key !== "ref").map(([key, item]) => [key, withoutRefs(item)])) : value);
const sequenceData = withoutRefs(sequenceDoc.example?.data ?? {}) as Record<string, unknown>;
const sequenceSteps = sequenceDoc.example?.steps ?? [];
const sequenceScene = { version: 1, id: "main", template: "sequence", ...sequenceData, steps: sequenceSteps };
const sequenceVisual = { template: "sequence", data: sequenceData, steps: sequenceSteps };
const flowScene = { version: 1, id: "main", template: "flow", ...OBJECTS, steps: STEPS.steps };
const flowVisual = { template: "flow", data: OBJECTS, steps: STEPS.steps };
const failOnce = checkWith({ C2: "the main change is not shown" });
const brokenSteps = { steps: [...STEPS.steps, { say: "One more.", focus: ["nope"] }] };

async function run(answers: Record<string, unknown>, options: { mode: "fresh" | "copy"; form: "scene" | "visual" }): Promise<{ runDir: string; model: ScriptedModel }> {
  const model = new ScriptedModel({ outline: { visuals: [OUTLINE_VISUAL], skipped: "" }, "objects/main": OBJECTS, ...answers });
  const runDir = await tempDir();
  await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, catalog: standIn, ...options });
  return { runDir, model };
}

const final = async (runDir: string, form: "scene" | "visual"): Promise<{ template: string }> => readJson<{ template: string }>(join(runDir, `visuals/main/final.${form}.json`));

describe("review 4: the switch it rules out is one the catalog allows", () => {
  it("a sequence of the example is valid by the stand-in, so only the plan can refuse it", () => {
    expect(standInValidator.validateScene(sequenceScene).ok).toBe(true);
    expect(standInValidator.validateVisual(sequenceVisual).ok).toBe(true);
  });
});

describe.each([
  { mode: "fresh" as const, form: "scene" as const, switched: sequenceScene, back: { ...flowScene, title: "Reading an order" } },
  { mode: "copy" as const, form: "scene" as const, switched: sequenceScene, back: { ...flowScene, title: "Reading an order" } },
  { mode: "fresh" as const, form: "visual" as const, switched: sequenceVisual, back: { ...flowVisual, data: { ...OBJECTS, title: "Reading an order" } } },
  { mode: "copy" as const, form: "visual" as const, switched: sequenceVisual, back: { ...flowVisual, data: { ...OBJECTS, title: "Reading an order" } } },
])("review 4: $mode mode, $form form", ({ mode, form, switched, back }) => {
  it("an improvement that stays a valid sequence through every repair round is thrown away, and the flow is kept", async () => {
    const { runDir, model } = await run(
      {
        "steps/main": STEPS,
        "check/main": failOnce,
        "improve/main": { improved: switched, changes: ["told as a sequence"] },
        "improve-repair/main/1": { fixed: switched, changes: ["still a sequence"] },
        "improve-repair/main/2": { fixed: switched, changes: ["still a sequence"] },
        "improve-repair/main/3": { fixed: switched, changes: ["still a sequence"] },
      },
      { mode, form },
    );
    expect(model.keys()).toContain("improve-repair/main/3");
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.improved).toBe(false);
    expect(check.outcome).toBe("improvement-invalid");
    for (const round of check.improveValidation?.rounds ?? []) expect(round.issues[0], round.file).toMatchObject({ path: "template", message: expect.stringContaining("not the template of the plan"), hint: expect.stringContaining('"flow"') });
    expect((await final(runDir, form)).template).toBe("flow");
  });

  it("an improvement whose repair brings it back to the planned flow is taken", async () => {
    const { runDir } = await run(
      {
        "steps/main": STEPS,
        "check/main": failOnce,
        "improve/main": { improved: switched, changes: ["told as a sequence"] },
        "improve-repair/main/1": { fixed: back, changes: ["back to the flow"] },
      },
      { mode, form },
    );
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.improved).toBe(true);
    expect((await final(runDir, form)).template).toBe("flow");
  });

  it("a repair of an invalid draft that answers a valid sequence every round keeps the flow draft, invalid", async () => {
    const { runDir } = await run(
      {
        "steps/main": brokenSteps,
        "repair/main/1": { fixed: switched, changes: ["a sequence"] },
        "repair/main/2": { fixed: switched, changes: ["a sequence"] },
        "repair/main/3": { fixed: switched, changes: ["a sequence"] },
      },
      { mode, form },
    );
    const validation = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(validation.ok).toBe(false);
    expect(validation.final).toContain("draft");
    expect((await readJson<{ template: string }>(join(runDir, `visuals/main/validated.${form}.json`))).template).toBe("flow");
    expect((await final(runDir, form)).template).toBe("flow");
  });

  it("a repair that switches, then a repair that comes back, ends valid in the flow", async () => {
    const { runDir } = await run(
      {
        "steps/main": brokenSteps,
        "repair/main/1": { fixed: switched, changes: ["a sequence"] },
        "repair/main/2": { fixed: back, changes: ["back to the flow"] },
        "check/main": checkWith(),
      },
      { mode, form },
    );
    const validation = await readJson<ValidationLog>(join(runDir, "visuals/main/validation.json"));
    expect(validation.ok).toBe(true);
    expect(validation.rounds[1]?.issues[0]).toMatchObject({ path: "template" });
    expect((await final(runDir, form)).template).toBe("flow");
  });
});
