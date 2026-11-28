export interface SourcePlace {
  id: string;
  group: string;
}

const FIXTURE_GROUPS: Record<string, { template: string | null; part: string; group: string }> = {
  "review-picture": { template: "flow", part: "review", group: "Review scenes" },
  "review-sequence": { template: "sequence", part: "review", group: "Review scenes" },
  "review-pipeline": { template: "pipeline", part: "review", group: "Review scenes" },
  "review-table": { template: "table", part: "review", group: "Review scenes" },
  "model-written": { template: null, part: "model", group: "Written by a model (test fixtures)" },
  sequence: { template: "sequence", part: "stress", group: "Stress scenes" },
  pipeline: { template: "pipeline", part: "stress", group: "Stress scenes" },
  table: { template: "table", part: "stress", group: "Stress scenes" },
};

function baseName(path: string): string {
  return path.replace(/^.*\//, "").replace(/\.json$/, "");
}

function withoutPrefix(name: string, prefix: string): string {
  return name.startsWith(`${prefix}-`) && name.length > prefix.length + 1 ? name.slice(prefix.length + 1) : name;
}

export function placeOfExample(path: string, template: string): SourcePlace {
  const name = baseName(path);
  if (/\/composition\//.test(path)) return { id: `composition/${withoutPrefix(name, "composition")}`, group: "Composition (contract only)" };
  return { id: `${template}/${withoutPrefix(name, template)}`, group: "Examples" };
}

export function placeOfFixture(path: string, template: string): SourcePlace {
  const folder = /\/fixtures\/([^/]+)\//.exec(path)?.[1] ?? "";
  const known = FIXTURE_GROUPS[folder];
  const name = withoutPrefix(baseName(path), template);
  if (!known) return { id: `${template}/${folder}/${name}`, group: folder };
  return { id: `${known.template ?? template}/${known.part}/${name}`, group: known.group };
}

export interface Ref {
  scene: string;
  step: number;
  ms: number | null;
  action: string | null;
}

export function stepNumber(index: number): number {
  return index + 1;
}

export function stepIndex(number: number): number {
  return number - 1;
}

export function formatSeconds(ms: number): string {
  return `${(Math.round(ms / 10) / 100).toFixed(2)}s`;
}

export function formatRef(ref: Ref): string {
  const parts = [ref.scene, ref.step <= 0 ? "before step 1" : `step ${String(ref.step)}`];
  if (ref.ms !== null && ref.step > 0) parts.push(`t=${formatSeconds(ref.ms)}`);
  if (ref.action) parts.push(ref.action);
  return parts.join(" ");
}

export function parseRef(text: string): Ref | null {
  const cleaned = text.trim().replace(/[·,;]+/g, " ");
  const scene = /^[a-z][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)+/i.exec(cleaned)?.[0];
  if (!scene) return null;
  const rest = cleaned.slice(scene.length);
  const stepMatch = /(?:step|шаг)\s*(\d+)/i.exec(rest) ?? /#(\d+)/.exec(rest);
  const step = /before/i.test(rest) ? 0 : stepMatch ? Number(stepMatch[1]) : 0;
  const secondsMatch = /t\s*=\s*(\d+(?:\.\d+)?)\s*s\b/i.exec(rest);
  const millisMatch = /t\s*=\s*(\d+)\s*(?:ms)?\b/i.exec(rest) ?? /@(\d+)/.exec(rest);
  const ms = secondsMatch ? Math.round(Number(secondsMatch[1]) * 1000) : millisMatch ? Number(millisMatch[1]) : null;
  const action = /\b([a-zA-Z]+:[^\s]+|title|focus|camera|open|token|scene)\s*$/.exec(rest.replace(/t\s*=\s*\S+/i, " ").replace(/(?:step|шаг)\s*\d+/i, " ").trim())?.[1] ?? null;
  return { scene: scene.toLowerCase(), step, ms, action };
}

export type Page = "scene" | "animations" | "signs" | "gallery";

export interface Route {
  page: Page;
  path: string;
  query: Record<string, string>;
}

const PAGES: readonly Page[] = ["animations", "signs", "gallery"];

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, "");
  const [pathPart = "", queryPart = ""] = raw.split("?");
  const query: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(queryPart)) query[key] = value;
  const segments = pathPart.split("/").filter((segment) => segment !== "").map((segment) => decodeURIComponent(segment));
  const head = segments[0] ?? "";
  if (head === "s") return { page: "scene", path: segments.slice(1).join("/"), query };
  const page = PAGES.find((name) => name === head);
  if (page) return { page, path: segments.slice(1).join("/"), query };
  return { page: "scene", path: "", query };
}

export function formatHash(route: Route): string {
  const head = route.page === "scene" ? "s" : route.page;
  const path = route.path === "" ? "" : `/${route.path.split("/").map((segment) => encodeURIComponent(segment)).join("/")}`;
  const query = new URLSearchParams(route.query).toString();
  return `#/${head}${path}${query ? `?${query}` : ""}`;
}

export function refOfRoute(route: Route): Ref | null {
  if (route.page !== "scene" || route.path === "") return null;
  const step = Number(route.query["step"] ?? "0");
  const ms = route.query["t"] === undefined ? null : Number(route.query["t"]);
  return {
    scene: route.path,
    step: Number.isInteger(step) && step >= 0 ? step : 0,
    ms: ms !== null && Number.isFinite(ms) && ms >= 0 ? ms : null,
    action: route.query["a"] ?? null,
  };
}

export function routeOfRef(ref: Ref, view: Record<string, string> = {}): Route {
  const query: Record<string, string> = {};
  if (ref.step > 0) query["step"] = String(ref.step);
  if (ref.ms !== null && ref.step > 0) query["t"] = String(Math.round(ref.ms));
  if (ref.action) query["a"] = ref.action;
  return { page: "scene", path: ref.scene, query: { ...query, ...view } };
}
