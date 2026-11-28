import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { GUIDANCE_SECTIONS, catalogList, catalogLocation, contentAnswerSchema, loadCatalog, splitSections, stepsAnswerSchema, type CatalogLocation } from "../src/catalog.js";
import { standInValidateVisual } from "../src/stand-in.js";
import { KIT_TEMPLATES } from "../src/templates.js";
import { packageRoot, visualsRoot } from "../src/util.js";

const standIn = { root: join(packageRoot(), "stand-in"), source: "stand-in" as const };

function refsOf(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((item) => refsOf(item, found));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (key === "$ref" && typeof item === "string") found.push(item);
      else refsOf(item, found);
    }
  }
  return found;
}

function resolves(schema: Record<string, unknown>, ref: string): boolean {
  let node: unknown = schema;
  for (const part of ref.replace(/^#\//, "").split("/")) {
    if (!node || typeof node !== "object") return false;
    node = (node as Record<string, unknown>)[part];
  }
  return node !== undefined;
}

describe("catalog", () => {
  it("loads the index and one file per template from the stand-in", async () => {
    const catalog = await loadCatalog(standIn);
    expect(catalog.index.map((entry) => entry.name)).toEqual(["flow", "sequence", "pipeline", "table"]);
    expect([...catalog.templates.keys()]).toEqual(["flow", "sequence", "pipeline", "table"]);
    expect(catalog.missing).toEqual([]);
    expect(catalog.templates.get("flow")?.content).toEqual(["direction", "nodes", "edges", "groups"]);
    expect(catalog.templates.get("flow")?.required).toEqual(["nodes"]);
    expect(catalog.templates.get("sequence")?.required).toEqual(["participants", "messages"]);
  });

  it("has guidance with every section for every template, and the general guidance", async () => {
    const catalog = await loadCatalog(standIn);
    for (const doc of catalog.templates.values()) {
      expect(doc.guidanceFile, doc.name).not.toBeNull();
      for (const section of GUIDANCE_SECTIONS) expect(doc.guidance[section]?.length ?? 0, `${doc.name}: ${section}`).toBeGreaterThan(40);
    }
    const general = splitSections(catalog.general);
    for (const section of ["Choosing visuals", "Objects", "Steps", "Narration"]) expect(general[section]?.length ?? 0, section).toBeGreaterThan(100);
  });

  it("has a guidance file with every section for each of the thirteen templates the kit knows", async () => {
    for (const name of KIT_TEMPLATES) {
      const file = join(packageRoot(), "guidance", `${name}.md`);
      expect(existsSync(file), file).toBe(true);
      const sections = splitSections(await readFile(file, "utf8"));
      for (const section of GUIDANCE_SECTIONS) expect(sections[section]?.length ?? 0, `${name}: ${section}`).toBeGreaterThan(40);
    }
  });

  it("keeps guidance free of colour words a narrator must not use", async () => {
    const catalog = await loadCatalog(standIn);
    for (const doc of catalog.templates.values()) {
      for (const text of Object.values(doc.guidance)) expect(text).not.toMatch(/\b(green|red|blue|pink|yellow|orange|purple)\b/i);
    }
  });

  it("has examples that pass the structural check", async () => {
    const catalog = await loadCatalog(standIn);
    for (const doc of catalog.templates.values()) {
      expect(doc.example, doc.name).not.toBeNull();
      const result = standInValidateVisual({ template: doc.name, data: doc.example?.data ?? {}, steps: doc.example?.steps ?? [] });
      expect(result.ok ? [] : result.issues, doc.name).toEqual([]);
    }
  });

  it("shows the outline stage only the index", async () => {
    const catalog = await loadCatalog(standIn);
    const list = catalogList(catalog);
    expect(list.split("\n")).toHaveLength(4);
    expect(list).toContain("- `sequence`: The order of calls");
    expect(list).not.toContain("dataSchema");
    expect(list).not.toContain("$defs");
  });

  it("wraps the step schema so that every reference resolves from the root", async () => {
    const catalog = await loadCatalog(standIn);
    for (const doc of catalog.templates.values()) {
      const wrapped = stepsAnswerSchema(doc.stepSchema);
      const refs = refsOf(wrapped);
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(resolves(wrapped, ref), `${doc.name}: ${ref}`).toBe(true);
      const content = contentAnswerSchema(doc.dataSchema);
      for (const ref of refsOf(content)) expect(resolves(content, ref), `${doc.name}: ${ref}`).toBe(true);
    }
  });

  it("has guidance for every template of the catalog in use, so none is left out of the outline", async () => {
    const catalog = await loadCatalog(catalogLocation());
    expect(catalog.withoutGuidance, `write guidance/<name>.md for: ${catalog.withoutGuidance.join(", ")}`).toEqual([]);
    expect(catalog.missing).toEqual([]);
  });

  const library: CatalogLocation = { root: visualsRoot(), source: "library" };
  const one = (text: string | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

  it.each([
    ["stand-in", standIn],
    ["library", library],
  ] as const)("gives every template of the %s catalog the summary of its guidance file, word for word", async (_name, location) => {
    if (!existsSync(join(location.root, "catalog.json"))) return;
    const catalog = await loadCatalog(location);
    const differ: string[] = [];
    for (const entry of catalog.index) {
      const doc = catalog.templates.get(entry.name);
      if (!doc) continue;
      const summary = one(doc.guidance.Summary);
      expect(summary.length, `${entry.name}: guidance/${entry.name}.md needs a "## Summary" section`).toBeGreaterThan(40);
      if (one(entry.summary) !== summary) differ.push(`${entry.name}: catalog.json`);
      if (one(doc.summary) !== summary) differ.push(`${entry.name}: catalog/${entry.name}.json`);
    }
    expect(differ, `the summary differs from guidance/<name>.md "## Summary" in ${location.root}`).toEqual([]);
  });

  it("lists in the stand-in index exactly the templates that have a file", async () => {
    const catalog = await loadCatalog(standIn);
    for (const entry of catalog.index) expect(catalog.templates.get(entry.name)?.summary).toBe(entry.summary);
  });
});
