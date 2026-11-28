import type { Rect, SceneView } from "../src/core/template.js";
import { mountWithHost, type Mounted } from "../src/delivery.js";
import type { Viewer } from "../src/runtime/viewer.js";
import type { Viz } from "../src/runtime/viz.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { shopScene, visualOf } from "./selection-fixtures.js";

export interface Rig {
  host: FakeHost;
  container: HTMLElement;
  mounted: Mounted;
  viz: Viz;
  root: HTMLElement;
}

export function rig(step: number, scene: Json = shopScene()): Rig {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const mounted = mountWithHost(host, container, visualOf(scene), { theme: "light" });
  host.frame();
  mounted.goTo(step, { animate: false });
  host.run(100);
  return { host, container, mounted, viz: mounted.viz, root: container.querySelector(".rv-root") as HTMLElement };
}

export function viewerOf(r: Rig): Viewer {
  return (r.viz as unknown as { viewer: Viewer }).viewer;
}

export function lastView(r: Rig): SceneView {
  return (viewerOf(r) as unknown as { last: { view: SceneView } }).last.view;
}

export function spot(r: Rig, id: string): { x: number; y: number } {
  const at = viewerOf(r).spotOf(id);
  if (!at) throw new Error(`${id} is not on screen`);
  return at;
}

export function pointer(r: Rig, type: string, x: number, y: number): void {
  const Event = (r.host.window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent;
  r.root.dispatchEvent(new Event(type, { clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: "mouse", bubbles: true }));
}

export function click(r: Rig, at: { x: number; y: number }): void {
  pointer(r, "pointerdown", at.x, at.y);
  pointer(r, "pointerup", at.x, at.y);
  r.host.frame();
}

export function key(r: Rig, name: string): void {
  const Event = (r.host.window as unknown as { KeyboardEvent: typeof KeyboardEvent }).KeyboardEvent;
  r.root.dispatchEvent(new Event("keydown", { key: name, bubbles: true, cancelable: true }));
  r.host.frame();
}

export function shown(el: Element | null | undefined): boolean {
  return !!el && el.getAttribute("visibility") !== "hidden" && el.closest("[visibility=hidden]") === null;
}

export function visible(r: Rig, selector: string): Element[] {
  return [...r.container.querySelectorAll(selector)].filter(shown);
}

export function noteShown(r: Rig): boolean {
  return shown(r.container.querySelector(".rv-tip"));
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

