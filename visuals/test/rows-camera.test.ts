import { describe, expect, it } from "vitest";
import { Program } from "../src/core/program.js";
import { createVizFromProgram } from "../src/runtime/viz.js";
import { FakeHost } from "./host.js";
import { RowsEngine, ROWS, type RowsScene } from "./rows-template.js";

// The camera rides rows that a template's own action moves (SPEC 3.10 point 13, ARCHITECTURE 4.1 row 13),
// with no `camera` action: the tree template relies on this.

const scene: RowsScene = {
  version: 1,
  template: "rows",
  title: "Rows",
  rows: ["a", "b", "c", "d"],
  frame: ["c"],
  steps: [{}, { open: "a" }, { open: null }, {}],
};

function setup() {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const program = new Program(scene, (s) => new RowsEngine(s as RowsScene));
  const viz = createVizFromProgram(host, container, program, { step: 0, motion: "full" });
  host.frame();
  return { host, container, viz, program };
}

function onScreen(container: HTMLElement, id: string): { x: number; y: number; world: number } {
  const [tx = 0, ty = 0, s = 1] = [...(container.querySelector(".rv-world")?.getAttribute("transform") ?? "").matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const rect = container.querySelector(`rect[data-id="${id}"]`);
  const x = Number(rect?.getAttribute("x")) + Number(rect?.getAttribute("width")) / 2;
  const y = Number(rect?.getAttribute("y")) + Number(rect?.getAttribute("height")) / 2;
  return { x: tx + s * x, y: ty + s * y, world: y };
}

describe("a template's rows carry the camera (3.10 point 13)", () => {
  it("opening a row above the framed one has its own action and no camera action", () => {
    const { program } = setup();
    expect(program.timeline(1).actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`)).toEqual(["rows 0+800"]);
    expect(program.timeline(2).actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`)).toEqual(["rows 0+800"]);
  });

  it("while the rows move, the framed row stays where it is on screen, sought or played", () => {
    const { host, container, viz } = setup();
    const before = onScreen(container, "c");
    const sought = [0, 200, 400, 600, 800, 2000].map((t) => {
      viz.seek(1, t);
      return onScreen(container, "c");
    });
    expect(sought[sought.length - 1]!.world - before.world).toBeCloseTo(ROWS.detail, 6);
    for (const point of sought) {
      expect(point.x).toBeCloseTo(before.x, 1);
      expect(point.y).toBeCloseTo(before.y, 1);
    }
    viz.seek(2, 0);
    void viz.setStep(3);
    viz.seek(1, 0);
    void viz.setStep(2);
    const played: { x: number; y: number; world: number }[] = [];
    for (let i = 0; i < 60; i++) {
      host.frame(16);
      played.push(onScreen(container, "c"));
    }
    expect(played[0]!.world).not.toBeCloseTo(played[played.length - 1]!.world, 0);
    for (const point of played) {
      expect(point.x).toBeCloseTo(before.x, 1);
      expect(point.y).toBeCloseTo(before.y, 1);
    }
    viz.destroy();
    host.window.close();
  });
});
