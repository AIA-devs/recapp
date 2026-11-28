import { describe, expect, it } from "vitest";
import { click, key, noteShown, pointer, rig, spot, viewerOf } from "./sign-rig.js";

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
});
