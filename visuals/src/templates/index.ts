import type { TemplateDefinition } from "../core/template.js";
import * as registry from "./registry.js";

export const TEMPLATES: ReadonlyMap<string, TemplateDefinition> = new Map(Object.values(registry).map((template) => [template.name, template]));

export const SPEC_TEMPLATES = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"] as const;
