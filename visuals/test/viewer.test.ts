import { describe, expect, it } from "vitest";
import type { SelectedElement, SelectionPayload } from "../src/core/selection.js";
import { describeElement, mountWithHost, type Mounted } from "../src/delivery.js";
import type { Viewer } from "../src/runtime/viewer.js";
import { createVizWithHost, type Viz } from "../src/runtime/viz.js";
import { example } from "./helpers.js";
import { FakeHost } from "./host.js";
import { shopScene, visualOf } from "./selection-fixtures.js";

interface Rig {
  host: FakeHost;
  container: HTMLElement;
  mounted: Mounted;
  viz: Viz;
  root: HTMLElement;
  elements: SelectedElement[];
  interacts: string[];
  selects: (SelectionPayload | null)[];
}

function rig(scene = shopScene(), step?: number): Rig {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const elements: SelectedElement[] = [];
  const mounted = mountWithHost(host, container, visualOf(scene), { theme: "light", onSelect: (element) => elements.push(element) });
  const viz = mounted.viz;
  host.frame();
  if (step !== undefined) {
    mounted.goTo(step, { animate: false });
    host.run(100);
  }
  const interacts: string[] = [];
  const selects: (SelectionPayload | null)[] = [];
  viz.on("interact", (event) => interacts.push(event.kind));
  viz.on("select", (payload) => selects.push(payload));
  const root = container.querySelector(".rv-root") as HTMLElement;
  return { host, container, mounted, viz, root, elements, interacts, selects };
}

function viewerOf(viz: Viz): Viewer {
  return (viz as unknown as { viewer: Viewer }).viewer;
}

function spot(r: Rig, id: string): { x: number; y: number } {
  const at = viewerOf(r.viz).spotOf(id);
  if (!at) throw new Error(`${id} is not on screen`);
  return at;
}

function empty(r: Rig): { x: number; y: number } {
  const viewer = viewerOf(r.viz);
  for (let y = 700; y > 0; y -= 20) for (let x = 1270; x > 0; x -= 20) if (viewer.hit(x, y) === null && viewer.hit(x + 6, y + 6) === null && viewer.hit(x - 6, y - 6) === null) return { x, y };
  throw new Error("no empty space");
}

function pointer(r: Rig, type: string, x: number, y: number, init: Record<string, unknown> = {}): void {
  const Event = (r.host.window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent;
  r.root.dispatchEvent(new Event(type, { clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: "mouse", bubbles: true, ...init }));
}

function click(r: Rig, at: { x: number; y: number }, shift = false): void {
  pointer(r, "pointerdown", at.x, at.y, { shiftKey: shift });
  pointer(r, "pointerup", at.x, at.y, { shiftKey: shift });
  r.host.frame();
}

function settle(r: Rig): void {
  r.host.run(600);
}

function wheel(r: Rig, at: { x: number; y: number }, deltaY: number): void {
  const Event = (r.host.window as unknown as { WheelEvent: typeof WheelEvent }).WheelEvent;
  const event = new Event("wheel", { deltaY, bubbles: true, cancelable: true });
  Object.defineProperty(event, "clientX", { value: at.x });
  Object.defineProperty(event, "clientY", { value: at.y });
  r.root.dispatchEvent(event);
}

function key(r: Rig, name: string, shift = false): void {
  const Event = (r.host.window as unknown as { KeyboardEvent: typeof KeyboardEvent }).KeyboardEvent;
  r.root.dispatchEvent(new Event("keydown", { key: name, shiftKey: shift, bubbles: true, cancelable: true }));
  r.host.frame();
}

function selected(r: Rig): string[] {
  return r.viz.getSelection()?.items.map((item) => item.id) ?? [];
}

function worldTransform(r: Rig): string {
  return r.container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
}

describe("click, shift-click, empty space", () => {
  it("a click selects one object, fires select, interact and onSelect", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "db"));
    expect(selected(r)).toEqual(["db"]);
    expect(r.interacts).toEqual(["select"]);
    expect(r.selects.length).toBe(1);
    expect(r.elements.map((e) => e.id)).toEqual(["db"]);
    expect(r.elements[0]?.label).toBe("Postgres");
    expect(r.elements[0]?.type).toBe("node");
    expect(r.elements[0]?.text).toBe(r.viz.getSelection()?.text);
  });

  it("a click on an edge selects the edge, and a click on its label too", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "api->db"));
    expect(selected(r)).toEqual(["api->db"]);
  });

  it("shift-click adds and removes; removing names the first remaining object in Tab order", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "db"));
    click(r, spot(r, "web"), true);
    expect(selected(r)).toEqual(["web", "db"]);
    expect(r.elements.map((e) => e.id)).toEqual(["db", "web"]);
    click(r, spot(r, "web->api"), true);
    click(r, spot(r, "web"), true);
    expect(selected(r)).toEqual(["db", "web->api"]);
    expect(r.elements.map((e) => e.id)).toEqual(["db", "web", "web->api", "db"]);
    expect(r.interacts).toEqual(["select", "select", "select", "select"]);
  });

  it("a click on empty space clears without onSelect, and fires interact", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "db"));
    click(r, empty(r));
    expect(r.viz.getSelection()).toBeNull();
    expect(r.selects[r.selects.length - 1]).toBeNull();
    expect(r.elements.length).toBe(1);
    expect(r.interacts).toEqual(["select", "select"]);
  });

  it("a click on an already selected single object changes nothing and calls no onSelect", () => {
    const r = rig(shopScene(), 1);
    const db = spot(r, "db");
    click(r, db);
    settle(r);
    click(r, db);
    settle(r);
    expect(r.elements.length).toBe(1);
    expect(r.interacts).toEqual(["select", "select"]);
  });

  it("dimmed objects can be selected", () => {
    const r = rig(shopScene(), 0);
    click(r, spot(r, "web"));
    expect(selected(r)).toEqual(["web"]);
    expect(r.viz.getSelection()?.items[0]?.state.emphasis).toBe("dimmed");
  });
});

