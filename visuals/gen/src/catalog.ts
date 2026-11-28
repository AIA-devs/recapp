import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { JsonSchema } from "./model/types.js";
import { KIT_TEMPLATES } from "./templates.js";
import type { Form } from "./types.js";
import { isRecord, packageRoot, visualsRoot } from "./util.js";

export const GUIDANCE_SECTIONS = ["Summary", "Objects", "Steps", "Mistakes", "Good and bad"] as const;
const SCENE_TEXT_FIELDS = ["title", "summary"];

export interface CatalogIndexEntry {
  name: string;
  summary: string;
}

export interface TemplateExample {
  data: Record<string, unknown>;
  steps: unknown[];
}

export interface TemplateDoc {
  name: string;
  summary: string;
  dataSchema: JsonSchema;
  stepSchema: JsonSchema;
  example: TemplateExample | null;
  content: string[];
  required: string[];
  guidance: Record<string, string>;
  file: string;
  guidanceFile: string | null;
}

export type CatalogSource = "library" | "stand-in";

export interface CatalogLocation {
  root: string;
  source: CatalogSource;
}

export interface Catalog extends CatalogLocation {
  index: CatalogIndexEntry[];
  general: string;
  templates: Map<string, TemplateDoc>;
  missing: string[];
  withoutGuidance: string[];
  known: string[];
}

export function catalogLocation(source?: CatalogSource): CatalogLocation {
  const library = visualsRoot();
  if (source === "library" || (source === undefined && existsSync(join(library, "catalog.json")))) return { root: library, source: "library" };
  return { root: join(packageRoot(), "stand-in"), source: "stand-in" };
}

export function splitSections(body: string): Record<string, string> {
  const sections: Record<string, string> = {};
  let current: string | null = null;
  let lines: string[] = [];
  const flush = () => {
    if (current !== null) sections[current] = lines.join("\n").trim();
  };
  for (const line of body.split("\n")) {
    const heading = /^## (.+)$/.exec(line);
    if (heading) {
      flush();
      current = (heading[1] ?? "").trim();
      lines = [];
    } else if (current !== null) {
      lines.push(line);
    }
  }
  flush();
  return sections;
}

function parseIndex(raw: unknown, file: string): CatalogIndexEntry[] {
  if (!isRecord(raw) || !Array.isArray(raw.templates)) throw new Error(`${file} must be { "version": 1, "templates": [ { "name", "summary" } ] }`);
  return raw.templates.map((entry, index) => {
    if (!isRecord(entry) || typeof entry.name !== "string" || typeof entry.summary !== "string") throw new Error(`${file}: templates[${index}] needs name and summary`);
    return { name: entry.name, summary: entry.summary };
  });
}

function schemaKeys(schema: JsonSchema): { content: string[]; required: string[] } {
  const properties = isRecord(schema.properties) ? Object.keys(schema.properties) : [];
  const required = Array.isArray(schema.required) ? schema.required.filter((key): key is string => typeof key === "string") : [];
  return {
    content: properties.filter((key) => !SCENE_TEXT_FIELDS.includes(key)),
    required: required.filter((key) => !SCENE_TEXT_FIELDS.includes(key)),
  };
}

async function loadTemplate(location: CatalogLocation, entry: CatalogIndexEntry, guidanceRoot: string): Promise<TemplateDoc | null> {
  const file = join(location.root, "catalog", `${entry.name}.json`);
  if (!existsSync(file)) return null;
  const raw = JSON.parse(await readFile(file, "utf8")) as unknown;
  if (!isRecord(raw) || !isRecord(raw.dataSchema) || !isRecord(raw.stepSchema)) throw new Error(`${file} needs dataSchema and stepSchema`);
  const example = isRecord(raw.example) && isRecord(raw.example.data) && Array.isArray(raw.example.steps) ? { data: raw.example.data, steps: raw.example.steps } : null;
  const guidanceFile = join(guidanceRoot, `${entry.name}.md`);
  const guidance = existsSync(guidanceFile) ? splitSections(await readFile(guidanceFile, "utf8")) : {};
  return {
    name: entry.name,
    summary: typeof raw.summary === "string" ? raw.summary : entry.summary,
    dataSchema: raw.dataSchema,
    stepSchema: raw.stepSchema,
    example,
    ...schemaKeys(raw.dataSchema),
    guidance,
    file,
    guidanceFile: existsSync(guidanceFile) ? guidanceFile : null,
  };
}

