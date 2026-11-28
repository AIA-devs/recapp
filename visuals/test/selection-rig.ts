import { expect, it } from "vitest";
import { describeIn, scopeAt, type SelectedElement, type SelectionPayload, type SelectionScope } from "../src/core/selection.js";
import { describeElement, mountWithHost, type Mounted } from "../src/delivery.js";
import type { Viewer } from "../src/runtime/viewer.js";
import type { Viz } from "../src/runtime/viz.js";
import { programOf, validateScene } from "../src/scenes.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { visualOf } from "./selection-fixtures.js";

export function scopeOf(input: unknown, index: number): SelectionScope {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const program = programOf(result.value);
  const entry = program.sceneOf(index);
  const source = entry.engine.selection;
  if (!source) throw new Error("no selection source");
  return scopeAt(entry.scene, source, { index, step: index >= 0 ? program.at(index).step : -1, sceneNumber: entry.index + 1, sceneCount: program.scenes.length });
}

export function order(input: unknown, index: number): string[] {
  const scope = scopeOf(input, index);
  return scope.source.order(scope.drawn);
}

export function described(scene: Json, id: string, step: number): { element: SelectedElement; item: SelectionPayload["items"][number] } {
  const element = describeElement(visualOf(scene), id, step);
  if (!element) throw new Error(`no element ${id} at ${String(step)}`);
  const item = element.payload.items[0];
  if (!item) throw new Error("no item");
  return { element, item };
}

export interface Rig {
  host: FakeHost;
  mounted: Mounted;
  viz: Viz;
  root: HTMLElement;
  elements: SelectedElement[];
  interacts: string[];
  selects: (SelectionPayload | null)[];
}

export function rig(scene: Json, step: number): Rig {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const elements: SelectedElement[] = [];
  const mounted = mountWithHost(host, container, visualOf(scene), { theme: "light", onSelect: (element) => elements.push(element) });
  host.frame();
  mounted.goTo(step, { animate: false });
  host.run(100);
  const interacts: string[] = [];
  const selects: (SelectionPayload | null)[] = [];
  mounted.viz.on("interact", (event) => interacts.push(event.kind));
  mounted.viz.on("select", (payload) => selects.push(payload));
  const root = container.querySelector(".rv-root") as HTMLElement;
  return { host, mounted, viz: mounted.viz, root, elements, interacts, selects };
}

export function viewerOf(viz: Viz): Viewer {
  return (viz as unknown as { viewer: Viewer }).viewer;
}

export function spot(r: Rig, id: string): { x: number; y: number } {
  const at = viewerOf(r.viz).spotOf(id);
  if (!at) throw new Error(`${id} is not on screen`);
  return at;
}

export function empty(r: Rig): { x: number; y: number } {
  const viewer = viewerOf(r.viz);
  for (let y = 700; y > 0; y -= 20) for (let x = 1270; x > 0; x -= 20) if (viewer.hit(x, y) === null && viewer.hit(x + 6, y + 6) === null && viewer.hit(x - 6, y - 6) === null) return { x, y };
  throw new Error("no empty space");
}