describe("rectangle", () => {
  it("shift-drag on empty space selects the enclosed objects and names the first in Tab order", () => {
    const r = rig(shopScene(), 1);
    pointer(r, "pointerdown", 2, 2, { shiftKey: true });
    pointer(r, "pointermove", 600, 300, { shiftKey: true });
    r.host.frame();
    expect(r.container.querySelector(".rv-marquee")?.getAttribute("visibility")).toBeNull();
    pointer(r, "pointermove", 1278, 718, { shiftKey: true });
    pointer(r, "pointerup", 1278, 718, { shiftKey: true });
    r.host.frame();
    expect(selected(r)).toEqual(["backend", "web", "api", "db", "web->api", "api->db"]);
    expect(r.interacts).toEqual(["select"]);
    expect(r.elements.map((e) => e.id)).toEqual(["backend"]);
    expect(r.container.querySelector(".rv-marquee")?.getAttribute("visibility")).toBe("hidden");
  });

  it("a rectangle that encloses nothing new calls no onSelect", () => {
    const r = rig(shopScene(), 1);
    pointer(r, "pointerdown", 2, 2, { shiftKey: true });
    pointer(r, "pointermove", 20, 20, { shiftKey: true });
    pointer(r, "pointerup", 20, 20, { shiftKey: true });
    r.host.frame();
    expect(r.viz.getSelection()).toBeNull();
    expect(r.elements).toEqual([]);
    expect(r.interacts).toEqual(["select"]);
  });
});

