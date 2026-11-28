import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

interface Point {
  x: number;
  y: number;
}

type Cubic = [Point, Point, Point, Point];

interface Route {
  segments: Cubic[];
}

interface Level {
  width: number;
  height: number;
  edges: Map<string, Route>;
  groupParts?: Map<string, unknown[]>;
  bands?: number;
}

const HERE = resolve(import.meta.dirname, "..");
const LABEL = 13;
const PICTURE = { pad: 36, maxScale: 1.35 };

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const ROOT = resolve(arg("--root") ?? HERE);
const [WIDTH = 1280, HEIGHT = 720] = (arg("--size") ?? "1280x720").split("x").map(Number);
const ASPECT = WIDTH / HEIGHT;
const SCENES = HERE;

async function load<T>(path: string): Promise<T> {
  return (await import(pathToFileURL(join(ROOT, path)).href)) as T;
}

function cubicAt(c: Cubic, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * u * c[0].x + 3 * u * u * t * c[1].x + 3 * u * t * t * c[2].x + t * t * t * c[3].x,
    y: u * u * u * c[0].y + 3 * u * u * t * c[1].y + 3 * u * t * t * c[2].y + t * t * t * c[3].y,
  };
}

function polyline(route: Route, samples = 8): Point[] {
  const out: Point[] = [];
  route.segments.forEach((s, i) => {
    for (let k = i === 0 ? 0 : 1; k <= samples; k++) out.push(cubicAt(s, k / samples));
  });
  return out;
}

function length(points: Point[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += Math.hypot((points[i] as Point).x - (points[i - 1] as Point).x, (points[i] as Point).y - (points[i - 1] as Point).y);
  return sum;
}

function cross(a: Point, b: Point, c: Point, d: Point): boolean {
  const det = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (Math.abs(det) < 1e-9) return false;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / det;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / det;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6;
}

function crossings(lines: Point[][]): number {
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i] as Point[];
      const b = lines[j] as Point[];
      let found = 0;
      for (let p = 1; p < a.length; p++) for (let q = 1; q < b.length; q++) if (cross(a[p - 1] as Point, a[p] as Point, b[q - 1] as Point, b[q] as Point)) found++;
      count += found;
    }
  }
  return count;
}

function cut16(scene: Record<string, unknown>): Record<string, unknown> {
  const copy = JSON.parse(JSON.stringify(scene)) as Record<string, unknown>;
  const cut = (o: Record<string, unknown>) => {
    if (typeof o["label"] === "string") o["label"] = o["label"].slice(0, 16);
  };
  const walk = (level: Record<string, unknown>) => {
    for (const n of (level["nodes"] as Record<string, unknown>[] | undefined) ?? []) {
      cut(n);
      if (n["inside"]) walk(n["inside"] as Record<string, unknown>);
    }
    for (const e of (level["edges"] as Record<string, unknown>[] | undefined) ?? []) cut(e);
    for (const g of (level["groups"] as Record<string, unknown>[] | undefined) ?? []) cut(g);
  };
  walk(copy);
  for (const step of (copy["steps"] as Record<string, unknown>[] | undefined) ?? []) {
    for (const patch of Object.values((step["set"] as Record<string, Record<string, unknown>> | undefined) ?? {})) cut(patch);
  }
  return copy;
}

// Every flow scene of examples/ and both fixture folders, the scenes of a deck one by one.
function allFlowScenes(): [string, Record<string, unknown>][] {
  const out: [string, Record<string, unknown>][] = [];
  for (const folder of ["examples", "test/fixtures/model-written", "test/fixtures/review-picture"]) {
    for (const file of readdirSync(join(SCENES, folder)).filter((f) => f.endsWith(".json")).sort()) {
      const scene = JSON.parse(readFileSync(join(SCENES, folder, file), "utf8")) as Record<string, unknown>;
      if (Array.isArray(scene["scenes"])) {
        (scene["scenes"] as Record<string, unknown>[]).forEach((s, i) => {
          if (s["template"] === "flow") out.push([`${folder}/${file}#${String(i)}`, { version: 1, ...s }]);
        });
      } else if (scene["template"] === "flow") out.push([`${folder}/${file}`, scene]);
    }
  }
  return out;
}