export async function loadCatalog(location: CatalogLocation = catalogLocation(), guidanceRoot = join(packageRoot(), "guidance")): Promise<Catalog> {
  const indexFile = join(location.root, "catalog.json");
  const index = parseIndex(JSON.parse(await readFile(indexFile, "utf8")), indexFile);
  const templates = new Map<string, TemplateDoc>();
  const missing: string[] = [];
  const withoutGuidance: string[] = [];
  for (const entry of index) {
    const doc = await loadTemplate(location, entry, guidanceRoot);
    if (!doc) missing.push(entry.name);
    else if (doc.guidanceFile === null) withoutGuidance.push(entry.name);
    else templates.set(doc.name, doc);
  }
  const general = await readFile(join(guidanceRoot, "general.md"), "utf8");
  const guided = (await readdir(guidanceRoot)).filter((name) => name.endsWith(".md") && name !== "general.md").map((name) => name.slice(0, -3));
  const known = [...new Set([...KIT_TEMPLATES, ...index.map((entry) => entry.name), ...guided])].sort();
  return { ...location, index, general, templates, missing, withoutGuidance, known };
}

export function summaryOf(doc: TemplateDoc): string {
  return (doc.guidance.Summary ?? doc.summary).replace(/\s+/g, " ").trim();
}

export function catalogList(catalog: Catalog): string {
  return catalog.index
    .flatMap((entry) => {
      const doc = catalog.templates.get(entry.name);
      return doc ? [`- \`${entry.name}\`: ${summaryOf(doc)}`] : [];
    })
    .join("\n");
}

export function notOffered(catalog: Catalog): string[] {
  return catalog.known.filter((name) => !catalog.templates.has(name));
}

export function templateNames(text: string, known: string[]): string[] {
  return known.filter((name) => text.includes(`\`${name}\``));
}

export function mentionedTemplates(text: string, known: string[]): string[] {
  const inBrackets = [...text.matchAll(/\(([^()]*)\)/g)].flatMap((match) => (match[1] ?? "").split(/,|\bor\b|\band\b/).map((part) => part.trim()));
  return known.filter((name) => text.includes(`\`${name}\``) || inBrackets.includes(name));
}

interface GuideBlock {
  lines: string[];
  indent: number;
  item: boolean;
  children: GuideBlock[];
}

function guideBlocks(lines: string[]): GuideBlock[] {
  const roots: GuideBlock[] = [];
  const open: GuideBlock[] = [];
  let paragraph: GuideBlock | null = null;
  for (const line of lines) {
    const marker = /^(\s*)(?:[-*]|\d+\.)\s/.exec(line);
    const indent = /^\s*/.exec(line)?.[0].length ?? 0;
    if (line.trim() === "") {
      paragraph = null;
      roots.push({ lines: [line], indent: 0, item: false, children: [] });
      open.length = 0;
      continue;
    }
    if (marker) {
      paragraph = null;
      const block: GuideBlock = { lines: [line], indent, item: true, children: [] };
      while (open.length > 0 && (open.at(-1) as GuideBlock).indent >= indent) open.pop();
      const parent = open.at(-1);
      if (parent) parent.children.push(block);
      else roots.push(block);
      open.push(block);
      continue;
    }
    const last = open.at(-1);
    if (last && indent > last.indent && !line.trimStart().startsWith("|")) {
      last.lines.push(line);
      continue;
    }
    open.length = 0;
    if (paragraph && !line.trimStart().startsWith("|") && !line.startsWith("#")) {
      paragraph.lines.push(line);
      continue;
    }
    const block: GuideBlock = { lines: [line], indent, item: false, children: [] };
    roots.push(block);
    paragraph = line.trimStart().startsWith("|") || line.startsWith("#") ? null : block;
  }
  return roots;
}