export function pointer(r: Rig, type: string, x: number, y: number, shift: boolean): void {
  const Event = (r.host.window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent;
  r.root.dispatchEvent(new Event(type, { clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: "mouse", bubbles: true, shiftKey: shift }));
}

export function click(r: Rig, at: { x: number; y: number }, shift = false): void {
  pointer(r, "pointerdown", at.x, at.y, shift);
  pointer(r, "pointerup", at.x, at.y, shift);
  r.host.frame();
  r.host.run(500);
}

export function key(r: Rig, name: string, shift = false): void {
  const Event = (r.host.window as unknown as { KeyboardEvent: typeof KeyboardEvent }).KeyboardEvent;
  r.root.dispatchEvent(new Event("keydown", { key: name, shiftKey: shift, bubbles: true, cancelable: true }));
  r.host.frame();
}

export function selected(r: Rig): string[] {
  return r.viz.getSelection()?.items.map((item) => item.id) ?? [];
}

export function describesEveryObject(name: string): void {
  const scene = example(name);
  const visual = visualOf(scene);
  const steps = (scene["steps"] as unknown[]).length;
  for (let step = -1; step < steps; step++) {
    const scope = scopeOf(scene, step);
    for (const id of scope.drawn) {
      const element = describeIn(scope, id);
      expect(element?.id, `${name} ${id} ${String(step)}`).toBe(id);
      expect(element?.text.length).toBeGreaterThan(20);
      expect(JSON.parse(JSON.stringify(element?.payload))).toEqual(element?.payload);
      expect(describeElement(visual, id, step)).toEqual(element);
    }
  }
}

export function viewerChecks(scene: () => Json, step: number, first: string, second: string, hidden: string): void {
  it("a click selects, shift-click adds and removes, empty space and Escape clear", () => {
    const r = rig(scene(), step);
    click(r, spot(r, first));
    expect(selected(r)).toEqual([first]);
    expect(r.interacts).toEqual(["select"]);
    expect(r.elements.map((e) => e.id)).toEqual([first]);
    expect(r.elements[0]).toEqual(describeElement(visualOf(scene()), first, step));
    click(r, spot(r, second), true);
    expect(new Set(selected(r))).toEqual(new Set([first, second]));
    expect(r.elements.map((e) => e.id)).toEqual([first, second]);
    click(r, spot(r, first), true);
    expect(selected(r)).toEqual([second]);
    click(r, empty(r));
    expect(r.viz.getSelection()).toBeNull();
    click(r, spot(r, first));
    key(r, "Escape");
    expect(r.viz.getSelection()).toBeNull();
    expect(r.selects[r.selects.length - 1]).toBeNull();
    expect(r.interacts.every((kind) => kind === "select")).toBe(true);
  });

  it("the cursor shows that a click selects, and hover draws its sign", () => {
    const r = rig(scene(), step);
    const at = spot(r, first);
    pointer(r, "pointermove", at.x, at.y, false);
    r.host.frame();
    expect(r.root.style.cursor).toBe("pointer");
    expect(r.root.querySelectorAll(".rv-sign-hover").length).toBeGreaterThan(0);
    const out = empty(r);
    pointer(r, "pointermove", out.x, out.y, false);
    r.host.frame();
    expect(r.root.style.cursor).toBe("");
  });

  it("Tab moves through the Tab order and Enter selects as a click, Shift-Enter as a shift-click", () => {
    const r = rig(scene(), step);
    const tabOrder = viewerOf(r.viz).tabOrder();
    key(r, "Tab");
    expect(viewerOf(r.viz).focused()).toBe(tabOrder[0]);
    key(r, "Tab");
    expect(viewerOf(r.viz).focused()).toBe(tabOrder[1]);
    key(r, "Enter");
    expect(selected(r)).toEqual([tabOrder[1]]);
    key(r, "Tab", true);
    key(r, " ", true);
    expect(selected(r)).toEqual([tabOrder[0], tabOrder[1]]);
    expect(r.elements.map((e) => e.id)).toEqual([tabOrder[1], tabOrder[0]]);
  });

  it("select, fit and point from code skip what is not drawn; no interact, no onSelect", () => {
    const r = rig(scene(), step);
    expect(r.viz.select([first, hidden, "ghost"])).toEqual({ applied: [first], skipped: [{ id: hidden, reason: hidden.includes("->") ? "unknown" : "hidden" }, { id: "ghost", reason: "unknown" }] });
    expect(selected(r)).toEqual([first]);
    expect(r.viz.fit([second]).applied).toEqual([second]);
    expect(r.viz.point([second], { text: "Here", zoom: true }).applied).toEqual([second]);
    r.host.run(600);
    expect(r.root.querySelectorAll(".rv-sign-pointer").length).toBeGreaterThan(0);
    r.viz.clearPoint();
    expect(selected(r)).toEqual([first]);
    expect(r.interacts).toEqual([]);
    expect(r.elements).toEqual([]);
  });
}

function worldOf(r: Rig): string {
  return r.root.querySelector(".rv-world")?.getAttribute("transform") ?? "";
}

export function shown(root: Element, selector: string): number {
  const visible = (el: Element | null): boolean => el === null || (el.getAttribute("visibility") !== "hidden" && visible(el.parentElement));
  return [...root.querySelectorAll(selector)].filter((el) => visible(el)).length;
}

function onScreen(r: Rig, id: string): boolean {
  const at = viewerOf(r.viz).spotOf(id);
  return at !== null && at.x >= 0 && at.x <= 1280 && at.y >= 0 && at.y <= 720;
}

export function agentChecks(scene: () => Json, step: number, first: string, second: string): void {
  it("the agent selects from code: the sign is drawn and select carries the full payload, with no interact and no onSelect", () => {
    const r = rig(scene(), step);
    const camera = worldOf(r);
    expect(r.viz.select([first])).toEqual({ applied: [first], skipped: [] });
    r.host.frame();
    expect(shown(r.root, ".rv-sign-select, .rv-sign-bracket")).toBeGreaterThan(0);
    expect(r.selects).toHaveLength(1);
    expect(r.selects[0]).toEqual(describeElement(visualOf(scene()), first, step)?.payload);
    expect(r.selects[0]?.text).toContain(`(id ${first})`);
    expect(worldOf(r)).toBe(camera);
    expect(r.interacts).toEqual([]);
    expect(r.elements).toEqual([]);
  });

  it("the agent points with zoom: the object comes into view, the selection stays, clearPoint returns the camera", () => {
    const r = rig(scene(), step);
    const camera = worldOf(r);
    r.viz.select([first]);
    const count = r.selects.length;
    expect(r.viz.point([second], { text: "This one", zoom: true })).toEqual({ applied: [second], skipped: [] });
    r.host.run(600);
    expect(worldOf(r)).not.toBe(camera);
    expect(onScreen(r, second)).toBe(true);
    expect(shown(r.root, ".rv-sign-pointer")).toBe(1);
    expect(selected(r)).toEqual([first]);
    expect(r.selects).toHaveLength(count);
    r.viz.clearPoint();
    r.host.run(600);
    expect(worldOf(r)).toBe(camera);
    expect(shown(r.root, ".rv-sign-pointer")).toBe(0);
    expect(selected(r)).toEqual([first]);
    expect(r.interacts).toEqual([]);
    expect(r.elements).toEqual([]);
  });

  it("a step change clears the pointing and returns the camera", () => {
    const r = rig(scene(), step);
    r.viz.point([second], { text: "This one", zoom: true });
    r.host.run(600);
    const target = step + 1 < r.viz.steps.length ? step + 1 : step - 1;
    r.mounted.goTo(target, { animate: false });
    r.host.run(600);
    expect(shown(r.root, ".rv-sign-pointer")).toBe(0);
    expect(r.root.querySelector(".rv-point-tip")?.getAttribute("visibility")).toBe("hidden");
  });

  it("open from code opens nothing in this template and says why", () => {
    const r = rig(scene(), step);
    expect(r.viz.open(first)).toEqual({ applied: [], skipped: [{ id: first, reason: "no-inside" }] });
    expect(r.viz.open("ghost")).toEqual({ applied: [], skipped: [{ id: "ghost", reason: "unknown" }] });
    expect(r.viz.open(null)).toEqual({ applied: [], skipped: [] });
    expect(r.selects).toEqual([]);
    expect(r.interacts).toEqual([]);
  });
}