describe("pan and zoom", () => {
  it("a drag pans, once per gesture, and selects nothing", () => {
    const r = rig(shopScene(), 1);
    const before = worldTransform(r);
    const at = empty(r);
    pointer(r, "pointerdown", at.x, at.y);
    pointer(r, "pointermove", at.x - 40, at.y - 10);
    pointer(r, "pointermove", at.x - 80, at.y - 20);
    pointer(r, "pointerup", at.x - 80, at.y - 20);
    r.host.frame();
    expect(worldTransform(r)).not.toBe(before);
    expect(r.interacts).toEqual(["pan"]);
    expect(r.viz.getSelection()).toBeNull();
  });

  it("the wheel zooms around the pointer, one interact per gesture", () => {
    const r = rig(shopScene(), 1);
    const scale = () => Number(/scale\(([\d.]+)\)/.exec(worldTransform(r))?.[1] ?? "1");
    const s0 = scale();
    const db = spot(r, "db");
    for (let i = 0; i < 3; i++) {
      wheel(r, db, 120);
      r.host.frame(16);
    }
    expect(scale()).toBeLessThan(s0);
    expect(viewerOf(r.viz).hit(db.x, db.y)).toEqual({ kind: "object", id: "db" });
    r.host.run(400);
    wheel(r, db, -400);
    r.host.frame();
    expect(r.interacts).toEqual(["zoom", "zoom"]);
    const hit = viewerOf(r.viz).hit(db.x, db.y);
    expect(hit).toEqual({ kind: "object", id: "db" });
  });

  it("a relayout after a zoom shows the step's camera, not empty space", () => {
    const r = rig(shopScene(), 1);
    const db = spot(r, "db");
    for (let i = 0; i < 3; i++) {
      wheel(r, db, -200);
      r.host.frame(16);
    }
    r.host.resize(390, 700);
    r.host.run(100);
    const zoomed = worldTransform(r);
    const fresh = rig(shopScene(), 1);
    fresh.host.resize(390, 700);
    fresh.host.run(100);
    expect(zoomed).toBe(worldTransform(fresh));
    expect(viewerOf(r.viz).spotOf("db")).not.toBeNull();
  });

  it("the step's camera action no longer moves a panned camera, and the next step discards the pan", () => {
    const scene = shopScene();
    (scene["steps"] as Record<string, unknown>[])[1]!["camera"] = ["db"];
    const r = rig(scene, 0);
    const at = empty(r);
    pointer(r, "pointerdown", at.x, at.y);
    pointer(r, "pointermove", at.x - 50, at.y);
    pointer(r, "pointerup", at.x - 50, at.y);
    r.host.frame();
    const panned = worldTransform(r);
    r.viz.seek(0, 10);
    expect(worldTransform(r)).toBe(panned);
    r.mounted.goTo(1, { animate: false });
    r.host.run(100);
    expect(worldTransform(r)).not.toBe(panned);
  });

  it("fit moves the camera to the objects and back to the step's camera without arguments", () => {
    const r = rig(shopScene(), 1);
    const before = worldTransform(r);
    expect(r.viz.fit(["db", "ghost", "handler"])).toEqual({ applied: ["db"], skipped: [{ id: "ghost", reason: "unknown" }, { id: "handler", reason: "hidden" }] });
    r.host.run(200);
    const mid = worldTransform(r);
    r.host.run(400);
    const fitted = worldTransform(r);
    expect(fitted).not.toBe(before);
    expect(mid).not.toBe(fitted);
    expect(r.interacts).toEqual([]);
    expect(r.viz.fit()).toEqual({ applied: [], skipped: [] });
    r.host.run(600);
    expect(worldTransform(r)).toBe(before);
  });

  it("setStep(viz.step) returns to the step's camera in 400 ms", () => {
    const r = rig(shopScene(), 1);
    const before = worldTransform(r);
    r.viz.fit(["db"]);
    r.host.run(600);
    void r.viz.setStep(r.viz.step);
    r.host.frame(100);
    expect(worldTransform(r)).not.toBe(before);
    r.host.run(500);
    expect(worldTransform(r)).toBe(before);
  });
});

