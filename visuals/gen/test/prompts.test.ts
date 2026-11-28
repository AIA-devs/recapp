import { describe, expect, it } from "vitest";
import { PROMPT_NAMES, fill, loadPrompt, placeholders } from "../src/prompts.js";
import { runPipeline } from "../src/pipeline.js";
import { loadRubric, parseRubric, rubricForModel } from "../src/rubric.js";
import { libraryValidator } from "../src/validator.js";
import { OBJECTS, OUTLINE_VISUAL, STEPS, ScriptedModel, checkWith, sampleContext, sampleRepo, tempDir } from "./helpers.js";

describe("prompts", () => {
  it("fills every placeholder and refuses to send a prompt with one missing", () => {
    expect(fill("a {{x}} b {{y}}", { x: "1", y: "{{z}}" })).toBe("a 1 b {{z}}");
    expect(() => fill("a {{x}}", {})).toThrow("Prompt values missing: x");
    expect(placeholders("{{a}} {{b}} {{a}}")).toEqual(["a", "b"]);
  });

  it("leaves no placeholder unfilled in any prompt the pipeline sends", async () => {
    let calls = 0;
    const validator = libraryValidator("fails once", (input) => (calls++ < 1 ? { ok: false, issues: [{ path: "title", message: "bad" }], warnings: [] } : { ok: true, value: input, warnings: [] }));
    const scene = { version: 1, id: "main", template: "flow", ...OBJECTS, steps: STEPS.steps };
    const model = new ScriptedModel({
      outline: { visuals: [{ ...OUTLINE_VISUAL, template: "nope" }], skipped: "" },
      "outline/retry": { visuals: [OUTLINE_VISUAL], skipped: "" },
      "objects/main": OBJECTS,
      "steps/main": STEPS,
      "repair/main/1": { fixed: scene, changes: [] },
      "check/main": checkWith({ S1: "two ideas" }),
      "improve/main": { improved: scene, changes: [] },
    });
    await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator });
    const stages = new Set(model.requests.map((request) => request.key.split("/")[0]));
    expect([...stages]).toEqual(["outline", "objects", "steps", "repair", "check", "improve"]);
    for (const request of model.requests) {
      expect(request.prompt, request.key).not.toMatch(/\{\{\w+\}\}/);
      expect(request.system).toContain("Facts come from the code");
    }
    const steps = model.requests.find((request) => request.key === "steps/main");
    expect(steps?.prompt).toContain("- edge `api->db`: SELECT");
    const objects = model.requests.find((request) => request.key === "objects/main");
    expect(objects?.prompt).toContain('"$defs"');
    expect(objects?.prompt).toContain("Which nodes the viewer can enter.");
    expect(objects?.prompt).toContain("a changed node with nothing to show inside gets no `inside` either");
    expect(objects?.schema).toMatchObject({ required: ["title", "nodes"] });
    expect(steps?.schema).toMatchObject({ required: ["steps"] });
    const check = model.requests.find((request) => request.key === "check/main");
    expect(check?.prompt).toContain("What the plan of all visuals leaves out");
  });

  it("has every prompt file, and no prompt mentions a colour as something to say", async () => {
    for (const name of PROMPT_NAMES) {
      const text = await loadPrompt(name);
      expect(text.length, name).toBeGreaterThan(200);
      expect(text, name).not.toMatch(/marked in (green|red|pink)/i);
    }
  });
});

describe("rubric", () => {
  it("parses every point with its check, its fail condition and who judges it", async () => {
    const points = await loadRubric();
    expect(points.map((point) => point.id)).toEqual(["T1", "T2", "T3", "T4", "T5", "C1", "C2", "C3", "C4", "F1", "F2", "S1", "S2", "S3", "S4", "S5", "S6", "R1", "R2", "R3", "R4", "V1", "V2", "V3"]);
    for (const point of points) {
      expect(point.check.length, point.id).toBeGreaterThan(20);
      expect(point.fail.length, point.id).toBeGreaterThan(20);
      expect(point.judgedBy.length, point.id).toBeGreaterThan(0);
    }
    const forModel = rubricForModel(points);
    expect(forModel).toContain("T1. Every object exists in the code");
    expect(forModel).not.toContain("R1.");
    expect(forModel).not.toContain("V3.");
  });

  it("reads a continued line into the field it belongs to", () => {
    const [point] = parseRubric("## Area\n\n### X1. Title\nJudged by: model\nCheck: first\nsecond\nFail: never\n");
    expect(point).toEqual({ id: "X1", area: "Area", title: "Title", judgedBy: ["model"], check: "first second", fail: "never" });
  });
});
