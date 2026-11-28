import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { mountWithHost, type Mounted } from "../src/delivery.js";
import { toScreen, type CameraView, type Viewport } from "../src/runtime/camera.js";
import { OPEN_MS, type Viewer } from "../src/runtime/viewer.js";
import type { Viz } from "../src/runtime/viz.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { visualOf } from "./selection-fixtures.js";

function lockerScene(): Json {
  return {
    version: 1,
    id: "locker",
    template: "flow",
    title: "Parcel drop-off",
    direction: "right",
    nodes: [
      { id: "browser", kind: "client", label: "Send a parcel form" },
      {
        id: "server",
        kind: "service",
        label: "server.js",
        inside: {
          direction: "down",
          nodes: [
            { id: "dropoff", kind: "function", label: "handleDropoff" },
            { id: "pickcell", kind: "function", label: "pickCell" },
            { id: "protect", kind: "function", label: "protectCode" },
            { id: "queue", kind: "function", label: "queueText" },
          ],
          edges: [
            { from: "dropoff", to: "pickcell" },
            { from: "dropoff", to: "protect" },
            { from: "dropoff", to: "queue" },
          ],
        },
      },
      { id: "parcels", kind: "file", label: "data/parcels.json" },
    ],
    edges: [
      { from: "browser", to: "server", label: "POST /api/parcels" },
      { from: "server", to: "parcels", label: "write" },
    ],
    steps: [
      {
        title: "The form posts the drop-off",
        set: { server: { status: "busy", badge: "1 at a time" } },
        callout: [
          { at: "server", text: "One drop-off at a time" },
          { at: "parcels", text: "One file for all parcels" },
        ],
      },
      { title: "Inside POST /api/parcels", open: "server" },
    ],
  };
}

interface Rig {
  host: FakeHost;
  mounted: Mounted;
  viz: Viz;
  root: HTMLElement;
}

function rig(reduced = false): Rig {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const mounted = mountWithHost(host, container, visualOf(lockerScene()), { theme: "light" });
  host.frame();
  if (reduced) mounted.viz.setMotion("reduced");
  mounted.viz.seek(0, 5000);
  host.run(100);
  return { host, mounted, viz: mounted.viz, root: container.querySelector(".rv-root") as HTMLElement };
}

function viewerOf(r: Rig): Viewer {
  return (r.viz as unknown as { viewer: Viewer }).viewer;
}

interface Note {
  text: string;
  opacity: number;
  box: Rect;
}

function notes(r: Rig): Note[] {
  return [...r.root.querySelectorAll(".rv-note")]
    .filter((note) => note.getAttribute("visibility") !== "hidden")
    .map((note) => {
      const box = note.querySelector(".rv-note-box") as Element;
      const number = (name: string) => Number(box.getAttribute(name));
      return {
        text: [...note.querySelectorAll(".rv-note-text tspan")].map((t) => t.textContent).join(" "),
        opacity: Number(note.getAttribute("opacity") ?? "1"),
        box: { x: number("x"), y: number("y"), width: number("width"), height: number("height") },
      };
    });
}

function note(r: Rig, start: string): Note | undefined {
  return notes(r).find((n) => n.text.startsWith(start));
}