export function filterGuide(text: string, known: string[], keep: (names: string[]) => boolean): string {
  const render = (block: GuideBlock): string[] => {
    const names = templateNames(block.lines.join("\n"), known);
    if (names.length > 0 && !keep(names)) return [];
    const children = block.children.flatMap(render);
    if (block.children.length > 0 && children.length === 0 && block.lines.join(" ").trimEnd().endsWith(":")) return [];
    return [...block.lines, ...children];
  };
  return guideBlocks(text.split("\n"))
    .flatMap(render)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function getTemplate(catalog: Catalog, name: string): TemplateDoc {
  const doc = catalog.templates.get(name);
  if (!doc) throw new Error(`Unknown template "${name}". Known: ${[...catalog.templates.keys()].join(", ")}`);
  return doc;
}

export function guidanceOf(doc: TemplateDoc, section: (typeof GUIDANCE_SECTIONS)[number]): string {
  return doc.guidance[section] ?? "(no guidance written for this template yet)";
}

function without(schema: JsonSchema, keys: string[]): JsonSchema {
  return Object.fromEntries(Object.entries(schema).filter(([key]) => !keys.includes(key)));
}

export function stepsAnswerSchema(stepSchema: JsonSchema): JsonSchema {
  const { $defs, definitions } = stepSchema;
  const step = without(stepSchema, ["$defs", "definitions", "$schema", "$id"]);
  const wrapper: JsonSchema = {
    type: "object",
    additionalProperties: false,
    required: ["steps"],
    properties: { steps: { type: "array", minItems: 1, maxItems: 24, items: step } },
  };
  if ($defs !== undefined) wrapper.$defs = $defs;
  if (definitions !== undefined) wrapper.definitions = definitions;
  return wrapper;
}

function definitionsOf(schema: JsonSchema): Record<string, unknown> {
  return { ...(isRecord(schema.definitions) ? schema.definitions : {}), ...(isRecord(schema.$defs) ? schema.$defs : {}) };
}

function rewriteRefs(value: unknown, rename: (name: string) => string): unknown {
  if (Array.isArray(value)) return value.map((item) => rewriteRefs(item, rename));
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === "$ref" && typeof item === "string") {
      const match = /^#\/(?:\$defs|definitions)\/(.+)$/.exec(item);
      out[key] = match ? `#/$defs/${rename(match[1] as string)}` : item;
    } else {
      out[key] = rewriteRefs(item, rename);
    }
  }
  return out;
}

export function wholeAnswerSchema(doc: TemplateDoc, form: Form): JsonSchema {
  const dataDefs = definitionsOf(doc.dataSchema);
  const stepDefs = definitionsOf(doc.stepSchema);
  const keep = (name: string): string => name;
  const prefixed = (name: string): string => `step-${name}`;
  const data = rewriteRefs(without(doc.dataSchema, ["$defs", "definitions", "$schema", "$id"]), keep) as JsonSchema;
  const step = rewriteRefs(without(doc.stepSchema, ["$defs", "definitions", "$schema", "$id"]), prefixed);
  const $defs: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(dataDefs)) $defs[name] = rewriteRefs(value, keep);
  for (const [name, value] of Object.entries(stepDefs)) $defs[prefixed(name)] = rewriteRefs(value, prefixed);
  const steps = { type: "array", minItems: 1, maxItems: 24, items: step };
  if (form === "visual") {
    return { type: "object", additionalProperties: false, required: ["template", "data", "steps"], properties: { template: { const: doc.name }, data, steps }, $defs };
  }
  const properties = isRecord(data.properties) ? data.properties : {};
  const required = Array.isArray(data.required) ? data.required : [];
  return {
    ...data,
    required: ["template", ...required.filter((key) => key !== "template"), "steps"],
    properties: { version: { const: 1 }, id: { type: "string", pattern: "^[a-z][a-z0-9-]*$" }, template: { const: doc.name }, ...properties, steps },
    $defs,
  };
}

export function contentAnswerSchema(dataSchema: JsonSchema): JsonSchema {
  return without(dataSchema, ["$schema", "$id"]);
}
