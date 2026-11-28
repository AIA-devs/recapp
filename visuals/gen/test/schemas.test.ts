import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Ajv } from "ajv";
import { describe, expect, it } from "vitest";
import { contentAnswerSchema, loadCatalog, stepsAnswerSchema, wholeAnswerSchema, type TemplateDoc } from "../src/catalog.js";
import { toVisual } from "../src/forms.js";
import { answerWith } from "../src/stages.js";
import type { Scene } from "../src/types.js";
import { packageRoot, visualsRoot } from "../src/util.js";

const catalog = await loadCatalog({ root: join(packageRoot(), "stand-in"), source: "stand-in" });

function check(schema: object, value: unknown): string[] {
  const ajv = new Ajv({ strict: false, allErrors: true });
  const validate = ajv.compile(schema);
  return validate(value) ? [] : (validate.errors ?? []).map((error) => `${error.instancePath} ${error.message ?? ""}`);
}

function exampleScene(doc: TemplateDoc): Scene {
  return { version: 1, id: "example", template: doc.name, ...(doc.example?.data ?? {}), steps: doc.example?.steps ?? [] } as Scene;
}

const EXAMPLES: Record<string, string[]> = {
  flow: ["flow-order-emails", "flow-two-databases"],
  sequence: ["sequence-login"],
  pipeline: ["pipeline-recapp"],
  table: ["table-order-status"],
};

describe("stand-in catalog schemas", () => {
  it.each([...catalog.templates.keys()])("accept the example of %s in every answer shape", (name) => {
    const doc = catalog.templates.get(name) as TemplateDoc;
    const scene = exampleScene(doc);
    expect(check(contentAnswerSchema(doc.dataSchema), doc.example?.data)).toEqual([]);
    expect(check(stepsAnswerSchema(doc.stepSchema), { steps: scene.steps })).toEqual([]);
    expect(check(wholeAnswerSchema(doc, "scene"), scene)).toEqual([]);
    expect(check(wholeAnswerSchema(doc, "visual"), toVisual(scene))).toEqual([]);
    expect(check(answerWith("fixed", doc, "scene"), { fixed: scene, changes: [] })).toEqual([]);
    expect(check(answerWith("improved", doc, "visual"), { improved: toVisual(scene), changes: ["x"] })).toEqual([]);
  });

  it.each(Object.entries(EXAMPLES).flatMap(([template, names]) => names.map((name) => [template, name])))("accept the library example %s/%s", async (template, name) => {
    const scene = JSON.parse(await readFile(join(visualsRoot(), "examples", `${name}.json`), "utf8")) as Scene;
    expect(check(wholeAnswerSchema(catalog.templates.get(template) as TemplateDoc, "scene"), scene)).toEqual([]);
  });

  it("reject what the format does not allow", () => {
    const flow = catalog.templates.get("flow") as TemplateDoc;
    const scene = exampleScene(flow);
    const withData = { ...scene, steps: [{ set: { api: { data: { x: 1 } } } }] };
    expect(check(wholeAnswerSchema(flow, "scene"), withData).join()).toContain("must NOT have additional properties");
    expect(check(wholeAnswerSchema(flow, "scene"), { ...scene, template: "sequence" }).join()).toContain("must be equal to constant");
    expect(check(wholeAnswerSchema(flow, "visual"), { ...toVisual(scene), id: "x" }).join()).toContain("must NOT have additional properties");
    expect(check(contentAnswerSchema(flow.dataSchema), { title: "t", nodes: [{ id: "Bad", kind: "service", label: "x" }] }).join()).toContain("must match pattern");
    expect(check(stepsAnswerSchema(flow.stepSchema), { steps: [{ send: [{ path: ["a"] }] }] }).join()).toContain("must NOT have fewer than 2 items");
  });
});
