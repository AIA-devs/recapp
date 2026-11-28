import { describe, expect, it } from "vitest";
import { mountWithHost, type Mounted } from "../src/delivery.js";
import { OPEN_MS, type Viewer } from "../src/runtime/viewer.js";
import type { Viz } from "../src/runtime/viz.js";
import { FakeHost } from "./host.js";
import { shopScene, visualOf } from "./selection-fixtures.js";

interface Rig {
  host: FakeHost;
  mounted: Mounted;
  viz: Viz;
  root: HTMLElement;
  log: string[];
}

function rig(step: number, reduced = false): Rig {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const mounted = mountWithHost(host, container, visualOf(shopScene()), { theme: "light" });
  host.frame();
  if (reduced) mounted.viz.setMotion("reduced");
  mounted.goTo(step, { animate: false });
  host.run(200);
  const log: string[] = [];
  mounted.viz.on("select", (payload) => log.push(payload === null ? "select null" : `select ${payload.items.map((item) => item.id).join(",")} [${payload.openPath.join(",")}]`));
  mounted.viz.on("place", (place) => log.push(place === null ? "place null" : `place ${place.openPath.map((node) => node.id).join(">")}`));
  const root = container.querySelector(".rv-root") as HTMLElement;
  return { host, mounted, viz: mounted.viz, root, log };
}

function viewerOf(r: Rig): Viewer {
  return (r.viz as unknown as { viewer: Viewer }).viewer;
}

function world(r: Rig): string {
  return r.root.querySelector(".rv-world")?.getAttribute("transform") ?? "";
}

function moving(r: Rig): { from: string | null; offset: number; start: number | null } | null {
  return (viewerOf(r) as unknown as { openMove: { from: string | null; offset: number; start: number | null } | null }).openMove;
}

function opened(r: Rig, id: string): boolean {
  const node = [...r.root.querySelectorAll(`[data-id="${id}"]`)].find((element) => element.closest('[visibility="hidden"]') === null);
  return node !== undefined;
}