function onScreen(r: Rig, id: string): Rect {
  const last = (viewerOf(r) as unknown as { last: { view: { anchor(id: string, at: unknown): Rect | undefined; shapes?(at: unknown): { id: string; rect?: Rect }[] }; at: unknown; camera: CameraView; viewport: Viewport } }).last;
  const shape = last.view.shapes?.(last.at).find((s) => s.id === id && s.rect !== undefined);
  const rect = shape?.rect ?? last.view.anchor(id, last.at);
  if (!rect) throw new Error(`${id} has no place`);
  const a = toScreen(last.camera, last.viewport, rect.x, rect.y);
  return { x: a.x, y: a.y, width: rect.width * last.camera.zoom, height: rect.height * last.camera.zoom };
}

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function click(r: Rig, id: string): void {
  const at = viewerOf(r).spotOf(id);
  if (!at) throw new Error(`${id} is not on screen`);
  const Event = (r.host.window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent;
  for (const type of ["pointerdown", "pointerup"]) r.root.dispatchEvent(new Event(type, { clientX: at.x, clientY: at.y, pointerId: 1, button: 0, pointerType: "mouse", bubbles: true }));
}

function key(r: Rig, name: string): void {
  const Event = (r.host.window as unknown as { KeyboardEvent: typeof KeyboardEvent }).KeyboardEvent;
  r.root.dispatchEvent(new Event("keydown", { key: name, bubbles: true, cancelable: true }));
}

const INNER = ["dropoff", "pickcell", "protect", "queue"];

describe("a step's callouts while the viewer goes into a node", () => {
  it("both callouts show before the click", () => {
    const r = rig();
    expect(note(r, "One drop-off")?.opacity).toBe(1);
    expect(note(r, "One file")?.opacity).toBe(1);
  });

  it("a callout on a node that is not drawn inside leaves with it in the first half; the one on the entered node fades out there and comes back outside the inside", () => {
    const r = rig();
    click(r, "server");
    r.host.frame();
    r.host.run(OPEN_MS / 4);
    const quarter = notes(r);
    expect(quarter.find((n) => n.text.startsWith("One file"))?.opacity ?? 0).toBeLessThan(1);
    const fading = quarter.find((n) => n.text.startsWith("One drop-off"))?.opacity ?? 0;
    expect(fading).toBeGreaterThan(0);
    expect(fading).toBeLessThan(1);
    r.host.run(OPEN_MS / 4);
    expect(note(r, "One drop-off")).toBeUndefined();
    expect(note(r, "One file")).toBeUndefined();
    r.host.run(OPEN_MS / 2 + 100);
    expect(note(r, "One file")).toBeUndefined();
    const inside = note(r, "One drop-off");
    expect(inside?.opacity).toBe(1);
    const box = inside?.box as Rect;
    for (const id of INNER) expect(overlap(box, onScreen(r, id)), id).toBe(0);
    expect(overlap(box, onScreen(r, "server")), "the frame's title bar").toBe(0);
  });

  it("the way out brings both back to their own places", () => {
    const r = rig();
    const server = note(r, "One drop-off")?.box;
    const parcels = note(r, "One file")?.box;
    click(r, "server");
    r.host.run(OPEN_MS + 200);
    key(r, "Backspace");
    r.host.run(OPEN_MS / 4);
    expect(note(r, "One file")).toBeUndefined();
    r.host.run(OPEN_MS + 200);
    expect(note(r, "One drop-off")?.box).toEqual(server);
    expect(note(r, "One file")?.box).toEqual(parcels);
    expect(note(r, "One file")?.opacity).toBe(1);
  });

  it("open from code does the same, and reduced motion draws the end at once", () => {
    for (const reduced of [false, true]) {
      const r = rig(reduced);
      r.viz.open("server");
      r.host.run(reduced ? 16 : OPEN_MS + 200);
      expect(note(r, "One file")).toBeUndefined();
      const box = note(r, "One drop-off")?.box as Rect;
      for (const id of INNER) expect(overlap(box, onScreen(r, id)), `${id} reduced=${String(reduced)}`).toBe(0);
    }
  });

  it("the show's own step that opens the node keeps its picture: the step's callouts leave as momentary fields do", () => {
    const r = rig();
    void r.viz.setStep(1);
    r.host.run(1200);
    expect(notes(r)).toEqual([]);
  });

  it("a node opened by the step and left in the view places its callout back in the step's picture", () => {
    const scene = lockerScene();
    const steps = scene["steps"] as Json[];
    steps[1] = { ...steps[1], callout: [{ at: "dropoff", text: "Starts here" }] };
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const mounted = mountWithHost(host, container, visualOf(scene), { theme: "light" });
    host.frame();
    mounted.viz.seek(1, 5000);
    host.run(100);
    const root = container.querySelector(".rv-root") as HTMLElement;
    const r = { host, mounted, viz: mounted.viz, root };
    const inside = note(r, "Starts here")?.box;
    expect(inside).toBeDefined();
    r.viz.open(null);
    r.host.run(OPEN_MS + 200);
    expect(note(r, "Starts here")?.box).toEqual(inside);
    key(r, "Backspace");
    r.host.run(OPEN_MS + 200);
    expect(note(r, "Starts here")).toBeUndefined();
    r.viz.open("server");
    r.host.run(OPEN_MS + 200);
    expect(note(r, "Starts here")?.box).toEqual(inside);
  });
});
