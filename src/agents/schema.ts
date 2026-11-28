const MAX_PROBLEMS = 20;

export const ENVELOPE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answer"],
  properties: { answer: { type: "object" } },
} as const;

export function enveloped(schema: object): boolean {
  return (schema as { type?: unknown }).type === "object";
}

export function withShape(prompt: string, schema: object): string {
  return `${prompt}

Put your answer in "answer". It must follow this JSON Schema exactly: every required field present, no other fields, and the types and allowed values as given.

<answer_schema>
${JSON.stringify(schema)}
</answer_schema>`;
}

export function shapeRepairPrompt(problems: string[]): string {
  return `RECAPP checked your answer against the schema it gave you, and it does not fit:
${problems.map((problem) => `- ${problem}`).join("\n")}

Give the whole answer again in "answer", corrected, following the same schema.`;
}

type Schema = Record<string, unknown>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasType(value: unknown, type: unknown): boolean {
  switch (type) {
    case "integer":
      return Number.isInteger(value);
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "array":
      return Array.isArray(value);
    case "object":
      return isObject(value);
    case "null":
      return value === null;
    case "string":
    case "boolean":
      return typeof value === type;
    default:
      return true;
  }
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function check(value: unknown, schema: unknown, path: string, out: string[]): void {
  if (out.length >= MAX_PROBLEMS || !isObject(schema)) return;
  const rules = schema as Schema;
  const alternatives = rules.anyOf ?? rules.oneOf;
  if (Array.isArray(alternatives) && !alternatives.some((alternative) => schemaProblems(value, alternative, path).length === 0)) {
    out.push(`${path} matches none of the shapes allowed for it`);
    return;
  }
  if (rules.type !== undefined) {
    const types = Array.isArray(rules.type) ? rules.type : [rules.type];
    if (!types.some((type) => hasType(value, type))) {
      out.push(`${path} must be ${types.join(" or ")}, not ${Array.isArray(value) ? "array" : value === null ? "null" : typeof value}`);
      return;
    }
  }
  if ("const" in rules && !same(value, rules.const)) out.push(`${path} must be ${JSON.stringify(rules.const)}`);
  if (Array.isArray(rules.enum) && !rules.enum.some((allowed) => same(allowed, value))) {
    out.push(`${path} must be one of ${rules.enum.map((allowed) => JSON.stringify(allowed)).join(", ")}, not ${JSON.stringify(value)}`);
  }
  if (typeof value === "string") {
    if (typeof rules.minLength === "number" && value.length < rules.minLength) out.push(`${path} must be at least ${rules.minLength} characters`);
    if (typeof rules.maxLength === "number" && value.length > rules.maxLength) out.push(`${path} must be at most ${rules.maxLength} characters`);
    if (typeof rules.pattern === "string" && !new RegExp(rules.pattern, "u").test(value)) out.push(`${path} must match ${rules.pattern}`);
  }
  if (typeof value === "number") {
    if (typeof rules.minimum === "number" && value < rules.minimum) out.push(`${path} must be at least ${rules.minimum}`);
    if (typeof rules.maximum === "number" && value > rules.maximum) out.push(`${path} must be at most ${rules.maximum}`);
  }
  if (Array.isArray(value)) {
    if (typeof rules.minItems === "number" && value.length < rules.minItems) out.push(`${path} must have at least ${rules.minItems} entries`);
    if (typeof rules.maxItems === "number" && value.length > rules.maxItems) out.push(`${path} must have at most ${rules.maxItems} entries`);
    if (rules.items !== undefined) value.forEach((entry, index) => check(entry, rules.items, `${path}[${index}]`, out));
  }
  if (isObject(value)) {
    const properties = isObject(rules.properties) ? rules.properties : {};
    if (Array.isArray(rules.required)) {
      for (const key of rules.required) if (typeof key === "string" && !Object.hasOwn(value, key)) out.push(`${path}.${key} is missing`);
    }
    for (const [key, entry] of Object.entries(value)) {
      if (Object.hasOwn(properties, key)) check(entry, properties[key], `${path}.${key}`, out);
      else if (rules.additionalProperties === false) out.push(`${path}.${key} is not allowed`);
      else if (isObject(rules.additionalProperties)) check(entry, rules.additionalProperties, `${path}.${key}`, out);
    }
  }
}

export function schemaProblems(value: unknown, schema: unknown, path = "answer"): string[] {
  const out: string[] = [];
  check(value, schema, path, out);
  return out.slice(0, MAX_PROBLEMS);
}

const SUPPORTED = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "enum",
  "const",
  "anyOf",
  "oneOf",
  "minLength",
  "maxLength",
  "pattern",
  "minimum",
  "maximum",
  "minItems",
  "maxItems",
  "description",
  "title",
]);
const TYPES = new Set(["object", "array", "string", "integer", "number", "boolean", "null"]);

export function unsupported(schema: unknown, path = "schema"): string[] {
  if (!isObject(schema)) return [];
  const found: string[] = [];
  for (const [key, value] of Object.entries(schema)) {
    if (!SUPPORTED.has(key)) found.push(`${path}.${key}`);
    if (key === "type") {
      for (const type of Array.isArray(value) ? value : [value]) if (!TYPES.has(type as string)) found.push(`${path}.type ${JSON.stringify(type)}`);
    }
  }
  if (isObject(schema.properties)) for (const [key, value] of Object.entries(schema.properties)) found.push(...unsupported(value, `${path}.properties.${key}`));
  if (isObject(schema.additionalProperties)) found.push(...unsupported(schema.additionalProperties, `${path}.additionalProperties`));
  if (schema.items !== undefined) found.push(...unsupported(schema.items, `${path}.items`));
  for (const key of ["anyOf", "oneOf"]) {
    const list = schema[key];
    if (Array.isArray(list)) list.forEach((entry, index) => found.push(...unsupported(entry, `${path}.${key}[${index}]`)));
  }
  return found;
}
