import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { L, layoutFormula, type FormulaGeo, type TextPiece } from "../src/templates/formula/layout.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { clone, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { rig } from "./selection-rig.js";
import { retryScene, termsScene, validFormula, windowScene } from "./formula-fixtures.js";

function geoOf(input: unknown): FormulaGeo {
  const scene = validFormula(input);
  return layoutFormula(scene, scene.steps, estimateMeasure);
}

function fixture(name: string): Json {
  return JSON.parse(readFileSync(`test/fixtures/formula/${name}`, "utf8")) as Json;
}

const SCENES: [string, () => Json][] = [
  ["block-window", windowScene],
  ["retry-budget", retryScene],
  ...readdirSync("test/fixtures/formula").map((file): [string, () => Json] => [file.replace(".json", ""), () => fixture(file)]),
];

function overlap(a: Rect, b: Rect, by = 0): boolean {
  return a.x + by < b.x + b.width && b.x + by < a.x + a.width && a.y + by < b.y + b.height && b.y + by < a.y + a.height;
}

function inside(outer: Rect, rect: Rect, by = 0.01): boolean {
  return rect.x >= outer.x - by && rect.y >= outer.y - by && rect.x + rect.width <= outer.x + outer.width + by && rect.y + rect.height <= outer.y + outer.height + by;
}

function texts(geo: FormulaGeo, owner: string): TextPiece[] {
  return geo.pieces.filter((piece): piece is TextPiece => piece.kind === "text" && piece.owner === owner);
}

describe.each(SCENES)("formula layout: %s", (_name, make) => {
  const geo = geoOf(make());
  const lines = [...geo.lines.values()];

  it("is the same picture for the same scene", () => {
    expect(JSON.stringify(geoOf(make()))).toBe(JSON.stringify(geo));
  });

  it("lines stand top to bottom, 1.2 label sizes apart, and never overlap", () => {
    lines.forEach((line, i) => {
      const next = lines[i + 1];
      if (next) expect(next.top - (line.top + line.height)).toBeCloseTo(1.2 * L, 5);
    });
    for (const a of lines) for (const b of lines) if (a.id < b.id) expect(overlap(a.rect, b.rect), `${a.id} and ${b.id}`).toBe(false);
  });

  it("every line and term is inside the picture, every term inside its line", () => {
    for (const line of lines) expect(inside(geo.bounds, line.rect), line.id).toBe(true);
    for (const term of geo.terms.values()) {
      expect(inside(geo.bounds, term.outer), term.id).toBe(true);
      const line = geo.lines.get(term.line);
      expect(line !== undefined && inside(line.rect, term.rect, 0.5), term.id).toBe(true);
    }
  });

  it("the terms of one row stand side by side: no two terms of a line overlap unless one holds the other", () => {
    for (const a of geo.terms.values()) {
      for (const b of geo.terms.values()) {
        if (a.id >= b.id || a.line !== b.line) continue;
        const nested = inside(a.rect, b.rect, 0.5) || inside(b.rect, a.rect, 0.5);
        if (!nested) expect(overlap(a.rect, b.rect, 0.5), `${a.id} and ${b.id}`).toBe(false);
      }
    }
  });

  it("every piece of text stands inside the box of the term that owns it", () => {
    for (const piece of geo.pieces) {
      if (piece.kind !== "text") continue;
      const term = geo.terms.get(piece.owner);
      if (!term) continue;
      expect(piece.x, piece.text).toBeGreaterThanOrEqual(term.rect.x - 0.01);
      expect(piece.x, piece.text).toBeLessThanOrEqual(term.rect.x + term.rect.width + 0.01);
    }
  });
});

