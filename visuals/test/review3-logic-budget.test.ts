import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { validateScene } from "../src/index.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { SMALLEST_LABEL } from "../src/templates/flow/layout.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const ROOT = new URL("../", import.meta.url);

function scenes(): [string, Json][] {
  const out: [string, Json][] = [];
  const add = (folder: string, filter: (name: string) => boolean) => {
    for (const file of readdirSync(new URL(folder, ROOT)).filter((f) => f.endsWith(".json") && filter(f)).sort()) {
      const input = JSON.parse(readFileSync(new URL(`${folder}/${file}`, ROOT), "utf8")) as Json;
      if (input["template"] === "flow") out.push([`${folder}/${file}`, input]);
    }
  };
  add("examples", (f) => f.startsWith("flow-"));
  add("test/fixtures/model-written", () => true);
  add("test/fixtures/review-picture", () => true);
  return out;
}

function zooms(input: Json): { step: number; zoom: number }[] {
  const host = new FakeHost(PICTURE.width, PICTURE.height);
  const container = host.container();
  const viz = createVizWithHost(host, container, input, { step: -1 });
  host.frame();
  const out: { step: number; zoom: number }[] = [];
  const read = (step: number) => {
    const transform = container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
    const match = /scale\(([-\d.e]+)/.exec(transform);
    out.push({ step, zoom: match ? Number(match[1]) : 1 });
  };
  read(-1);
  const steps = input["steps"] as Json[];
  steps.forEach((step, n) => {
    if (typeof step["open"] === "string" && step["camera"] === undefined) {
      viz.seek(n, 60000);
      read(n);
    }
  });
  viz.destroy();
  host.window.close();
  return out;
}

describe("review 3: a scene that passes the size budget is drawn at 11 px at all, in 1280 by 720 (3.9, section 13)", () => {
  it.each(scenes())("%s", { timeout: 60000 }, (_name, input) => {
    const result = validateScene(input);
    if (!result.ok) return;
    const over = result.warnings.some((w) => w.message.includes("label sizes"));
    const drawn = zooms(input).map(({ step, zoom }) => ({ step, px: Number((Math.min(zoom, PICTURE.maxScale) * SMALLEST_LABEL).toFixed(3)) }));
    const smallest = Math.min(...drawn.map((d) => d.px));
    if (!over) expect(drawn.filter((d) => d.px < PICTURE.minText - 1e-6)).toEqual([]);
    else expect(smallest).toBeLessThan(PICTURE.minText + 0.25);
  });
});
