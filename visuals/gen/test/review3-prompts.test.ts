import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogLocation, loadCatalog, splitSections, templateNames, type Catalog, type TemplateDoc } from "../src/catalog.js";
import { runPipeline } from "../src/pipeline.js";
import { guideSection } from "../src/stages.js";
import { KIT_TEMPLATES } from "../src/templates.js";
import type { SceneValidator } from "../src/validator.js";
import { packageRoot, visualsRoot } from "../src/util.js";
import { SpyModel, ScriptedModel, OUTLINE_VISUAL, checkWith, sampleContext, sampleRepo, tempDir } from "./helpers.js";

const EXAMPLES: Record<string, string> = {
  states: "states-order-payment",
  timeline: "timeline-parallel-requests",
  chart: "chart-api-latency",
  code: "code-mailer-retry",
  checklist: "checklist-order-emails",
  schema: "schema-order-refunds",
  tree: "tree-refund-files",
  buckets: "buckets-email-retries",
  layout: "layout-order-export",
  "graph-walk": "graph-walk-token-prices",
  anatomy: "anatomy-invoice-total",
  range: "range-pool-gap",
  "threshold-rails": "threshold-rails-price-source",
  ruler: "ruler-replay-window",
  formula: "formula-retry-budget",
  "branch-map": "branch-map-local-fixes",
};

const standIn = await loadCatalog(catalogLocation("stand-in"));
const library = await loadCatalog(catalogLocation("library"));

function exampleScene(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(visualsRoot(), "examples", `${EXAMPLES[name]}.json`), "utf8")) as Record<string, unknown>;
}

function docOf(name: string): TemplateDoc {
  const known = standIn.templates.get(name);
  if (known) return known;
  const scene = exampleScene(name);
  const data = Object.fromEntries(Object.entries(scene).filter(([key]) => !["version", "id", "template", "steps"].includes(key)));
  const content = Object.keys(data).filter((key) => !["title", "summary"].includes(key));
  const guidanceFile = join(packageRoot(), "guidance", `${name}.md`);
  const guidance = splitSections(readFileSync(guidanceFile, "utf8"));
  return {
    name,
    summary: guidance.Summary ?? "",
    dataSchema: { type: "object", properties: Object.fromEntries(["title", "summary", ...content].map((key) => [key, {}])) },
    stepSchema: { type: "object" },
    example: { data, steps: scene.steps as unknown[] },
    content,
    required: [],
    guidance,
    file: `${name}.json`,
    guidanceFile,
  };
}

function catalogOf(names: string[]): Catalog {
  return { ...standIn, index: names.map((name) => ({ name, summary: docOf(name).summary })), templates: new Map(names.map((name) => [name, docOf(name)])) };
}

function failingOnce(): SceneValidator {
  let calls = 0;
  const validate = () => (calls++ === 0 ? { ok: false as const, issues: [{ path: "steps[0]", message: "An issue to see the repair prompt." }], warnings: [] } : { ok: true as const, value: {}, warnings: [] });
  return { name: "review", source: "stand-in", validateScene: validate, validateVisual: validate };
}

async function promptsFor(catalog: Catalog, name: string): Promise<Map<string, string>> {
  const doc = catalog.templates.get(name) as TemplateDoc;
  const data = (doc.example?.data ?? {}) as Record<string, unknown>;
  const objects = { title: `A ${name} visual`, summary: "What it shows.", ...data };
  const steps = doc.example?.steps ?? [];
  const scene = { version: 1, id: "main", template: name, ...objects, steps };
  const model = new SpyModel(
    new ScriptedModel({
      outline: { visuals: [{ ...OUTLINE_VISUAL, template: name }], skipped: "" },
      "objects/main": objects,
      "steps/main": { steps },
      "repair/main/1": { fixed: scene, changes: ["fixed"] },
      "check/main": checkWith({ T1: "an object is not in the code" }),
      "improve/main": { improved: { ...scene, title: "Another title" }, changes: ["title"] },
    }),
  );
  await runPipeline({ runDir: await tempDir(), model, context: sampleContext(await sampleRepo()), validator: failingOnce(), catalog, form: "scene", mode: "fresh", maxRepairRounds: 1 });
  return model.prompts;
}

function withoutContext(prompt: string): string {
  return prompt.replace(/<context>[\s\S]*?<\/context>/, "");
}