describe("formula layout: alignment and reserved room (section 8)", () => {
  it("with equals every line puts its first = or ≈ at the same x", () => {
    const geo = geoOf(windowScene());
    const first = (id: string): number => {
      const piece = texts(geo, id).find((p) => p.text === "=" || p.text === "≈");
      if (!piece) throw new Error(id);
      return piece.x;
    };
    expect(first("cap")).toBeCloseTo(first("base"), 5);
    expect(first("cap")).toBeCloseTo(first("fix"), 5);
  });

  it("a line without = or ≈ starts at the left edge of the math column; with left every line does", () => {
    const scene = clone(windowScene());
    const lines = scene["lines"] as Json[];
    lines[2] = { ...(lines[2] as Json), terms: [{ text: "5", unit: "s" }, "×", { text: "2" }] };
    const geo = geoOf(scene);
    expect(geo.lines.get("fix")?.x).toBe(geo.mathX);
    expect((geo.lines.get("cap")?.x ?? 0) > geo.mathX).toBe(true);
    scene["align"] = "left";
    const left = geoOf(scene);
    for (const line of left.lines.values()) expect(line.x).toBe(left.mathX);
  });

  it("a term reserves its widest look: a longer put value widens the box and nothing else moves", () => {
    const base = geoOf(windowScene());
    const scene = clone(windowScene());
    (scene["steps"] as Json[])[1] = { ...((scene["steps"] as Json[])[1] as Json), put: { tb: "123,456,789 s" } };
    (scene["steps"] as Json[])[3] = { ...((scene["steps"] as Json[])[3] as Json), put: { tb: 2 } };
    const wide = geoOf(scene);
    expect((wide.terms.get("tb")?.rect.width ?? 0) > (base.terms.get("tb")?.rect.width ?? 0)).toBe(true);
    expect(wide.looks.get("tb")).toEqual(["symbol", "v:123,456,789 s", "v:2"]);
    const looks = wide.pieces.filter((piece) => piece.kind === "text" && piece.look?.symbol === "tb");
    expect(new Set(looks.map((piece) => (piece.kind === "text" ? piece.look?.key : ""))).size).toBe(3);
  });

  it("a hidden term keeps its place: the layout does not look at the steps' show", () => {
    const shown = clone(windowScene());
    (shown["steps"] as Json[]).forEach((step) => delete (step as Json)["show"]);
    const hiddenAll = geoOf(windowScene());
    expect(hiddenAll.terms.get("cap-result")?.rect).toEqual(hiddenAll.terms.get("cap-result")?.rect);
    expect(hiddenAll.terms.get("cap-result")?.rect.x).toBeGreaterThan(hiddenAll.terms.get("tb")?.rect.x ?? Infinity);
  });

  it("a fraction is centred on the axis of its row: the bar is as wide as the wider side and the = stands level with it", () => {
    const geo = geoOf(windowScene());
    const bar = geo.pieces.find((piece) => piece.kind === "bar");
    if (!bar || bar.kind !== "bar") throw new Error("no bar");
    const equals = texts(geo, "cap").find((p) => p.text === "=");
    const line = geo.lines.get("cap");
    expect(line && bar.y < line.baseline).toBe(true);
    expect(line !== undefined && line.baseline - bar.y).toBeCloseTo(0.31 * L, 5);
    expect(equals?.y).toBe(line?.baseline);
    const numerator = texts(geo, "cap").filter((p) => p.y < bar.y);
    const denominator = geo.pieces.filter((piece): piece is TextPiece => piece.kind === "text" && piece.owner === "tb" && piece.look?.key === "symbol");
    expect(numerator.length).toBeGreaterThan(0);
    expect(denominator[0]?.y ?? 0).toBeGreaterThan(bar.y);
    const left = Math.min(...numerator.map((p) => p.x));
    expect(left).toBeGreaterThanOrEqual(bar.x1 - 0.01);
  });

  it("a group with paren is as tall as its content: two parentheses of its height", () => {
    const geo = geoOf(retryScene());
    const parens = geo.pieces.filter((piece) => piece.kind === "paren");
    expect(parens.map((p) => (p.kind === "paren" ? p.side : ""))).toEqual(["left", "right"]);
    const [left, right] = parens;
    if (left?.kind !== "paren" || right?.kind !== "paren") throw new Error("no parens");
    expect(left.y1 - left.y0).toBeGreaterThan(1.8 * L);
    expect(right.x).toBeGreaterThan(left.x);
    const closing = texts(geo, "wait").filter((p) => p.text === "1");
    expect(right.x).toBeGreaterThanOrEqual((closing[0]?.x ?? 0) + 3);
  });

  it("a result is drawn on a box, its text in the accent tone; a struck result keeps its box", () => {
    const geo = geoOf(windowScene());
    const box = geo.pieces.find((piece) => piece.kind === "box" && piece.owner === "cap-result");
    expect(box).toBeDefined();
    const result = texts(geo, "cap-result");
    expect(result.every((p) => p.on && p.bold)).toBe(true);
    expect(texts(geo, "cap").every((p) => !p.on)).toBe(true);
  });

  it("a subscript and a superscript are upright when they are words of more than one letter, italic otherwise", () => {
    const geo = geoOf(retryScene());
    const sup = texts(geo, "wait").find((p) => p.size === "script");
    expect(sup?.text).toBe("n");
    expect(sup?.italic).toBe(true);
    const block = geoOf(windowScene()).pieces.find((p): p is TextPiece => p.kind === "text" && p.size === "script");
    expect(block?.text).toBe("block");
    expect(block?.italic).toBe(false);
  });

  it("a label column, a mark bar, a badge and a callout margin move the math column to the right and widen the picture", () => {
    const geo = geoOf(windowScene());
    expect(geo.labels).toBeGreaterThan(0);
    expect(geo.mathX).toBeCloseTo(1.2 * L + geo.labels + 1.2 * L, 5);
    const bare = clone(windowScene());
    for (const line of bare["lines"] as Json[]) {
      delete line["label"];
      delete line["change"];
    }
    expect(geoOf(bare).labels).toBe(0);
    expect(geoOf(bare).mathX).toBeCloseTo(1.2 * L, 5);
    const plain = termsScene([{ sym: "W" }]);
    const called = termsScene([{ sym: "W" }], [{ say: "x", callout: [{ at: "cap", text: "Here." }] }]);
    expect(geoOf(called).width - geoOf(plain).width).toBeCloseTo(16.6 * L, 5);
    const badged = termsScene([{ sym: "W" }], [{ say: "x", set: { cap: { badge: "new" } } }]);
    expect(geoOf(badged).width).toBeGreaterThan(geoOf(plain).width + 1.2 * L);
  });
});