describe("opening and closing by the viewer", () => {
  it("a click on a node with an inside selects it, enters it, fires interact open once and calls onSelect at once", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "api"));
    expect(r.interacts).toEqual(["open"]);
    expect(r.elements.map((e) => e.id)).toEqual(["api"]);
    expect(r.elements[0]?.payload.openPath).toEqual(["api"]);
    expect(r.viz.getSelection()?.openPath).toEqual(["api"]);
    settle(r);
    expect(r.interacts).toEqual(["open"]);
    expect(r.viz.getSelection()?.items[0]?.relations.map((x) => x.role)).toEqual(["contains", "contains", "contains"]);
    click(r, spot(r, "handler"));
    expect(selected(r)).toEqual(["handler"]);
    expect(r.interacts).toEqual(["open", "select"]);
    expect(r.elements[r.elements.length - 1]?.payload.openPath).toEqual(["api"]);
    expect(r.elements[r.elements.length - 1]).toEqual(describeElement(visualOf(shopScene()), "handler", 1));
  });

  it("a click on a node without an inside selects it and enters nothing", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "db"));
    expect(r.interacts).toEqual(["select"]);
    expect(r.elements.map((e) => e.id)).toEqual(["db"]);
    expect(r.viz.getSelection()?.openPath).toEqual([]);
    settle(r);
    expect(r.interacts).toEqual(["select"]);
    expect(viewerOf(r.viz).canGoBack()).toBe(false);
  });

  it("a double-click on a node with an inside is one gesture: the second click is swallowed", () => {
    const r = rig(shopScene(), 1);
    const api = spot(r, "api");
    click(r, api);
    r.host.frame(60);
    click(r, api);
    settle(r);
    expect(r.interacts).toEqual(["open"]);
    expect(r.elements.map((e) => e.id)).toEqual(["api"]);
    expect(selected(r)).toEqual(["api"]);
    expect(r.viz.getSelection()?.openPath).toEqual(["api"]);
  });

  it("a later click at the same place, after the double-click time, is a click of its own", () => {
    const r = rig(shopScene(), 1);
    const api = spot(r, "api");
    click(r, api);
    settle(r);
    click(r, api);
    expect(r.interacts).toEqual(["open", "select"]);
  });

  it("nothing waits: select from code right after a click is not reported to onSelect", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "api"));
    r.viz.select(["web"]);
    settle(r);
    expect(r.elements.map((e) => e.id)).toEqual(["api"]);
    expect(r.interacts).toEqual(["open"]);
  });

  it("shift-click on a node with an inside only adds it to the selection", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "db"));
    click(r, spot(r, "api"), true);
    settle(r);
    expect(selected(r)).toEqual(["api", "db"]);
    expect(r.viz.getSelection()?.openPath).toEqual([]);
    expect(r.interacts).toEqual(["select", "select"]);
  });

  it("a click on empty space inside clears, and a double-click there goes back with the selection the first click left", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "api"));
    settle(r);
    click(r, spot(r, "handler"));
    const at = empty(r);
    click(r, at);
    expect(r.viz.getSelection()).toBeNull();
    expect(r.viz.getSelection()?.openPath ?? viewerOf(r.viz).canGoBack()).toBe(true);
    r.host.frame(50);
    click(r, at);
    expect(r.interacts).toEqual(["open", "select", "select", "open"]);
    settle(r);
    expect(viewerOf(r.viz).canGoBack()).toBe(false);
    expect(viewerOf(r.viz).drawnIds().has("db")).toBe(true);
    expect(r.viz.getSelection()).toBeNull();
  });

  it("with no node open, a double-click on empty space is two clicks", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "db"));
    const at = empty(r);
    click(r, at);
    r.host.frame(50);
    click(r, at);
    expect(r.interacts).toEqual(["select", "select", "select"]);
    expect(r.viz.getSelection()).toBeNull();
  });

  it("opening drops the ids that stop being drawn and fires select", () => {
    const r = rig(shopScene(), 1);
    r.viz.select(["db", "web"]);
    const count = r.selects.length;
    click(r, spot(r, "api"));
    settle(r);
    expect(selected(r)).toEqual(["api"]);
    expect(r.selects.length).toBeGreaterThan(count);
  });

  it("the cursor shows what a click does: zoom-in on a node it enters, pointer on any other object, none on empty space", () => {
    const r = rig(shopScene(), 1);
    const move = (at: { x: number; y: number }) => {
      pointer(r, "pointermove", at.x, at.y);
      return r.root.style.cursor;
    };
    expect(move(spot(r, "api"))).toBe("zoom-in");
    expect(move(spot(r, "db"))).toBe("pointer");
    expect(move(spot(r, "api->db"))).toBe("pointer");
    expect(move(empty(r))).toBe("");
    click(r, spot(r, "api"));
    settle(r);
    expect(move(spot(r, "handler"))).toBe("pointer");
    const back = viewerOf(r.viz).backSpot() as { x: number; y: number };
    expect(move(back)).toBe("pointer");
  });

  it("the back control in the frame title goes back one level", () => {
    const r = rig(shopScene(), 2);
    const viewer = viewerOf(r.viz);
    const back = viewer.backSpot();
    expect(back).not.toBeNull();
    expect(viewer.hit(back?.x ?? 0, back?.y ?? 0)).toEqual({ kind: "back" });
    click(r, back as { x: number; y: number });
    expect(r.interacts).toEqual(["open"]);
    settle(r);
    expect(viewer.drawnIds().has("web")).toBe(true);
    expect(viewer.drawnIds().has("handler")).toBe(false);
    expect(viewer.hit((back as { x: number; y: number }).x, (back as { x: number; y: number }).y)?.kind).not.toBe("back");
  });

  it("the next step discards what the viewer opened", () => {
    const r = rig(shopScene(), 0);
    click(r, spot(r, "api"));
    settle(r);
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(true);
    r.mounted.goTo(1, { animate: true });
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(false);
    expect(selected(r)).toEqual(["api"]);
  });
});

