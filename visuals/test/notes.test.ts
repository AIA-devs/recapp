import { describe, expect, it } from "vitest";
import { click, key, lastView, noteShown, overlaps, pointer, rig, spot, viewerOf } from "./sign-rig.js";

describe("the note of what the viewer points at", () => {
  it("goes away on a step change and does not come back until the pointer moves", () => {
    const r = rig(1);
    const db = spot(r, "db");
    pointer(r, "pointermove", db.x, db.y);
    r.host.run(500);
    expect(noteShown(r)).toBe(true);
    r.mounted.goTo(2, { animate: false });
    r.host.run(600);
    expect(noteShown(r)).toBe(false);
    expect(viewerOf(r).hovered()).toBeNull();
  });

  it("goes away when a click enters the node, and when the viewer goes back", () => {
    const r = rig(1);
    const api = spot(r, "api");
    pointer(r, "pointermove", api.x, api.y);
    r.host.run(500);
    expect(noteShown(r)).toBe(true);
    click(r, api);
    expect(noteShown(r)).toBe(false);
    r.host.run(600);
    expect(noteShown(r)).toBe(false);
    const handler = spot(r, "handler");
    pointer(r, "pointermove", handler.x, handler.y);
    r.host.run(500);
    expect(noteShown(r)).toBe(true);
    key(r, "Backspace");
    expect(noteShown(r)).toBe(false);
    r.host.run(600);
    expect(noteShown(r)).toBe(false);
  });

  it("is placed off the text of the picture when there is room", () => {
    const r = rig(1);
    const db = spot(r, "db");
    pointer(r, "pointermove", db.x, db.y);
    r.host.run(500);
    const box = r.container.querySelector(".rv-tip-box");
    const note = { x: Number(box?.getAttribute("x")), y: Number(box?.getAttribute("y")), width: Number(box?.getAttribute("width")), height: Number(box?.getAttribute("height")) };
    const viewer = viewerOf(r) as unknown as { last: { camera: { cx: number; cy: number; zoom: number } }; toScreen(): (p: { x: number; y: number }) => { x: number; y: number } };
    const to = viewer.toScreen();
    const texts = lastView(r)
      .obstacles(1)
      .rects.map((rect) => {
        const a = to({ x: rect.x, y: rect.y });
        const b = to({ x: rect.x + rect.width, y: rect.y + rect.height });
        return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
      });
    const own = viewerOf(r).spotOf("db") as { x: number; y: number };
    const others = texts.filter((t) => !(own.x >= t.x - 20 && own.x <= t.x + t.width + 20 && own.y >= t.y - 20 && own.y <= t.y + t.height + 20));
    expect(others.some((t) => overlaps(t, note))).toBe(false);
  });
});