function scenes(): [string, Record<string, unknown>][] {
  const read = (path: string) => JSON.parse(readFileSync(join(SCENES, path), "utf8")) as Record<string, unknown>;
  const out: [string, Record<string, unknown>][] = [];
  out.push(["flow-order-emails", read("examples/flow-order-emails.json")]);
  out.push(["flow-two-databases", read("examples/flow-two-databases.json")]);
  const deck = read("examples/deck-catalog-cache.json");
  const flow = (deck["scenes"] as Record<string, unknown>[]).find((s) => s["template"] === "flow");
  if (flow) out.push(["deck-catalog-cache", { version: 1, ...flow }]);
  out.push(["model api-created-at", read("test/fixtures/model-written/api-created-at.json")]);
  out.push(["model frontend-time-format", read("test/fixtures/model-written/frontend-time-format.json")]);
  const runs = join(SCENES, "gen", "runs");
  if (existsSync(runs)) {
    for (const run of readdirSync(runs).sort()) {
      const visuals = join(runs, run, "latest", "visuals");
      if (!existsSync(visuals)) continue;
      for (const visual of readdirSync(visuals).sort()) {
        const file = join(visuals, visual, "final.scene.json");
        if (!existsSync(file)) continue;
        const scene = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
        if (scene["template"] === "flow") out.push([`gen ${run}/${visual}`, scene]);
      }
    }
  }
  for (const name of ["groups-4-right", "groups-4-down", "hub-12-right", "long-text-right"]) out.push([name, read(`test/fixtures/review-picture/${name}.json`)]);
  for (const name of ["r2-limit-right", "r2-limit-down", "r2-limit-groups-right", "r2-limit-groups-down"]) {
    const scene = read(`test/fixtures/review-picture/${name}.json`);
    out.push([name, scene]);
    out.push([`${name} (16)`, cut16(scene)]);
  }
  for (const name of ["r2-chain-12-long-right", "r2-chain-12-long-down"]) out.push([name, read(`test/fixtures/review-picture/${name}.json`)]);
  return out;
}

