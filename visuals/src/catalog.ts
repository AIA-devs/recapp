import { z } from "zod";
import { LIMITS } from "./core/limits.js";
import { TEMPLATES } from "./templates/index.js";

export interface CatalogIndex {
  version: 1;
  templates: { name: string; summary: string }[];
}

export interface CatalogTemplate {
  name: string;
  summary: string;
  dataSchema: object;
  stepSchema: object;
  example: { data: Record<string, unknown>; steps: unknown[] };
}

function strip(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(strip);
  if (typeof schema !== "object" || schema === null) return schema;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "$schema") continue;
    out[key] = strip(value);
  }
  return out;
}

function schemaOf(schema: z.ZodType): object {
  return { $schema: "https://json-schema.org/draft/2020-12/schema", ...(strip(z.toJSONSchema(schema, { unrepresentable: "any" })) as object) };
}

export function templateParts(schema: z.ZodType): { data: z.ZodType; step: z.ZodType } {
  const object = schema as unknown as z.ZodObject<{ steps: z.ZodArray<z.ZodType>; template: z.ZodType; version: z.ZodType }>;
  return { data: object.omit({ template: true, steps: true }), step: object.shape.steps.element };
}

export function buildCatalog(examples: ReadonlyMap<string, unknown>): { index: CatalogIndex; templates: CatalogTemplate[] } {
  const templates: CatalogTemplate[] = [];
  for (const definition of TEMPLATES.values()) {
    const parts = templateParts(definition.schema);
    const scene = examples.get(definition.name) as Record<string, unknown> | undefined;
    if (!scene) throw new Error(`No example for the template "${definition.name}".`);
    const { template: _template, steps, version: _version, ...data } = scene;
    const stepSchema = schemaOf(parts.step) as Record<string, unknown>;
    const defs = (stepSchema["$defs"] as Record<string, unknown> | undefined) ?? {};
    stepSchema["$defs"] = { ...defs, steps: { description: "The list of steps of a visual: one to 24 of these", type: "array", minItems: LIMITS.stepsHard.min, maxItems: LIMITS.stepsHard.max, items: { $ref: "#" } } };
    templates.push({ name: definition.name, summary: definition.summary, dataSchema: schemaOf(parts.data), stepSchema, example: { data, steps: steps as unknown[] } });
  }
  return { index: { version: 1, templates: templates.map(({ name, summary }) => ({ name, summary })) }, templates };
}
