import type { z } from "zod";
import type { IssueSink, PathPart } from "./issues.js";
import { capitalise, describeValue, didYouMean, quote, quoteList } from "./words.js";

interface Def {
  type: string;
  shape?: Record<string, unknown>;
  element?: unknown;
  innerType?: unknown;
  valueType?: unknown;
  options?: unknown[];
  getter?: () => unknown;
  in?: unknown;
}

function defOf(schema: unknown): Def | undefined {
  if (typeof schema !== "object" || schema === null) return undefined;
  const internal = (schema as { _zod?: { def?: Def } })._zod;
  return internal?.def;
}

function unwrap(schema: unknown): unknown {
  let current = schema;
  for (let i = 0; i < 20; i++) {
    const def = defOf(current);
    if (!def) return current;
    if (def.type === "optional" || def.type === "nullable" || def.type === "default" || def.type === "readonly" || def.type === "catch") {
      current = def.innerType;
    } else if (def.type === "lazy" && def.getter) {
      current = def.getter();
    } else if (def.type === "pipe") {
      current = def.in;
    } else {
      return current;
    }
  }
  return current;
}

function objectBranch(schema: unknown, value: unknown): unknown {
  const def = defOf(schema);
  if (def?.type !== "union" || !def.options) return schema;
  for (const option of def.options) {
    const inner = unwrap(option);
    const innerDef = defOf(inner);
    if (innerDef?.type === "object" && typeof value === "object" && value !== null && !Array.isArray(value)) return inner;
    if (innerDef?.type === "array" && Array.isArray(value)) return inner;
  }
  return schema;
}

export function schemaAt(root: unknown, path: readonly PathPart[], input: unknown): unknown {
  let schema = unwrap(root);
  let value = input;
  for (const part of path) {
    schema = unwrap(objectBranch(schema, value));
    const def = defOf(schema);
    if (!def) return undefined;
    if (def.type === "object" && def.shape && typeof part === "string") {
      schema = def.shape[part];
    } else if (def.type === "array" && typeof part === "number") {
      schema = def.element;
    } else if (def.type === "record") {
      schema = def.valueType;
    } else {
      return undefined;
    }
    value = valueAt(value, [part]);
    schema = unwrap(schema);
  }
  return unwrap(objectBranch(schema, value));
}

export function allowedKeys(root: unknown, path: readonly PathPart[], input: unknown): string[] {
  const def = defOf(schemaAt(root, path, input));
  if (def?.type === "object" && def.shape) return Object.keys(def.shape);
  return [];
}

export function valueAt(input: unknown, path: readonly PathPart[]): unknown {
  let current = input;
  for (const part of path) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string | number, unknown>)[part];
  }
  return current;
}

function expectedWord(expected: string): string {
  switch (expected) {
    case "string":
      return "text";
    case "number":
      return "a number";
    case "int":
      return "a whole number";
    case "boolean":
      return "true or false";
    case "array":
      return "a list";
    case "object":
    case "record":
      return "an object";
    case "null":
      return "null";
    default:
      return expected;
  }
}

function lastKey(path: readonly PathPart[]): string {
  for (let i = path.length - 1; i >= 0; i--) {
    const part = path[i];
    if (typeof part === "string") return part;
  }
  return "value";
}

function unionExpectation(errors: readonly (readonly z.core.$ZodIssue[])[]): string {
  const words: string[] = [];
  for (const branch of errors) {
    const first = branch[0];
    if (!first) continue;
    if (first.code === "invalid_type") words.push(expectedWord(first.expected));
    else if (first.code === "invalid_value") words.push(first.values.map((v) => JSON.stringify(v)).join(" or "));
  }
  const unique = [...new Set(words)];
  return unique.length > 0 ? unique.join(", or ") : "a different value";
}

