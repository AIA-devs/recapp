import { seededRandom } from "./random.js";

const KINDS = ["user", "client", "service", "function", "worker", "agent", "database", "cache", "storage", "queue", "file", "external", "generic"];
const WORDS = ["Orders", "API", "Billing", "Mailer", "Search", "Index", "Cache", "Queue", "Gateway", "Auth", "Reports", "Users", "Payments", "Ledger", "Store", "Worker", "Feed", "Events"];

export interface GenOptions {
  nodes: number;
  edges: number;
  groups: number;
  seed: number;
  direction?: "right" | "down";
  labels?: boolean;
  steps?: number;
}

export function generateScene(options: GenOptions): Record<string, unknown> {
  const random = seededRandom(options.seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
  const groups = Array.from({ length: options.groups }, (_, i) => ({ id: `g${String(i)}`, label: `${pick(WORDS)} zone` }));
  const nodes = Array.from({ length: options.nodes }, (_, i) => {
    const node: Record<string, unknown> = { id: `n${String(i)}`, kind: pick(KINDS), label: `${pick(WORDS)} ${pick(WORDS)}` };
    if (random() < 0.5) node["sublabel"] = random() < 0.5 ? `/${pick(WORDS).toLowerCase()}` : `${pick(WORDS).toLowerCase()} store`;
    if (groups.length > 0 && random() < 0.6) node["group"] = pick(groups).id;
    return node;
  });
  const edges: Record<string, unknown>[] = [];
  const used = new Set<string>();
  let guard = 0;
  while (edges.length < options.edges && guard++ < options.edges * 50) {
    const a = Math.floor(random() * options.nodes);
    let b = Math.floor(random() * options.nodes);
    if (a === b) b = (b + 1) % options.nodes;
    if (a === b) break;
    const key = `n${String(a)}->n${String(b)}`;
    const id = used.has(key) ? `e${String(edges.length)}` : undefined;
    if (id === undefined) used.add(key);
    const edge: Record<string, unknown> = { from: `n${String(a)}`, to: `n${String(b)}`, style: pick(["sync", "async", "data"]) };
    if (id !== undefined) edge["id"] = id;
    if (options.labels !== false && random() < 0.6) edge["label"] = pick(["GET", "POST /items", "publish", "SELECT", "rows", "events", "write"]);
    edges.push(edge);
  }
  const parallel = new Map<string, number>();
  for (const edge of edges) {
    const key = `${String(edge["from"])}->${String(edge["to"])}`;
    parallel.set(key, (parallel.get(key) ?? 0) + 1);
  }
  edges.forEach((edge, i) => {
    const key = `${String(edge["from"])}->${String(edge["to"])}`;
    if ((parallel.get(key) ?? 0) > 1 && edge["id"] === undefined) edge["id"] = `p${String(i)}`;
  });
  const stepCount = options.steps ?? 6;
  const steps = Array.from({ length: stepCount }, (_, i) => {
    const step: Record<string, unknown> = { say: `Step ${String(i + 1)}.` };
    const sends: Record<string, unknown>[] = [];
    for (let k = 0; k < 8 && edges.length > 0; k++) {
      const edge = pick(edges);
      sends.push({ path: [edge["from"], edge["to"]], label: pick(["order", "row", "event", "ok", "retry"]), tone: pick(["request", "response", "event", "data", "error"]), ...(k > 0 && random() < 0.5 ? { with: "previous" } : {}) });
    }
    step["send"] = sends;
    const a = pick(nodes)["id"] as string;
    const b = pick(nodes)["id"] as string;
    step["set"] = { [a]: { status: pick(["active", "busy", "ok", "error", "off", "idle"]), badge: pick(["+1", "slow", "3 waiting"]) } };
    step["pulse"] = [b];
    step["focus"] = [a, b];
    step["callout"] = Array.from({ length: 6 }, () => ({ at: pick(nodes)["id"], text: "A short note about this object." }));
    if (i % 2 === 1) step["mark"] = { [b]: pick(["added", "changed", "removed", "none"]) };
    return step;
  });
  return { version: 1, template: "flow", title: `Generated ${String(options.nodes)} nodes`, direction: options.direction ?? "right", nodes, edges, groups, steps };
}
