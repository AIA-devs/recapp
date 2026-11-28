import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/core/validate.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const ROOT = new URL("../", import.meta.url);

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

function budget(input: unknown) {
  return validateScene(input).warnings.filter((w) => w.message.includes("label sizes"));
}

describe("section 13 under 0.20: callouts lie wholly inside the picture", () => {
  const scenes: [string, Json][] = [
    ["model frontend-time-format", fixture("test/fixtures/model-written/frontend-time-format.json")],
    ["model api-created-at", fixture("test/fixtures/model-written/api-created-at.json")],
    ["r2-callouts-full", fixture("test/fixtures/review-picture/r2-callouts-full.json")],
    ["r2-limit-down", fixture("test/fixtures/review-picture/r2-limit-down.json")],
  ];
  it.each(scenes)("%s, at the end of every step", { timeout: 60000 }, (_name, input) => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, input, { step: -1 });
    host.frame();
    for (let n = 0; n < viz.steps.length; n++) {
      viz.seek(n, viz.steps[n]?.minMs ?? 0);
      for (const box of container.querySelectorAll(".rv-note-box")) {
        const x = Number(box.getAttribute("x"));
        const y = Number(box.getAttribute("y"));
        const w = Number(box.getAttribute("width"));
        const h = Number(box.getAttribute("height"));
        expect(x, `step ${String(n)}`).toBeGreaterThanOrEqual(0);
        expect(y, `step ${String(n)}`).toBeGreaterThanOrEqual(0);
        expect(x + w, `step ${String(n)}`).toBeLessThanOrEqual(1280);
        expect(y + h, `step ${String(n)}`).toBeLessThanOrEqual(720);
      }
    }
    viz.destroy();
  });
});

describe("section 13 under 0.20: a packet is plainly visible for its whole flight", () => {
  it("every packet of the main example is drawn at full opacity at every moment of its flight", { timeout: 60000 }, () => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, example("flow-order-emails"), { step: -1, motion: "full" });
    host.frame();
    let seen = 0;
    for (let n = 0; n < viz.steps.length; n++) {
      for (const action of viz.steps[n]?.actions ?? []) {
        if (action.kind !== "packet") continue;
        for (let ms = action.start; ms < action.start + action.duration; ms += 50) {
          viz.seek(n, ms);
          for (const packet of container.querySelectorAll(".rv-packet")) {
            if (packet.getAttribute("visibility") === "hidden") continue;
            seen++;
            expect(packet.getAttribute("opacity")).toBeNull();
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(50);
    viz.destroy();
  });
});

describe("section 13 under 0.20: compact enough to pass the size budget", () => {
  it.each(["groups-4-down", "groups-4-right", "r2-group-chain", "r2-chain-12-long-right", "r2-chain-12-long-down", "r2-chain-10-right"])("%s passes", (name) => {
    expect(budget(fixture(`test/fixtures/review-picture/${name}.json`))).toEqual([]);
  });
});
