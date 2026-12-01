import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogLocation, loadCatalog, splitSections, type Catalog, type TemplateDoc } from "../src/catalog.js";
import type { Model, ModelAnswer, ModelRequest } from "../src/model/types.js";
import { runPipeline } from "../src/pipeline.js";
import { KIT_TEMPLATES } from "../src/templates.js";
import type { SceneValidator } from "../src/validator.js";
import { packageRoot, visualsRoot } from "../src/util.js";
import { OUTLINE_VISUAL, ScriptedModel, checkWith, sampleContext, sampleRepo, tempDir } from "./helpers.js";

// Review 4, S2: the prompts offer an ask, a report, a measured number or an example item as an
// object only to the templates that have such objects, and those still learn where they come from.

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
const libraryCatalog = await loadCatalog(catalogLocation("library"));
const FIRST_FOUR = ["flow", "sequence", "pipeline", "table"];
const library: Catalog = { ...libraryCatalog, index: libraryCatalog.index.filter((entry) => FIRST_FOUR.includes(entry.name)), templates: new Map([...libraryCatalog.templates].filter(([name]) => FIRST_FOUR.includes(name))) };

function docOf(name: string): TemplateDoc {
  const known = standIn.templates.get(name);
  if (known) return known;
  const scene = JSON.parse(readFileSync(join(visualsRoot(), "examples", `${EXAMPLES[name]}.json`), "utf8")) as Record<string, unknown>;
  const data = Object.fromEntries(Object.entries(scene).filter(([key]) => !["version", "id", "template", "steps"].includes(key)));
  const content = Object.keys(data).filter((key) => !["title", "summary"].includes(key));
  const guidanceFile = join(packageRoot(), "guidance", `${name}.md`);
  const guidance = splitSections(readFileSync(guidanceFile, "utf8"));
  return { name, summary: guidance.Summary ?? "", dataSchema: { type: "object", properties: Object.fromEntries(["title", "summary", ...content].map((key) => [key, {}])) }, stepSchema: { type: "object" }, example: { data, steps: scene.steps as unknown[] }, content, required: [], guidance, file: `${name}.json`, guidanceFile };
}

const all: Catalog = { ...standIn, index: KIT_TEMPLATES.map((name) => ({ name, summary: docOf(name).summary })), templates: new Map(KIT_TEMPLATES.map((name) => [name, docOf(name)])) };

class Spy implements Model {
  readonly name = "spy";
  readonly prompts = new Map<string, { system: string; prompt: string }>();
  constructor(private readonly inner: Model) {}
  async ask(request: ModelRequest): Promise<ModelAnswer> {
    this.prompts.set(request.key, { system: request.system, prompt: request.prompt });
    return this.inner.ask(request);
  }
}

function failingOnce(): SceneValidator {
  let calls = 0;
  const validate = () => (calls++ === 0 ? { ok: false as const, issues: [{ path: "steps[0]", message: "An issue to see the repair prompt." }], warnings: [] } : { ok: true as const, value: {}, warnings: [] });
  return { name: "review", source: "stand-in", validateScene: validate, validateVisual: validate };
}

// The prompt without the work's context and without the JSON of the example and of the candidate:
// what the kit itself tells the model.
function ownText(prompt: string): string {
  return prompt.replace(/<context>[\s\S]*?<\/context>/, "").replace(/```json[\s\S]*?```/g, "");
}

async function promptsFor(catalog: Catalog, name: string): Promise<Map<string, { system: string; prompt: string }>> {
  const doc = catalog.templates.get(name) as TemplateDoc;
  const data = (doc.example?.data ?? {}) as Record<string, unknown>;
  const objects = { title: `A ${name} visual`, summary: "What it shows.", ...data };
  const steps = doc.example?.steps ?? [];
  const scene = { version: 1, id: "main", template: name, ...objects, steps };
  const model = new Spy(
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

// Words with which the kit offers a thing that is not code as an object.
const OFFERS = [/an ask in the person's words/i, /a risk the agent's report names/i, /a measured (number|or scheduled time)/i, /an example item/i, /numbers that a benchmark/i, /A thing that is not in a file says where it comes from/i, /objects that are not code, such as/i, /risks the agent's report names, in their words/i];
const WRITING_STAGES = ["outline", "objects/main", "steps/main", "repair/main/1", "improve/main"];

describe("review 4: no offer of a thing that is not code where no template has a place for it", () => {
  const cases: [string, Catalog, string[]][] = [
    ["the first four templates of the library's catalog", library, ["flow"]],
    ["the stand-in of four", standIn, ["flow", "sequence", "pipeline", "table"]],
  ];
  for (const [label, catalog, names] of cases) {
    it.each(names)(`${label}: %s`, async (name) => {
      const prompts = await promptsFor(catalog, name);
      for (const key of WRITING_STAGES) expect([...prompts.keys()], key).toContain(key);
      const found = [...prompts]
        .filter(([key]) => WRITING_STAGES.includes(key))
        .flatMap(([key, { system, prompt }]) => OFFERS.filter((offer) => offer.test(ownText(prompt)) || offer.test(system)).map((offer) => `${key}: ${String(offer)}`));
      expect(found).toEqual([]);
    });
  }
});

describe("review 4: the four templates with objects that are not code still learn where they come from", () => {
  const sources: Record<string, { outline: string; objects: string; steps?: string }> = {
    checklist: { outline: "an ask in the person's words, or a risk the agent's report names, for a `checklist`", objects: "asks and risks come from the request and the agent's report, not from the code" },
    chart: { outline: "a measured number, with the part of the context that gives it, for a `chart`", objects: "The numbers come from the context and have no `ref`", steps: "Numbers that the context does not give" },
    timeline: { outline: "a measured or scheduled time, with the part of the context that gives it, for a `timeline`", objects: "Times are measured or scheduled numbers from the context", steps: "Durations invented" },
    buckets: { outline: "an example item, marked as an example, for `buckets`", objects: "items are example items, have no `ref`" },
  };

  it.each(Object.keys(sources))("%s, at the outline, the objects and the steps stage, in a catalog of all twenty", async (name) => {
    const want = sources[name] as { outline: string; objects: string; steps?: string };
    const prompts = await promptsFor(all, name);
    expect(ownText(prompts.get("outline")?.prompt ?? "")).toContain(want.outline);
    expect(ownText(prompts.get("objects/main")?.prompt ?? "")).toContain(want.objects);
    if (want.steps) expect(ownText(prompts.get("steps/main")?.prompt ?? "")).toContain(want.steps);
    expect(prompts.get("steps/main")?.system).toContain("Only a template whose guidance says it has objects that are not code may draw them");
  });

  it("keeps those lines out of the objects prompt of a flow in the same catalog", async () => {
    const objects = ownText((await promptsFor(all, "flow")).get("objects/main")?.prompt ?? "");
    for (const want of Object.values(sources)) expect(objects).not.toContain(want.objects);
  });
});