function idHint(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^[^a-z]+/, "")
    .replace(/-+$/g, "")
    .replace(/-{2,}/g, "-");
  const example = slug === "" ? "node-1" : slug;
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${quote(example)}.`;
}

const EMPTY_HINTS: Record<string, string> = {
  focus: "Leave \"focus\" out when nothing should be dimmed: an empty list would dim every object.",
  camera: "Use \"all\", or list the ids to fit.",
};

export function reportZodIssues(issues: readonly z.core.$ZodIssue[], schema: unknown, input: unknown, sink: IssueSink, base: readonly PathPart[] = []): void {
  for (const issue of issues) {
    const path = [...base, ...(issue.path as PathPart[])];
    reportOne(issue, path, schema, input, sink);
  }
}

function reportOne(issue: z.core.$ZodIssue, path: PathPart[], schema: unknown, input: unknown, sink: IssueSink): void {
  const received = valueAt(input, path);
  const key = lastKey(path);
  switch (issue.code) {
    case "unrecognized_keys": {
      const allowed = allowedKeys(schema, path, input);
      for (const extra of issue.keys) {
        const suggestion = didYouMean(extra, allowed);
        const hint = suggestion ?? (allowed.length > 0 ? `Allowed fields here: ${quoteList(allowed)}.` : undefined);
        sink.error([...path, extra], `Unknown field ${quote(extra)}.`, hint);
      }
      return;
    }
    case "invalid_type": {
      if (received === undefined) {
        sink.error(path, `Missing required field ${quote(key)}.`, `Add ${quote(key)} as ${expectedWord(issue.expected)}.`);
      } else {
        sink.error(path, `Expected ${expectedWord(issue.expected)}, got ${describeValue(received)}.`);
      }
      return;
    }
    case "invalid_value": {
      const options = issue.values.map((v) => JSON.stringify(v));
      if (received === undefined) {
        sink.error(path, `Missing required field ${quote(key)}.`, `Use one of: ${options.join(", ")}.`);
        return;
      }
      const suggestion = typeof received === "string" ? didYouMean(received, issue.values.filter((v): v is string => typeof v === "string")) : undefined;
      const hint = [suggestion, `Use ${options.length === 1 ? "" : "one of: "}${options.join(", ")}.`].filter(Boolean).join(" ");
      sink.error(path, `${capitalise(describeValue(received))} is not allowed for ${quote(key)}.`, hint);
      return;
    }
    case "too_small": {
      if (issue.origin === "string") {
        sink.error(path, `${quote(key)} must not be empty.`);
      } else if (issue.origin === "array" || issue.origin === "set") {
        sink.error(path, `${quote(key)} needs at least ${String(issue.minimum)} ${Number(issue.minimum) === 1 ? "entry" : "entries"}.`, EMPTY_HINTS[key]);
      } else {
        sink.error(path, `${quote(key)} must be at least ${String(issue.minimum)}.`);
      }
      return;
    }
    case "too_big": {
      if (issue.origin === "string") {
        const length = typeof received === "string" ? received.length : 0;
        sink.error(path, `${quote(key)} is ${String(length)} characters long; the limit is ${String(issue.maximum)}.`, "Shorten the text.");
      } else if (issue.origin === "array" || issue.origin === "set") {
        const length = Array.isArray(received) ? received.length : 0;
        sink.error(path, `${quote(key)} has ${String(length)} entries; the limit is ${String(issue.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else {
        sink.error(path, `${quote(key)} must be at most ${String(issue.maximum)}.`);
      }
      return;
    }
    case "invalid_format": {
      if (issue.format === "regex" && typeof received === "string") {
        sink.error(path, `${quote(received)} is not a valid id.`, idHint(received));
      } else {
        sink.error(path, `${quote(key)} has the wrong format.`);
      }
      return;
    }
    case "invalid_union": {
      const deeper = issue.errors.find((branch) => branch.some((inner) => inner.path.length > 0));
      if (deeper && received !== undefined && typeof received === "object") {
        reportZodIssues(deeper, schema, input, sink, path);
        return;
      }
      if (received === undefined) {
        sink.error(path, `Missing required field ${quote(key)}.`, `Use ${unionExpectation(issue.errors)}.`);
      } else {
        sink.error(path, `${capitalise(describeValue(received))} is not allowed for ${quote(key)}.`, `Use ${unionExpectation(issue.errors)}.`);
      }
      return;
    }
    case "invalid_key": {
      const keyName = String(path[path.length - 1]);
      const owner = path[path.length - 2];
      if (owner === "data") sink.error(path, `The key ${quote(keyName)} is not allowed here.`, "Keys of \"data\" have 1 to 40 characters.");
      else sink.error(path, keyName === "" ? `An empty key names no object.` : `The key ${quote(keyName)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      sink.error(path, issue.message);
  }
}