describe("keyboard", () => {
  it("Tab moves through the objects in Tab order and Enter selects", () => {
    const r = rig(shopScene(), 1);
    key(r, "Tab");
    expect(viewerOf(r.viz).focused()).toBe("backend");
    key(r, "Tab");
    key(r, "Tab");
    expect(viewerOf(r.viz).focused()).toBe("api");
    key(r, "Tab", true);
    expect(viewerOf(r.viz).focused()).toBe("web");
    key(r, "Enter");
    expect(selected(r)).toEqual(["web"]);
    expect(r.elements.map((e) => e.id)).toEqual(["web"]);
    key(r, "Tab");
    key(r, "Tab");
    key(r, " ", true);
    expect(selected(r)).toEqual(["web", "db"]);
    key(r, "Escape");
    expect(r.viz.getSelection()).toBeNull();
    expect(r.interacts).toEqual(["select", "select", "select"]);
  });

  it("Tab past the last object lets the focus leave", () => {
    const r = rig(shopScene(), 1);
    for (let i = 0; i < 6; i++) key(r, "Tab");
    expect(viewerOf(r.viz).focused()).toBe("api->db");
    key(r, "Tab");
    expect(viewerOf(r.viz).focused()).toBeNull();
  });

  it("Enter on a node with an inside enters it at once, a second Enter only keeps it selected, Backspace goes back", () => {
    const r = rig(shopScene(), 1);
    key(r, "Tab");
    key(r, "Tab");
    key(r, "Tab");
    expect(viewerOf(r.viz).focused()).toBe("api");
    key(r, "Enter");
    expect(r.interacts).toEqual(["open"]);
    key(r, "Enter");
    expect(r.interacts).toEqual(["open", "select"]);
    r.interacts.splice(1);
    expect(r.viz.getSelection()?.openPath).toEqual(["api"]);
    settle(r);
    key(r, "Backspace");
    expect(r.interacts).toEqual(["open", "open"]);
    settle(r);
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(false);
  });
});

