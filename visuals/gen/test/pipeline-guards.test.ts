import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ModelAnswer, ModelRequest } from "../src/model/types.js";
import { runPipeline } from "../src/pipeline.js";
import type { CheckLog } from "../src/types.js";
import { readJson } from "../src/util.js";
import { standInValidator } from "../src/validator.js";
import { OBJECTS, OUTLINE_VISUAL, STEPS, ScriptedModel, checkWith, sampleContext, sampleRepo, tempDir } from "./helpers.js";

const outline = { visuals: [OUTLINE_VISUAL], skipped: "" };

class HangingModel extends ScriptedModel {
  override async ask(request: ModelRequest): Promise<ModelAnswer> {
    if (request.key === "objects/main") return new Promise<ModelAnswer>(() => {});
    return super.ask(request);
  }
}

describe("pipeline guards", () => {
  it("fails a model call that does not answer within callTimeoutMs instead of hanging", async () => {
    const model = new HangingModel({ outline, "steps/main": STEPS });
    const runDir = await tempDir();
    const result = await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator, callTimeoutMs: 200 });
    expect(result.ok).toBe(false);
    expect(result.failures.map((failure) => failure.stage)).toContain("objects");
    expect(JSON.stringify(result.failures)).toContain("the model call objects/main did not finish within");
  });

  it("does not record an improvement that changes nothing as improved", async () => {
    const same = { version: 1, id: "main", template: "flow", ...OBJECTS, steps: STEPS.steps };
    const model = new ScriptedModel({
      outline,
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "check/main": checkWith({ C3: "the caveat about retries is missing" }),
      "improve/main": { improved: same, changes: ["added the caveat"] },
    });
    const runDir = await tempDir();
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const check = await readJson<CheckLog>(join(runDir, "visuals/main/check.json"));
    expect(check.outcome).not.toBe("improved");
    expect(check.improved).toBe(false);
    expect(check.rejected).toContain("changed nothing");
  });
});