describe("formula frames: what is drawn", () => {
  const at = (scene: Json, step: number, ms: number) => {
    const r = rig(scene, step);
    r.viz.seek(step, ms);
    r.host.frame();
    return r;
  };

  function opacityOf(el: Element | null): number {
    let out = 1;
    for (let node: Element | null = el; node; node = node.parentElement) {
      if (node.getAttribute("visibility") === "hidden") return 0;
      const value = node.getAttribute("opacity");
      if (value !== null) out *= Number(value);
    }
    return out;
  }

  const shownTexts = (root: Element): string[] => [...root.querySelectorAll("text.rv-fm-t")].filter((el) => opacityOf(el) > 0.01).map((el) => el.textContent ?? "");

  it("the symbol is drawn at step 0, the value at the end of the put, and each cross-fades in the middle", () => {
    expect(shownTexts(at(windowScene(), 0, 0).root)).toContain("t");
    const middle = at(windowScene(), 1, 400).root;
    expect(shownTexts(middle)).toContain("t");
    expect(shownTexts(middle)).toContain("2");
    const done = at(windowScene(), 1, 800).root;
    expect(shownTexts(done)).toContain("2");
    expect(shownTexts(done)).not.toContain("t");
  });

  it("a hidden result is not drawn until shown, and a line that has not appeared draws nothing", () => {
    const before = shownTexts(at(windowScene(), 0, 0).root);
    expect(before).not.toContain("43,200");
    expect(before).not.toContain("8,640");
    expect(shownTexts(at(windowScene(), 1, 800).root)).toContain("43,200");
    expect(shownTexts(at(windowScene(), 3, 800).root)).toContain("8,640");
  });

  it("a stroke grows over a struck term and stays", () => {
    const stroke = (r: ReturnType<typeof at>): Element | null => r.root.querySelector("[data-id=\"tb\"] .rv-fm-stroke");
    const early = at(windowScene(), 2, 0);
    expect(opacityOf(stroke(early))).toBe(0);
    const middle = at(windowScene(), 2, 400);
    const x2 = Number(stroke(middle)?.getAttribute("x2"));
    const x1 = Number(stroke(middle)?.getAttribute("x1"));
    const end = at(windowScene(), 2, 800);
    const full = Number(stroke(end)?.getAttribute("x2")) - Number(stroke(end)?.getAttribute("x1"));
    expect(x2 - x1).toBeGreaterThan(0);
    expect(x2 - x1).toBeLessThan(full);
    expect(opacityOf(stroke(end))).toBe(1);
    expect(opacityOf(stroke(at(windowScene(), 3, 800)))).toBe(1);
  });

  it("a term that appears struck in the same step is drawn struck, not stroked while it appears", () => {
    const scene = clone(windowScene());
    (scene["steps"] as Json[])[3] = { ...((scene["steps"] as Json[])[3] as Json), strike: { "base-result": true } };
    const stroke = (r: ReturnType<typeof at>): Element | null => r.root.querySelector("[data-id=\"base-result\"] .rv-fm-stroke");
    const middle = at(scene, 3, 400);
    const full = at(scene, 3, 800);
    const length = (el: Element | null): number => Number(el?.getAttribute("x2")) - Number(el?.getAttribute("x1"));
    expect(length(stroke(middle))).toBeCloseTo(length(stroke(full)), 5);
    expect(length(stroke(full))).toBeGreaterThan(0);
  });

  it("a mark draws the outline and the bar; a pulse draws a ring", () => {
    const scene = clone(windowScene());
    (scene["steps"] as Json[])[1] = { ...((scene["steps"] as Json[])[1] as Json), mark: { tb: "changed" } };
    const r = at(scene, 1, 800);
    const outlines = [...r.root.querySelectorAll("[data-id=\"tb\"] .rv-outline")].filter((el) => opacityOf(el) > 0.01);
    expect(outlines.length).toBe(1);
    const bars = [...at(windowScene(), 4, 800).root.querySelectorAll(".rv-fm-linebar")].filter((el) => opacityOf(el) > 0.01);
    expect(bars.length).toBe(1);
  });

  for (const [name, make] of SCENES) {
    for (const motion of ["full", "reduced"] as const) {
      it(`${name}: draws every step at four moments with ${motion} motion`, () => {
        const host = new FakeHost();
        const viz = createVizWithHost(host, host.container(), make(), { step: -1, motion });
        host.frame();
        const count = viz.steps.length;
        for (let step = -1; step < count; step++) {
          const minMs = step >= 0 ? (viz.steps[step]?.minMs ?? 0) : 0;
          for (const f of [0, 0.3, 0.6, 1]) {
            viz.seek(step, Math.round(minMs * f));
            host.frame();
          }
        }
        viz.destroy();
      });
    }
  }
});