function click(r: Rig, id: string): void {
  const at = viewerOf(r).spotOf(id);
  if (!at) throw new Error(`${id} is not on screen`);
  const Event = (r.host.window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent;
  for (const type of ["pointerdown", "pointerup"]) r.root.dispatchEvent(new Event(type, { clientX: at.x, clientY: at.y, pointerId: 1, button: 0, pointerType: "mouse", bubbles: true }));
}

function back(r: Rig): void {
  const at = viewerOf(r).backSpot();
  if (!at) throw new Error("no back control");
  const Event = (r.host.window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent;
  for (const type of ["pointerdown", "pointerup"]) r.root.dispatchEvent(new Event(type, { clientX: at.x, clientY: at.y, pointerId: 1, button: 0, pointerType: "mouse", bubbles: true }));
}

function key(r: Rig, name: string): void {
  const Event = (r.host.window as unknown as { KeyboardEvent: typeof KeyboardEvent }).KeyboardEvent;
  r.root.dispatchEvent(new Event("keydown", { key: name, bubbles: true, cancelable: true }));
}

function settled(step: number, open: (r: Rig) => void = () => {}): string {
  const r = rig(step);
  open(r);
  r.host.run(OPEN_MS + 200);
  return world(r);
}

describe("going into a node and out of it is one movement of 800 ms", () => {
  it("a click: the first frame still shows the picture before, the camera moves through the middle, the end is the open node", () => {
    const r = rig(1);
    const before = world(r);
    click(r, "api");
    expect(r.log).toEqual(["select api []", "select api [api]", "place api"]);
    expect(r.viz.getSelection()?.openPath).toEqual(["api"]);
    expect(r.viz.getPlace()?.openPath.map((node) => node.id)).toEqual(["api"]);
    r.host.frame(120);
    expect(world(r)).toBe(before);
    expect(moving(r)?.start).toBe(r.host.time);
    r.host.run(OPEN_MS / 2);
    const middle = world(r);
    expect(middle).not.toBe(before);
    expect(moving(r)).not.toBeNull();
    r.host.run(OPEN_MS / 2 + 50);
    expect(moving(r)).toBeNull();
    expect(world(r)).not.toBe(middle);
    expect(world(r)).toBe(settled(1, (s) => s.viz.open("api")));
    expect(opened(r, "handler")).toBe(true);
    expect(r.log).toEqual(["select api []", "select api [api]", "place api"]);
  });

  it("the way out takes the same time, backwards, and ends on the step's picture", () => {
    const r = rig(1);
    const before = world(r);
    click(r, "api");
    r.host.run(OPEN_MS + 100);
    r.log.splice(0);
    back(r);
    expect(r.log).toEqual(["select api []", "place null"]);
    r.host.run(OPEN_MS / 2);
    expect(moving(r)).not.toBeNull();
    expect(world(r)).not.toBe(before);
    r.host.run(OPEN_MS / 2 + 100);
    expect(moving(r)).toBeNull();
    expect(world(r)).toBe(before);
    expect(opened(r, "handler")).toBe(false);
  });

  it("open and open(null) from code move as a click does", () => {
    const r = rig(1);
    const before = world(r);
    r.viz.open("api");
    r.host.frame();
    expect(world(r)).toBe(before);
    r.host.run(OPEN_MS / 2);
    expect(moving(r)).not.toBeNull();
    r.host.run(OPEN_MS / 2 + 50);
    expect(moving(r)).toBeNull();
    r.viz.open(null);
    r.host.run(OPEN_MS / 2);
    expect(moving(r)).not.toBeNull();
    r.host.run(OPEN_MS / 2 + 100);
    expect(world(r)).toBe(before);
  });

  it("reduced motion draws the end at once", () => {
    const r = rig(1, true);
    click(r, "api");
    r.host.frame();
    expect(world(r)).toBe(settled(1, (s) => s.viz.open("api")));
    expect(opened(r, "handler")).toBe(true);
  });
});

describe("an interrupted movement ends in the right picture", () => {
  it("Backspace during the way in turns it around from where it is and returns in the time already spent", () => {
    const r = rig(1);
    const before = world(r);
    click(r, "api");
    r.host.frame();
    r.host.run(304);
    key(r, "Backspace");
    expect(moving(r)?.offset).toBeCloseTo(1 - 304 / OPEN_MS, 2);
    expect(r.viz.getPlace()).toBeNull();
    r.host.run(290);
    expect(moving(r)).not.toBeNull();
    r.host.run(40);
    expect(moving(r)).toBeNull();
    expect(world(r)).toBe(before);
    expect(opened(r, "handler")).toBe(false);
  });

  it("the back control, once it shows during the way in, turns it around too", () => {
    const r = rig(1);
    const before = world(r);
    click(r, "api");
    r.host.frame();
    let waited = 0;
    while (viewerOf(r).backSpot() === null && waited < OPEN_MS) {
      r.host.frame();
      waited += 16;
    }
    expect(waited).toBeLessThan(OPEN_MS);
    back(r);
    expect(moving(r)?.offset).toBeGreaterThan(0);
    r.host.run(OPEN_MS);
    expect(moving(r)).toBeNull();
    expect(world(r)).toBe(before);
    expect(opened(r, "handler")).toBe(false);
  });

  it("a second opening during the first ends in the second node", () => {
    const r = rig(1);
    click(r, "api");
    r.host.run(300);
    r.viz.open("api");
    r.viz.open(null);
    r.viz.open("api");
    r.host.run(OPEN_MS + 100);
    expect(moving(r)).toBeNull();
    expect(world(r)).toBe(settled(1, (s) => s.viz.open("api")));
    expect(opened(r, "handler")).toBe(true);
  });

  it("a step change or a seek during the movement draws the new step at once, with nothing left of the view", () => {
    for (const change of ["goTo", "seek"] as const) {
      const r = rig(0);
      click(r, "api");
      r.host.run(300);
      if (change === "goTo") r.mounted.goTo(1, { animate: false });
      else r.viz.seek(1, 5000);
      expect(moving(r)).toBeNull();
      r.host.run(100);
      expect(opened(r, "handler")).toBe(false);
      expect(world(r)).toBe(settled(1));
      expect(r.viz.getPlace()).toBeNull();
    }
  });

  it("a hover note and the agent's bubble are gone from the first frame of the movement", () => {
    const r = rig(1);
    r.viz.point(["db"], { text: "Here" });
    const at = viewerOf(r).spotOf("api");
    if (!at) throw new Error("api is not on screen");
    const Event = (r.host.window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent;
    r.root.dispatchEvent(new Event("pointermove", { clientX: at.x, clientY: at.y, pointerId: 1, pointerType: "mouse", bubbles: true }));
    r.host.run(600);
    expect(r.root.querySelector(".rv-tip")?.getAttribute("visibility") ?? null).not.toBe("hidden");
    r.viz.open("api");
    r.host.frame();
    for (const tip of r.root.querySelectorAll(".rv-point-tip, .rv-tip")) expect(tip.getAttribute("visibility")).toBe("hidden");
  });
});