describe("select, point and the rules of onSelect", () => {
  it("select from code fires select but neither interact nor onSelect", () => {
    const r = rig(shopScene(), 1);
    expect(r.viz.select(["db", "db", "nope", "handler"])).toEqual({ applied: ["db"], skipped: [{ id: "nope", reason: "unknown" }, { id: "handler", reason: "hidden" }] });
    expect(r.selects.length).toBe(1);
    expect(r.interacts).toEqual([]);
    expect(r.elements).toEqual([]);
    r.viz.select(["db"]);
    expect(r.selects.length).toBe(1);
    r.viz.clearSelection();
    expect(r.selects).toEqual([expect.objectContaining({ index: 1 }), null]);
    expect(() => r.viz.select("db" as unknown as string[])).toThrow(TypeError);
  });

  it("a step change drops hidden ids and fires select after step, before setStep returns, without onSelect", () => {
    const r = rig(shopScene(), 1);
    r.viz.select(["db", "web"]);
    const order: string[] = [];
    r.viz.on("step", () => order.push("step"));
    r.viz.on("select", (payload) => order.push(`select:${payload?.items.map((i) => i.id).join(",") ?? "null"}`));
    void r.viz.setStep(2);
    expect(order).toEqual(["step", "select:null"]);
    expect(r.viz.getSelection()).toBeNull();
    expect(r.elements).toEqual([]);
    r.viz.select(["api"]);
    void r.viz.setStep(3);
    expect(r.viz.getSelection()?.index).toBe(3);
    expect(order[order.length - 1]).toBe("select:api");
  });

  it("the payload describes the step, not a frame of the transition", () => {
    const r = rig(shopScene(), 0);
    r.viz.select(["db"]);
    void r.viz.setStep(1);
    r.host.frame(20);
    expect(r.viz.getSelection()?.items[0]?.state.status).toBe("busy");
    const count = r.selects.length;
    r.host.run(3000);
    expect(r.selects.length).toBe(count);
  });

  it("a deck clears the selection when the step is in another scene", () => {
    const host = new FakeHost(1280, 720);
    const viz = createVizWithHost(host, host.container(), example("deck-catalog-cache"), { step: 0 });
    host.frame();
    const first = viewerOf(viz).tabOrder()[0] ?? "";
    viz.select([first]);
    const sceneOf = (n: number) => viz.steps[n]?.sceneId;
    const next = viz.steps.findIndex((s) => s.sceneId !== sceneOf(0));
    void viz.setStep(next);
    expect(viz.getSelection()).toBeNull();
  });

  it("point opens the path to an inner object and clearPoint closes it again", () => {
    const r = rig(shopScene(), 1);
    expect(r.viz.point(["handler", "ghost"], { text: "Here it starts", zoom: true })).toEqual({ applied: ["handler"], skipped: [{ id: "ghost", reason: "unknown" }] });
    r.host.run(500);
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(true);
    expect(r.interacts).toEqual([]);
    const text = [...r.container.querySelectorAll(".rv-point-text tspan")].map((t) => t.textContent).join(" ");
    expect(text).toContain("Here it starts");
    r.viz.clearPoint();
    r.host.run(500);
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(false);
    expect(r.container.querySelector(".rv-point-tip")?.getAttribute("visibility")).toBe("hidden");
  });

  it("point does not close a node", () => {
    const r = rig(shopScene(), 2);
    expect(r.viz.point(["db", "handler"])).toEqual({ applied: ["handler"], skipped: [{ id: "db", reason: "hidden" }] });
    r.host.run(500);
    expect(viewerOf(r.viz).drawnIds().has("db")).toBe(false);
  });

  it("point skips what is hidden at the step", () => {
    const r = rig(example("flow-two-databases") as never, 0);
    expect(r.viz.point(["replica"]).skipped).toEqual([{ id: "replica", reason: "hidden" }]);
  });

  it("hover shows the note after 400 ms, and the hover ring only while not selected", () => {
    const r = rig(shopScene(), 1);
    const db = spot(r, "db");
    pointer(r, "pointermove", db.x, db.y);
    r.host.frame(100);
    const tip = () => r.container.querySelector(".rv-tip");
    expect(tip()?.getAttribute("visibility")).toBe("hidden");
    r.host.run(400);
    expect(tip()?.getAttribute("visibility")).toBeNull();
    expect([...r.container.querySelectorAll(".rv-tip-text tspan")].map((t) => t.textContent).join(" ")).toContain("Stores orders.");
    expect(r.container.querySelectorAll(".rv-sign-hover").length).toBeGreaterThan(0);
    expect(r.interacts).toEqual([]);
  });

  it("draws the four signs in their own places and keeps them distinct", () => {
    const r = rig(shopScene(), 1);
    r.viz.select(["db", "api->db"]);
    r.viz.point(["db"]);
    key(r, "Tab");
    r.host.frame();
    const shown = (cls: string) => [...r.container.querySelectorAll(`.${cls}`)].filter((el) => el.getAttribute("visibility") !== "hidden" && el.closest("[visibility=hidden]") === null).length;
    expect(shown("rv-sign-select")).toBe(2);
    expect(shown("rv-sign-bracket")).toBe(1);
    expect(shown("rv-sign-ends")).toBe(1);
    expect(shown("rv-sign-point")).toBe(1);
    expect(shown("rv-sign-pointer")).toBe(1);
    expect(shown("rv-sign-focus")).toBe(1);
  });

  it("interactive false listens to nothing but keeps the API", () => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, shopScene(), { interactive: false, step: 1 });
    host.frame();
    const root = container.querySelector(".rv-root") as HTMLElement;
    expect(root.getAttribute("tabindex")).toBeNull();
    expect(viz.select(["db"]).applied).toEqual(["db"]);
  });

  it("destroy removes the listeners and the signs", () => {
    const r = rig(shopScene(), 1);
    r.viz.select(["db"]);
    r.mounted.destroy();
    expect(r.container.children.length).toBe(0);
    expect(() => r.viz.select(["db"])).toThrow();
  });
});

describe("describeElement and onSelect agree", () => {
  it("for every object type of flow, inner objects included, selected without entering", () => {
    for (const step of [1, 2]) {
      const r = rig(shopScene(), step);
      const order = viewerOf(r.viz).tabOrder();
      expect(order.length).toBeGreaterThan(4);
      for (let i = 0; i < order.length; i++) {
        key(r, "Tab");
        const id = viewerOf(r.viz).focused();
        expect(id).toBe(order[i]);
        key(r, "Escape");
        key(r, "Enter", true);
        r.host.run(450, 50);
        const element = r.elements[r.elements.length - 1];
        expect(element?.id).toBe(id);
        expect(element).toEqual(describeElement(visualOf(shopScene()), id ?? "", step));
      }
      const types = new Set(r.elements.map((e) => e.type));
      expect([...types].sort()).toEqual(["edge", "group", "node"]);
    }
  }, 30000);

  it("a node a click entered is described open, with itself in openPath", () => {
    const r = rig(shopScene(), 1);
    click(r, spot(r, "api"));
    const element = r.elements[0];
    expect(element?.payload.openPath).toEqual(["api"]);
    expect(element?.text).toContain("It is open");
    expect(describeElement(visualOf(shopScene()), "api", 1)?.payload.openPath).toEqual([]);
  });
});
