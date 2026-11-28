import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { subtractRect } from "../src/layout/geometry.js";
import { bandStrokes, SIGN } from "../src/render/signs.js";
import { packetCovers } from "../src/templates/flow/view.js";
import { readFileSync } from "node:fs";
import { lastView, overlaps, rig, viewerOf, visible } from "./sign-rig.js";
import type { Json } from "./helpers.js";

describe("the viewer's signs", () => {
  it("are not dimmed by a step's focus, while the object under them stays dimmed", () => {
    const r = rig(0);
    expect(r.viz.getSelection()).toBeNull();
    r.viz.select(["web"]);
    r.host.frame();
    expect(r.viz.getSelection()?.items[0]?.state.emphasis).toBe("dimmed");
    const node = r.container.querySelector('.rv-node[data-id="web"]');
    expect(Number(node?.getAttribute("opacity"))).toBeCloseTo(0.72, 2);
    const signs = visible(r, ".rv-sign");
    expect(signs.length).toBe(1);
    expect(signs[0]?.getAttribute("opacity")).toBeNull();
    expect(visible(r, ".rv-sign-bracket").length).toBe(1);
  });

  it("keep a dimmed message's halo at full strength and leave its status glyph out of it", () => {
    const scene = JSON.parse(readFileSync(new URL("./fixtures/sequence/combos.json", import.meta.url), "utf8")) as Json;
    const r = rig(2, scene);
    r.viz.select(["sync-plain"]);
    r.host.frame();
    expect(r.viz.getSelection()?.items[0]?.state.emphasis).toBe("dimmed");
    expect(r.viz.getSelection()?.items[0]?.state.status).toBe("error");
    const signs = visible(r, ".rv-sign");
    expect(signs.length).toBe(1);
    expect(signs[0]?.getAttribute("opacity")).toBeNull();
    expect(visible(r, ".rv-sign-line.rv-sign-select").length).toBe(1);
    const message = (lastView(r).shapes?.({ step: 2, frame: null }) ?? []).find((shape) => shape.id === "sync-plain");
    if (!message || message.form !== "line") throw new Error("no message shape");
    const covers = lastView(r).covers?.() ?? [];
    const onLine = covers.filter((cover) => message.points.some((p) => p.x >= cover.rect.x && p.x <= cover.rect.x + cover.rect.width && p.y >= cover.rect.y && p.y <= cover.rect.y + cover.rect.height));
    expect(onLine.length).toBeGreaterThan(0);
    expect(r.container.querySelector(".rv-sign-shapes")?.getAttribute("mask")).toMatch(/^url\(#/);
  });

  it("follow the silhouette of a node that is not a box, and frame it with the brackets", () => {
    const r = rig(1);
    r.viz.select(["db"]);
    r.host.frame();
    const bands = visible(r, ".rv-band.rv-sign-select");
    expect(bands.length).toBe(1);
    expect(bands[0]?.closest("g[mask]")).not.toBeNull();
    expect(visible(r, "path.rv-sign-select:not(.rv-band)").length).toBe(0);
    r.viz.select(["web"]);
    r.host.frame();
    expect(visible(r, ".rv-band.rv-sign-select").length).toBe(0);
    expect(visible(r, "path.rv-sign-select:not(.rv-band)").length).toBe(1);
  });

  it("draw a band whose inner edge is the ring's offset less half its width", () => {
    const at = bandStrokes(SIGN.select, SIGN.width.select, 2);
    expect(at.outer * 2).toBeCloseTo(2 * SIGN.select + SIGN.width.select);
    expect(at.inner * 2).toBeCloseTo(2 * SIGN.select - SIGN.width.select);
  });

  it("leave out the glyphs and the badge of what is drawn, which stay whole above them", () => {
    const r = rig(1);
    r.viz.select(["db"]);
    r.host.frame();
    const covers = lastView(r).covers?.() ?? [];
    expect(covers.length).toBeGreaterThanOrEqual(3);
    const group = r.container.querySelector(".rv-sign-shapes");
    const mask = group?.getAttribute("mask") ?? "";
    expect(mask).toMatch(/^url\(#.+\)$/);
    const id = mask.slice(5, -1);
    const holes = [...r.container.querySelectorAll(`mask[id="${id}"] path`)].filter((p) => p.getAttribute("visibility") !== "hidden");
    expect(holes.length).toBe(covers.length);
    expect(r.container.querySelector(".rv-sign-shapes .rv-back")).toBeNull();
    r.viz.clearSelection();
    r.host.frame();
    expect(r.container.querySelector(".rv-sign-shapes")?.getAttribute("mask") ?? null).toBeNull();
  });

  it("leave out a packet wherever it crosses them, so the packet is drawn whole", () => {
    const r = rig(0);
    r.viz.select(["web"]);
    const project = (rect: Rect) => {
      const viewer = viewerOf(r) as unknown as { toScreen(): (p: { x: number; y: number }) => { x: number; y: number } };
      const to = viewer.toScreen();
      const a = to({ x: rect.x, y: rect.y });
      const b = to({ x: rect.x + rect.width, y: rect.y + rect.height });
      return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
    };
    let crossed = false;
    for (let t = 0; t <= 1200 && !crossed; t += 40) {
      r.viz.seek(0, t);
      r.host.frame(0);
      const web = (lastView(r).shapes?.({ step: 0, frame: null }) ?? []).find((shape) => shape.id === "web");
      if (!web || web.form !== "body") continue;
      const ring = project({ x: web.rect.x - 6, y: web.rect.y - 6, width: web.rect.width + 12, height: web.rect.height + 12 });
      const inner = project({ x: web.rect.x + 1, y: web.rect.y + 1, width: web.rect.width - 2, height: web.rect.height - 2 });
      const packets = (lastView(r).covers?.() ?? []).filter((cover) => cover.radius > 9);
      crossed = packets.some((cover) => {
        const box = project(cover.rect);
        return overlaps(box, ring) && !(box.x >= inner.x && box.x + box.width <= inner.x + inner.width);
      });
    }
    expect(crossed).toBe(true);
  });

  it("are cut by the part of a packet a person does not hide, and only by that part", () => {
    const whole = packetCovers({ x: 0, y: 0 }, { x: 20, y: 10 }, []);
    expect(whole).toEqual([{ rect: { x: -23, y: -13, width: 46, height: 26 }, radius: 13 }]);
    const hidden = { x: -40, y: -40, width: 40, height: 80 };
    const pieces = packetCovers({ x: 0, y: 0 }, { x: 20, y: 10 }, [hidden]);
    expect(pieces.length).toBeGreaterThan(0);
    for (const piece of pieces) expect(overlaps(piece.rect, hidden)).toBe(false);
    expect(pieces.reduce((sum, piece) => sum + piece.rect.width * piece.rect.height, 0)).toBeCloseTo(23 * 26);
    expect(subtractRect({ x: 0, y: 0, width: 10, height: 10 }, [{ x: 2, y: 2, width: 2, height: 2 }]).reduce((sum, p) => sum + p.width * p.height, 0)).toBe(96);
  });
});
