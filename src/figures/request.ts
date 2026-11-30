export const MAX_FIGURE_REQUESTS = 5;
export const MAX_SUMMARY_CHARACTERS = 200;

const SLUG = /^[a-z][a-z0-9-]*$/;
const REQUIRED_TEXT = ["name", "summary", "whatItShows", "fallbackUsed", "lostByFallback"] as const;

export interface FigureExample {
  recap: string;
  narration: string;
  point?: number;
  beats?: [number, number];
}

export interface FigureRequest {
  slug: string;
  name: string;
  summary: string;
  whatItShows: string;
  dataSketch: Record<string, unknown>;
  steps: string[];
  whyNotExisting: { template: string; missing: string }[];
  fallbackUsed: string;
  lostByFallback: string;
  example: FigureExample;
  priority: 1 | 2 | 3;
}

export type Checked = { request: FigureRequest } | { problem: string };

const text = { type: "string" } as const;

export const FIGURE_REQUEST_SCHEMA = {
  type: "object",
  description: "A figure the library does not have. Every field except dataSketch, steps, whyNotExisting and example is required: a request without one is dropped.",
  properties: {
    slug: { type: "string", description: "Lowercase letters, digits and dashes, starting with a letter. The slug of an existing request when it is the same figure." },
    name: text,
    summary: { type: "string", description: `One generic sentence of at most ${MAX_SUMMARY_CHARACTERS} characters, with no names from this project.` },
    whatItShows: { type: "string", description: "The picture, in 3 to 8 sentences." },
    dataSketch: { type: "object", description: "A JSON sketch of the scene data: objects, fields, limits." },
    steps: { type: "array", items: text, description: "The step actions the figure needs, such as visit or open-edge." },
    whyNotExisting: {
      type: "array",
      items: { type: "object", properties: { template: text, missing: text } },
      description: "For each existing template that comes close, what it lacks.",
    },
    fallbackUsed: { type: "string", description: 'The template drawn instead: its name, "mermaid" or "none".' },
    lostByFallback: { type: "string", description: "What the viewer does not see because of it." },
    example: {
      type: "object",
      properties: {
        point: { type: "integer", description: "The point's number in the show, counted from 0." },
        beats: { type: "array", items: { type: "integer" }, description: "The first and last beat of the point it covers, counted from 0." },
        narration: { type: "string", description: "The sentences it illustrates." },
      },
    },
    priority: { type: "integer", description: "1 if the recap is much worse without it, 3 if it is nice to have." },
  },
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function words(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function wholeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

function beatsOf(value: unknown): [number, number] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const first = wholeNumber(value[0]);
  const last = wholeNumber(value[1]);
  return first !== null && last !== null && first <= last ? [first, last] : null;
}

function exampleOf(raw: unknown): FigureExample {
  const example = isRecord(raw) ? raw : {};
  const point = wholeNumber(example.point);
  const beats = beatsOf(example.beats);
  return { recap: "", narration: words(example.narration), ...(point !== null ? { point } : {}), ...(beats ? { beats } : {}) };
}

export function figureRequest(raw: unknown): Checked {
  if (!isRecord(raw)) return { problem: "it is not an object" };
  const slug = words(raw.slug);
  if (!SLUG.test(slug)) return { problem: '"slug" must be lowercase letters, digits and dashes, starting with a letter' };
  for (const field of REQUIRED_TEXT) if (words(raw[field]) === "") return { problem: `"${field}" is missing` };
  const summary = words(raw.summary);
  if (summary.length > MAX_SUMMARY_CHARACTERS) return { problem: `"summary" has ${summary.length} characters, at most ${MAX_SUMMARY_CHARACTERS} are allowed` };
  const fallbackUsed = words(raw.fallbackUsed);
  if (!SLUG.test(fallbackUsed)) return { problem: '"fallbackUsed" must be the name of the template that was drawn, "mermaid" or "none"' };
  const priority = raw.priority;
  if (priority !== 1 && priority !== 2 && priority !== 3) return { problem: '"priority" must be 1, 2 or 3' };
  return {
    request: {
      slug,
      name: words(raw.name),
      summary,
      whatItShows: words(raw.whatItShows),
      dataSketch: isRecord(raw.dataSketch) ? raw.dataSketch : {},
      steps: Array.isArray(raw.steps) ? raw.steps.map(words).filter((step) => step !== "") : [],
      whyNotExisting: Array.isArray(raw.whyNotExisting)
        ? raw.whyNotExisting.filter(isRecord).map((entry) => ({ template: words(entry.template), missing: words(entry.missing) })).filter((entry) => entry.template !== "")
        : [],
      fallbackUsed,
      lostByFallback: words(raw.lostByFallback),
      example: exampleOf(raw.example),
      priority,
    },
  };
}

export function requestsOf(answer: { figureRequests?: unknown }): unknown[] {
  return Array.isArray(answer.figureRequests) ? answer.figureRequests : [];
}
