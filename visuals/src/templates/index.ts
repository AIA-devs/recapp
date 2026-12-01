import type { TemplateDefinition } from "../core/template.js";
import * as registry from "./registry.js";

export const SPEC_TEMPLATES = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist", "graph-walk", "anatomy", "range", "formula", "threshold-rails", "ruler", "branch-map"] as const;

function contractOrder(name: string): number {
  const index = (SPEC_TEMPLATES as readonly string[]).indexOf(name);
  return index < 0 ? SPEC_TEMPLATES.length : index;
}

export const TEMPLATES: ReadonlyMap<string, TemplateDefinition> = new Map(
  Object.values(registry)
    .sort((a, b) => contractOrder(a.name) - contractOrder(b.name) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map((template) => [template.name, template]),
);