describe("review 3: the prompts of one template name no template the catalog does not offer", () => {
  it.each([...KIT_TEMPLATES].filter((name) => name !== "flow"))("a catalog of %s and flow", async (name) => {
    const catalog = catalogOf(["flow", name]);
    const others = catalog.known.filter((item) => !catalog.templates.has(item));
    const prompts = await promptsFor(catalog, name);
    expect([...prompts.keys()]).toEqual(expect.arrayContaining(["outline", "objects/main", "steps/main", "repair/main/1", "check/main", "improve/main"]));
    const named = [...prompts].filter(([key]) => key !== "outline").flatMap(([key, prompt]) => templateNames(withoutContext(prompt), others).map((other) => `${key}: ${other}`));
    expect(named).toEqual([]);
  });
});

describe("review 3: the prompts carry what each of the nine needs", () => {
  const all = catalogOf([...KIT_TEMPLATES]);

  it("lists the derived ids of values, links, fields and relations in the steps prompt", async () => {
    const chart = (await promptsFor(all, "chart")).get("steps/main") ?? "";
    expect(chart).toContain("- value `new.list`");
    const checklist = (await promptsFor(all, "checklist")).get("steps/main") ?? "";
    expect(checklist).toMatch(/- link `[a-z-]+->[a-z-]+`/);
    const schema = (await promptsFor(all, "schema")).get("steps/main") ?? "";
    expect(schema).toContain("- field `orders.customer-id`");
    expect(schema).toContain("- relation `orders.customer-id->customers.id`");
  });

  it("never lists a derived line id of a code pane in the steps prompt", async () => {
    const code = (await promptsFor(all, "code")).get("steps/main") ?? "";
    const ids = code.slice(code.indexOf("## Ids a step can name"), code.indexOf("## Steps of the"));
    expect(ids).toContain("- pane `mailer`");
    expect(ids).not.toMatch(/`mailer\.\d+`/);
  });

  it("gives the template's own limits and preparing fields in the objects, steps, repair and improve prompts", async () => {
    const states = await promptsFor(all, "states");
    for (const key of ["objects/main", "improve/main"]) expect(states.get(key), key).toContain("labels of states and transitions up to 16 characters");
    const buckets = await promptsFor(all, "buckets");
    expect(buckets.get("steps/main")).toContain("`show`, `hide`, `set`, `mark`, `holds` and `capacity`, which may prepare hidden objects");
    expect(buckets.get("repair/main/1")).toContain("can be named there only by `show`, `hide`, `set`, `mark`, `holds` and `capacity`");
    expect(buckets.get("steps/main")).toContain("no `camera` on an item");
    expect(states.get("steps/main")).not.toContain("no `camera` on an item");
  });

  it("keeps every template's line in the outline of the full set and only the offered ones in the outline of the library's catalog", async () => {
    const outline = (await promptsFor(all, "tree")).get("outline") ?? "";
    for (const name of KIT_TEMPLATES) expect(outline, name).toContain(`: \`${name}\``);
    expect(outline).not.toContain("not available here");
    expect([...library.templates.keys()]).toEqual(library.index.map((entry) => entry.name));
    const offered = (await promptsFor(library, "flow")).get("outline") ?? "";
    expect(templateNames(offered.slice(offered.indexOf("## How to cut work into visuals")), library.known.filter((name) => !library.templates.has(name)))).toEqual([]);
  });
});

describe("review 3: objects that are not code, offered only where a template has them", () => {
  it.each(["flow", "sequence", "pipeline", "table"])("the outline and objects prompts for %s in the stand-in catalog do not suggest an ask, a measured number or an example item as an object", async (name) => {
    const prompts = await promptsFor(standIn, name);
    for (const key of ["outline", "objects/main"]) expect(withoutContext(prompts.get(key) ?? ""), key).not.toMatch(/an ask in the person's words|such as an ask, a measured number/);
  });
});

describe("review 3: what the flow-only outline tells the model about a bug fix", () => {
  it("does not promise lines below that the catalog of the library leaves out", () => {
    const choosing = guideSection(library, "Choosing visuals");
    const bugFix = choosing.split("\n").findIndex((line) => line.startsWith("- A bug fix:"));
    const promise = (choosing.split("\n")[bugFix] ?? "").includes("the lines below say how");
    const below = (choosing.split("\n")[bugFix + 1] ?? "").startsWith("  - ");
    expect(promise && !below).toBe(false);
  });
});
