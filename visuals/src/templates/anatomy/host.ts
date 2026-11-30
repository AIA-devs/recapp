import type { IssueSink, PathPart } from "../../core/issues.js";
import { reportZodIssues } from "../../core/zod-issues.js";
import { normaliseContent } from "./normalise.js";
import { anatomyInsideSchema } from "./schema.js";
import type { AnContent } from "./types.js";

const PARSED = new WeakMap<object, AnContent | null>();

function withoutTemplate(inside: Record<string, unknown>): Record<string, unknown> {
  const { template: _template, illustrative: _illustrative, ...rest } = inside;
  return rest;
}

export function parseAnatomyInside(inside: Record<string, unknown>): AnContent | null {
  if (PARSED.has(inside)) return PARSED.get(inside) ?? null;
  const parsed = anatomyInsideSchema.safeParse(withoutTemplate(inside));
  const content = parsed.success ? normaliseContent(parsed.data) : null;
  const out = content?.whole ? content : null;
  PARSED.set(inside, out);
  return out;
}

export function reportAnatomyInside(inside: Record<string, unknown>, sink: IssueSink, base: PathPart[]): boolean {
  const own = withoutTemplate(inside);
  if (inside["illustrative"] !== undefined) sink.error([...base, "illustrative"], "\"illustrative\" belongs to the whole scene, not to an inside.", "Move it to the top level of the scene.");
  const parsed = anatomyInsideSchema.safeParse(own);
  if (parsed.success) return inside["illustrative"] === undefined;
  reportZodIssues(parsed.error.issues, anatomyInsideSchema, own, sink, base);
  return false;
}
