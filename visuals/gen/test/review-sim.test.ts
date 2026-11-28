import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Ajv } from "ajv";
import { describe, expect, it } from "vitest";
import { catalogList, contentAnswerSchema, loadCatalog, stepsAnswerSchema, wholeAnswerSchema } from "../src/catalog.js";
import { simulateCase, simulateMany } from "../src/sim/simulate.js";
import { git, packageRoot } from "../src/util.js";
import { tempDir } from "./helpers.js";

const builderRun = join(packageRoot(), "runs", "auth-pkce", "latest");
const cachedCheckout = join(process.env.RECAPP_CASES_CACHE ?? join(process.env.HOME ?? "", ".cache", "recapp-visuals-cases"), "auth-pkce");
const canReplay = existsSync(join(builderRun, "model")) && existsSync(join(cachedCheckout, ".git"));

describe("review: simulator", () => {
  it.skipIf(!canReplay)("gives two runs of the same case started together their own run folders", async () => {
    const runsRoot = await tempDir("visuals-gen-review-runs-");
    const results = await simulateMany(["auth-pkce", "auth-pkce"], { replay: builderRun, runsRoot, render: false, validator: "stand-in", parallel: 2 });
    expect(results).toHaveLength(2);
    expect(results[0]?.runDir).not.toBe(results[1]?.runDir);
  });

  it("explains a case whose repository does not have the change, and exits 1", async () => {
    const cache = await tempDir("visuals-gen-review-cache-");
    const origin = await tempDir("visuals-gen-review-origin-");
    await git(origin, ["init", "--quiet"]);
    const caseDir = await tempDir("visuals-gen-review-case-");
    await writeFile(
      join(caseDir, "case.json"),
      JSON.stringify({
        name: "review-missing-change",
        kind: "test",
        repo: origin,
        change: { title: "t", url: "u", base: "a".repeat(40), head: "b".repeat(40) },
        asked: "Something that is asked here, long enough.",
        done: "Something that was done.",
      }),
    );
    const previous = process.env.RECAPP_CASES_CACHE;
    process.env.RECAPP_CASES_CACHE = cache;
    try {
      const result = await simulateCase(caseDir, { runsRoot: await tempDir(), render: false, validator: "stand-in" });
      expect(result.exitCode).toBe(1);
      expect(result.problems.join(" ")).toMatch(/bbbbbbbbbb|fetch/);
    } finally {
      if (previous === undefined) delete process.env.RECAPP_CASES_CACHE;
      else process.env.RECAPP_CASES_CACHE = previous;
    }
  });
});

describe("review: switching to the library's catalog", () => {
  async function libraryCatalog(): Promise<string> {
    const root = await tempDir("visuals-gen-review-catalog-");
    await mkdir(join(root, "catalog"), { recursive: true });
    await writeFile(
      join(root, "catalog.json"),
      JSON.stringify({
        version: 1,
        templates: [
          { name: "flow", summary: "Things that send work to each other." },
          { name: "states", summary: "The life of one thing." },
        ],
      }),
    );
    const node = { type: "object", additionalProperties: false, required: ["id", "kind", "label"], properties: { id: { type: "string" }, kind: { type: "string" }, label: { type: "string" } } };
    const flow = {
      name: "flow",
      summary: "Things that send work to each other.",
      dataSchema: { $schema: "http://json-schema.org/draft-07/schema#", type: "object", additionalProperties: false, required: ["title", "nodes"], properties: { title: { type: "string" }, summary: { type: "string" }, nodes: { type: "array", items: { $ref: "#/definitions/node" } } }, definitions: { node } },
      stepSchema: { $schema: "http://json-schema.org/draft-07/schema#", type: "object", additionalProperties: false, properties: { say: { type: "string" }, focus: { $ref: "#/definitions/ids" } }, definitions: { ids: { type: "array", items: { type: "string" } } } },
      example: { data: { title: "t", nodes: [{ id: "a", kind: "service", label: "A" }] }, steps: [{ say: "s", focus: ["a"] }] },
    };
    await writeFile(join(root, "catalog", "flow.json"), JSON.stringify(flow));
    await writeFile(join(root, "catalog", "states.json"), JSON.stringify({ ...flow, name: "states", summary: "The life of one thing." }));
    return root;
  }

  it("builds answer schemas that compile and accept the template's own example", async () => {
    const catalog = await loadCatalog({ root: await libraryCatalog(), source: "library" });
    const doc = catalog.templates.get("flow");
    expect(doc).toBeDefined();
    if (!doc) return;
    const ajv = new Ajv({ strict: false });
    expect(ajv.validate(contentAnswerSchema(doc.dataSchema), doc.example?.data)).toBe(true);
    expect(ajv.validate(stepsAnswerSchema(doc.stepSchema), { steps: doc.example?.steps })).toBe(true);
    const scene = { version: 1, id: "x", template: "flow", ...doc.example?.data, steps: doc.example?.steps };
    expect(ajv.validate(wholeAnswerSchema(doc, "scene"), scene), JSON.stringify(ajv.errors)).toBe(true);
    expect(ajv.validate(wholeAnswerSchema(doc, "visual"), { template: "flow", data: doc.example?.data, steps: doc.example?.steps }), JSON.stringify(ajv.errors)).toBe(true);
  });

  it("does not offer the model a library template for which this kit has no guidance, or says so", async () => {
    const catalog = await loadCatalog({ root: await libraryCatalog(), source: "library" });
    const states = catalog.templates.get("states");
    const offeredWithoutGuidance = catalogList(catalog).includes("`states`") && states?.guidanceFile === null;
    expect(offeredWithoutGuidance && !catalog.missing.includes("states")).toBe(false);
  });
});