async function main(): Promise<void> {
  const { validateScene } = await load<{ validateScene(input: unknown): { ok: boolean; value?: unknown } }>(existsSync(join(ROOT, "src/scenes.ts")) ? "src/scenes.ts" : "src/core/validate.ts");
  const { computeFlowLayout } = await load<{ computeFlowLayout(model: unknown, measure: unknown, aspect: number): { levels: Map<string, { layout: Level }> } }>("src/templates/flow/layout.ts");
  const { FlowModel } = await load<{ FlowModel: new (scene: unknown) => object }>("src/templates/flow/model.ts");
  const { estimateFlowSize } = await load<{ estimateFlowSize(scene: unknown): { width: number; height: number } }>("src/templates/flow/budget.ts");
  const { estimateMeasure } = await load<{ estimateMeasure: unknown }>("src/render/measure.ts");
  const { titleInset } = await load<{ titleInset(titles: readonly string[], width: number, measure: unknown): number }>("src/render/hud-layout.ts");
  const verbose = arg("--candidates");
  const only = arg("--only");
  const layered = verbose ? await load<{ layoutCandidates(input: unknown): { mode: string; bands: [number, number][]; zoom: number; score: number; quality: { length: number; long: number; crossings: number; split: number } }[] }>("src/layout/layered.ts") : null;
  const flowLayout = verbose ? await load<{ flowLevelInputs(model: unknown, measure: unknown, aspect: number): { inputs: Map<string, unknown> } }>("src/templates/flow/layout.ts") : null;
  const flowLayoutModule = await load<{ packetWidth(label: string | null, tone: string, measure: unknown): number; PACKET: { height: number; clear: number } }>("src/templates/flow/layout.ts");
  type Model = { edgesJoining(a: string, b: string): string[]; get(id: string): { ends: [string, string] | null } | undefined };
  const probe = 6;
  const hopRoom = (scene: { steps: { send?: { path: string[]; label?: string; tone: string }[] }[] }): { hops: number; none: number; least: number } => {
    const model = new FlowModel(scene) as Model;
    const levels = computeFlowLayout(model, estimateMeasure, ASPECT).levels;
    const routes = new Map<string, Route>();
    for (const level of levels.values()) for (const [id, route] of level.layout.edges) routes.set(id, route);
    let hops = 0;
    let none = 0;
    let least = Infinity;
    for (const step of scene.steps) {
      for (const packet of step.send ?? []) {
        const w = flowLayoutModule.packetWidth(packet.label ?? null, packet.tone, estimateMeasure);
        for (let i = 0; i + 1 < packet.path.length; i++) {
          const a = packet.path[i] as string;
          const id = model.edgesJoining(a, packet.path[i + 1] as string)[0];
          const route = id === undefined ? undefined : routes.get(id);
          if (!route || id === undefined) continue;
          let points = polyline(route, 24);
          if (model.get(id)?.ends?.[0] !== a) points = points.reverse();
          const len = length(points);
          const extentAt = (from: Point, towards: Point) => {
            const d = Math.hypot(towards.x - from.x, towards.y - from.y) || 1;
            return (Math.abs(towards.x - from.x) / d) * (w / 2) + (Math.abs(towards.y - from.y) / d) * (flowLayoutModule.PACKET.height / 2) + flowLayoutModule.PACKET.clear;
          };
          const pointAt = (s: number) => {
            let left = s;
            for (let k = 1; k < points.length; k++) {
              const p = points[k - 1] as Point;
              const q = points[k] as Point;
              const seg = Math.hypot(q.x - p.x, q.y - p.y);
              if (left <= seg) return { x: p.x + ((q.x - p.x) * left) / (seg || 1), y: p.y + ((q.y - p.y) * left) / (seg || 1) };
              left -= seg;
            }
            return points[points.length - 1] as Point;
          };
          const room = len - extentAt(pointAt(0), pointAt(Math.min(len, probe))) - extentAt(pointAt(len), pointAt(Math.max(0, len - probe)));
          hops++;
          if (room <= 0) none++;
          least = Math.min(least, room);
        }
      }
    }
    return { hops, none, least };
  };
  if (!arg("--only")) {
    let hops = 0;
    let none = 0;
    let packets = 0;
    let least = Infinity;
    const without: string[] = [];
    const all = allFlowScenes();
    for (const [name, input] of all) {
      const result = validateScene(input);
      if (!result.ok) continue;
      const scene = result.value as { steps: { send?: { path: string[]; label?: string; tone: string }[] }[] };
      for (const step of scene.steps) packets += step.send?.length ?? 0;
      const room = hopRoom(scene);
      hops += room.hops;
      none += room.none;
      least = Math.min(least, room.least);
      if (room.none > 0) without.push(`${name} (${String(room.none)})`);
    }
    console.log(`Packet hops with no room for the packet: ${String(none)} of ${String(hops)} (${String(packets)} packets, ${String(all.length)} flow scenes of examples/ and both fixture folders); least room ${least.toFixed(1)} px.`);
    if (without.length > 0) console.log(`  ${without.join(", ")}`);
  }
  const rows: string[][] = [["scene", "label px", "estimate", "line length", "long lines", "crossings", "split frames", "bands", "width used", "height used"]];
  console.log(`Container ${String(WIDTH)}×${String(HEIGHT)}.`);
  for (const [name, input] of scenes().filter(([name]) => !only || name.includes(only))) {
    const result = validateScene(input);
    if (!result.ok) {
      rows.push([name, "invalid", "", "", "", "", "", "", "", ""]);
      continue;
    }
    const scene = result.value as { steps: { title?: string }[] };
    if (verbose && layered && flowLayout && name.includes(verbose)) {
      const input = flowLayout.flowLevelInputs(new FlowModel(scene), estimateMeasure, ASPECT).inputs.get("");
      for (const c of layered.layoutCandidates(input)) {
        console.log(`  ${name} ${c.mode} ${JSON.stringify(c.bands)} zoom ${c.zoom.toFixed(3)} px ${(LABEL * c.zoom).toFixed(1)} score ${c.score.toFixed(0)} length ${c.quality.length.toFixed(0)} long ${String(c.quality.long)} cross ${String(c.quality.crossings)} split ${String(c.quality.split)}`);
      }
    }
    const layout = computeFlowLayout(new FlowModel(scene), estimateMeasure, ASPECT).levels.get("")?.layout;
    if (!layout) continue;
    const top = titleInset(scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), WIDTH, estimateMeasure);
    const availableW = WIDTH - 2 * PICTURE.pad;
    const availableH = HEIGHT - 2 * PICTURE.pad - top;
    const zoom = Math.min(PICTURE.maxScale, availableW / layout.width, availableH / layout.height);
    const estimate = estimateFlowSize(scene);
    const lines = [...layout.edges.values()].map(polyline);
    const lengths = lines.map(length);
    const longLimit = (layout.width + layout.height) / 2;
    const split = [...(layout.groupParts?.values() ?? [])].filter((parts) => parts.length > 1).length;
    rows.push([
      name,
      (LABEL * zoom).toFixed(1),
      `${estimate.width.toFixed(0)}×${estimate.height.toFixed(0)}`,
      (lengths.reduce((a, b) => a + b, 0) / LABEL).toFixed(0),
      String(lengths.filter((l) => l > longLimit).length),
      String(crossings(lines)),
      String(split),
      String(layout.bands ?? 1),
      `${((100 * layout.width * zoom) / availableW).toFixed(0)} %`,
      `${((100 * layout.height * zoom) / availableH).toFixed(0)} %`,
    ]);
  }
  const widths = rows[0]?.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? "").length))) ?? [];
  for (const row of rows) console.log(row.map((cell, i) => (i === 0 ? cell.padEnd(widths[i] ?? 0) : cell.padStart(widths[i] ?? 0))).join("  "));
}

await main();
