import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { measureLimits } from "../src/limits.js";
import { sceneObjects } from "../src/objects.js";
import { addressableIds } from "../src/stages.js";
import { isRecord, packageRoot, visualsRoot } from "../src/util.js";

const NINE = ["states", "timeline", "chart", "code", "checklist", "schema", "tree", "buckets", "layout"];

function scenes(): { file: string; scene: Record<string, unknown> }[] {
  const found: { file: string; scene: Record<string, unknown> }[] = [];
  const read = (dir: string, keep: (name: string) => boolean) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir).sort()) {
      if (!name.endsWith(".json") || !keep(name)) continue;
      const scene = JSON.parse(readFileSync(join(dir, name), "utf8")) as unknown;
      if (isRecord(scene) && typeof scene.template === "string" && NINE.includes(scene.template)) found.push({ file: name, scene });
    }
  };
  read(join(visualsRoot(), "examples"), () => true);
  read(join(packageRoot(), "test", "fixtures", "trials"), (name) => name.startsWith("trial-"));
  return found;
}

function ids(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function keysOf(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

export function namedIds(step: Record<string, unknown>, template: string): string[] {
  const named = [...ids(step.show), ...ids(step.hide), ...keysOf(step.set), ...keysOf(step.mark), ...ids(step.focus), ...ids(step.pulse)];
  if (Array.isArray(step.camera)) named.push(...ids(step.camera));
  if (Array.isArray(step.callout)) for (const callout of step.callout) if (isRecord(callout) && typeof callout.at === "string") named.push(callout.at);
  if (template === "states") named.push(...ids(step.at), ...ids(step.via));
  if (template === "timeline") named.push(...keysOf(step.times));
  if (template === "chart") named.push(...keysOf(step.values));
  if (template === "checklist") named.push(...keysOf(step.check));
  if (template === "schema") named.push(...keysOf(step.alter));
  if (template === "tree") named.push(...ids(step.expand), ...ids(step.collapse));
  if (template === "buckets") {
    named.push(...keysOf(step.holds), ...keysOf(step.capacity), ...keysOf(step.via));
    if (isRecord(step.holds)) for (const items of Object.values(step.holds)) named.push(...ids(items));
    if (isRecord(step.via)) for (const buckets of Object.values(step.via)) named.push(...ids(buckets));
  }
  return named;
}

const all = scenes();

describe("the nine templates in the kit, on the scenes that exist", () => {
  it("finds the example and trial scenes of all nine templates", () => {
    expect(new Set(all.map((entry) => entry.scene.template))).toEqual(new Set(NINE));
    expect(all.length).toBeGreaterThanOrEqual(33);
  });

  it.each(all.map((entry) => [entry.file, entry.scene] as const))("%s: every id its steps name is offered to the steps stage", (_file, scene) => {
    const template = String(scene.template);
    const offered = new Set(addressableIds(scene).map((entry) => entry.id));
    const steps = Array.isArray(scene.steps) ? scene.steps.filter(isRecord) : [];
    const missing = steps.flatMap((step, index) => namedIds(step, template).filter((id) => !offered.has(id)).map((id) => `steps[${index}]: ${id}`));
    expect(missing).toEqual([]);
    expect(offered.size).toBe(addressableIds(scene).length);
  });

  it.each(all.map((entry) => [entry.file, entry.scene] as const))("%s: within every count and text limit the kit measures", (_file, scene) => {
    const report = measureLimits(scene);
    expect(report.hard).toEqual([]);
    expect(report.soft).toEqual([]);
  });

  it("never offers the derived line ids of a code pane, and offers every author id", () => {
    const code = all.filter((entry) => entry.scene.template === "code");
    expect(code.length).toBeGreaterThan(0);
    for (const { scene } of code) {
      const offered = addressableIds(scene);
      const panes = Array.isArray(scene.panes) ? scene.panes.filter(isRecord) : [];
      for (const pane of panes) expect(offered.filter((entry) => new RegExp(`^${String(pane.id)}\\.\\d+$`).test(entry.id))).toEqual([]);
      const authored: string[] = [];
      const walk = (entries: unknown) => {
        for (const entry of Array.isArray(entries) ? entries : []) {
          if (!isRecord(entry)) continue;
          if (typeof entry.id === "string") authored.push(entry.id);
          walk(entry.lines);
        }
      };
      walk(panes);
      expect(new Set(offered.map((entry) => entry.id))).toEqual(new Set(authored));
    }
  });

  it("derives the ids the contracts derive", () => {
    const objects = (scene: unknown) => sceneObjects(scene).map((object) => `${object.type}:${object.id}`);
    expect(objects({ template: "states", states: [{ id: "a", label: "A" }, { id: "b", label: "B" }], transitions: [{ from: "a", to: "b" }, { id: "again", from: "b", to: "b" }] })).toEqual(["state:a", "state:b", "transition:a->b", "transition:again"]);
    expect(objects({ template: "chart", tiles: [{ id: "p95", label: "p95" }], plot: { id: "plot", label: "p", kind: "bar", categories: [{ id: "list", label: "l" }], series: [{ id: "old", label: "o", values: {} }, { id: "new", label: "n", values: {} }], thresholds: [{ id: "slo", label: "s", value: 1 }] } })).toEqual(["tile:p95", "plot:plot", "series:old", "series:new", "category:list", "value:old.list", "value:new.list", "threshold:slo"]);
    expect(objects({ template: "checklist", asks: [{ id: "a", label: "A" }], work: [{ id: "w", label: "W", answers: ["a"] }], risks: [{ id: "r", label: "R" }] })).toEqual(["ask:a", "work:w", "risk:r", "link:a->w"]);
    expect(objects({ template: "schema", entities: [{ id: "orders", label: "orders", fields: [{ id: "customer-id", label: "customer_id" }] }, { id: "customers", label: "c", fields: [{ id: "id", label: "id" }] }], relations: [{ from: "orders.customer-id", to: "customers.id", cardinality: "many-to-one" }] })).toEqual(["entity:orders", "field:orders.customer-id", "entity:customers", "field:customers.id", "relation:orders.customer-id->customers.id"]);
    expect(objects({ template: "tree", nodes: [{ id: "src", label: "src", children: [{ id: "a", label: "a", children: [{ id: "b", label: "b" }] }] }] })).toEqual(["node:src", "node:a", "node:b"]);
    expect(objects({ template: "layout", screen: { id: "page", label: "Page", children: [{ id: "header", label: "H", children: [{ id: "logo", label: "L" }] }] } })).toEqual(["region:page", "region:header", "region:logo"]);
    expect(objects({ template: "code", panes: [{ id: "p", label: "f.ts", lines: ["a", { id: "old", text: "b" }, { id: "blk", lines: ["c", { id: "in", text: "d" }] }, { skip: 3 }, { text: "e" }] }] })).toEqual(["pane:p", "line:old", "block:blk", "line:in"]);
    expect(objects({ template: "timeline", unit: "ms", groups: [{ id: "g", label: "G" }], lanes: [{ id: "l", label: "L" }], spans: [{ id: "s", lane: "l", label: "S", start: 0, end: 1 }], events: [{ id: "e", label: "E", time: 1 }] })).toEqual(["group:g", "lane:l", "span:s", "event:e"]);
    expect(objects({ template: "buckets", buckets: [{ id: "q", label: "Q" }], items: [{ id: "m1", label: "M" }] })).toEqual(["bucket:q", "item:m1"]);
  });
});
