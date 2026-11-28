import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { motionCurve } from "../src/core/curve.js";
import type { Motion } from "../src/core/frame.js";
import { schedule } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import type { TableEngine } from "../src/templates/table/engine.js";
import type { TableFrame } from "../src/templates/table/frame.js";
import { valueText } from "../src/templates/table/layout.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { estimateMeasure } from "../src/render/measure.js";
import { TABLE_TEXT } from "../src/templates/table/layout.js";

const TEXT_VALUE = TABLE_TEXT.value;
import { tableBase, tableEngine, withSteps } from "./table-fixtures.js";

function frameAt(engine: TableEngine, step: number, t: number, motion: Motion = "full"): TableFrame {
  const timeline = schedule(engine.seeds(step), { kinds: engine.kinds, motion });
  return engine.frame(step, t, timeline, motion);
}

const UPDATE = withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "second", total: "50.00" } }, { table: "orders", update: "r3", cells: { note: "new note" } }] }, { say: "After." }]);

describe("an updated cell during its step", () => {
  const engine = tableEngine(UPDATE);

  it("at 0 shows the old value in its place, not struck, and not the new one", () => {
    const cell = frameAt(engine, 0, 0).cells.get("orders#r1.note");
    expect(cell).toMatchObject({ value: "second", valueIn: 0, olds: [{ value: "first", place: 0, opacity: 1, struck: 0 }] });
  });

  it("in the first half the old value moves aside and is struck; in the second the new one fades in", () => {
    const quarter = frameAt(engine, 0, 200).cells.get("orders#r1.note");
    expect(quarter?.olds[0]?.place).toBeCloseTo(motionCurve(0.5));
    expect(quarter?.olds[0]?.struck).toBeCloseTo(0.5);
    expect(quarter?.valueIn).toBe(0);
    const half = frameAt(engine, 0, 400).cells.get("orders#r1.note");
    expect(half).toMatchObject({ valueIn: 0, olds: [{ place: 1, struck: 1 }] });
    expect(frameAt(engine, 0, 600).cells.get("orders#r1.note")?.valueIn).toBeCloseTo(0.5);
    expect(frameAt(engine, 0, 800).cells.get("orders#r1.note")).toMatchObject({ value: "second", valueIn: 1, olds: [{ value: "first", place: 1, opacity: 1, struck: 1 }] });
  });

  it("a cell that was missing shows no old value, and the new value fades in over the whole action", () => {
    const cell = frameAt(engine, 0, 400).cells.get("orders#r3.note");
    expect(cell?.olds).toEqual([]);
    expect(cell?.valueIn).toBeCloseTo(0.5);
  });

  it("the cell's own mark changes with the update action", () => {
    const own = frameAt(engine, 0, 400).cells.get("orders#r1.note")?.own;
    expect(own).toMatchObject({ from: null, to: "changed" });
    expect(own?.p).toBeCloseTo(0.5);
  });

  it("with reduced motion the old value cross-fades from its place to the side, and the new one fades in after", () => {
    const early = frameAt(engine, 0, 50, "reduced").cells.get("orders#r1.note");
    expect(early?.olds).toEqual([{ value: "first", beside: "second", place: 0, opacity: 0.5, struck: 0, leaving: false }]);
    expect(early?.valueIn).toBe(0);
    const late = frameAt(engine, 0, 150, "reduced").cells.get("orders#r1.note");
    expect(late?.olds).toEqual([{ value: "first", beside: "second", place: 1, opacity: 0.5, struck: 1, leaving: false }]);
    expect(late?.valueIn).toBeCloseTo(0.5);
  });

  it("at the next step the old value leaves like a momentary field: it fades out over 300 ms", () => {
    expect(frameAt(engine, 1, 0).cells.get("orders#r1.note")?.olds).toEqual([{ value: "first", beside: "second", place: 1, opacity: 1, struck: 1, leaving: true }]);
    expect(frameAt(engine, 1, 150).cells.get("orders#r1.note")?.olds[0]?.opacity).toBeCloseTo(0.5);
    expect(frameAt(engine, 1, 300).cells.get("orders#r1.note")?.olds).toEqual([]);
    expect(frameAt(engine, 1, 300).cells.get("orders#r1.note")).toMatchObject({ value: "second", valueIn: 1 });
  });

  it("the old value of a cell updated twice in a row leaves beside the value it stood beside, while the next one moves aside", () => {
    const twice = tableEngine(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "a" } }] }, { apply: [{ table: "orders", update: "r1", cells: { note: "b" } }] }]));
    const cell = frameAt(twice, 1, 100).cells.get("orders#r1.note");
    expect(cell?.olds.map((o) => [o.value, o.beside, o.leaving])).toEqual([
      ["first", "a", true],
      ["a", "b", false],
    ]);
    expect(cell?.olds[0]?.opacity).toBeCloseTo(2 / 3);
  });

  it("a deck cross-fade and step -1 use the settled picture: the leaving frame fades the old values out", () => {
    expect(engine.leaving(0, 0, "full").cells.get("orders#r1.note")?.olds).toEqual([{ value: "first", beside: "second", place: 1, opacity: 1, struck: 1, leaving: true }]);
    expect(engine.leaving(0, 300, "full").cells.get("orders#r1.note")?.olds).toEqual([]);
    expect(engine.frame(-1, 0, schedule([]), "full").cells.get("orders#r1.note")).toMatchObject({ value: "first", valueIn: 1, olds: [] });
  });
});

describe("rows and columns that arrive, and the frame that grows into their space", () => {
  const engine = tableEngine(withSteps([{ apply: [{ table: "orders", insert: { id: "r4", cells: { id: 4 } } }, { table: "orders", addColumn: { id: "state", label: "state" }, fill: "new" }] }]));

  it("the share of a new row and column follows the curve of 3.8; existing ones are whole, later ones absent", () => {
    const frame = frameAt(engine, 0, 200);
    expect(frame.rows.get("orders#r4")).toBeCloseTo(motionCurve(0.25));
    expect(frame.columns.get("orders.state")).toBeCloseTo(motionCurve(0.25));
    expect(frame.rows.get("orders#r1")).toBe(1);
    expect(engine.frame(-1, 0, schedule([]), "full").rows.get("orders#r4")).toBe(0);
  });

  it("the new row, its cells and the new column fade in linearly with their action", () => {
    const frame = frameAt(engine, 0, 200);
    expect(frame.objects.get("orders#r4")).toMatchObject({ visible: 0.25, entering: "appear" });
    expect(frame.objects.get("orders#r4.id")?.visible).toBeCloseTo(0.25);
    expect(frame.objects.get("orders.state")?.visible).toBeCloseTo(0.25);
    expect(frame.objects.get("orders#r1.state")?.visible).toBeCloseTo(0.25);
    expect(frame.cells.get("orders#r1.state")?.value).toBe("new");
  });

  it("the marks they get come with the same action", () => {
    expect(frameAt(engine, 0, 400).objects.get("orders#r4")?.mark).toMatchObject({ from: null, to: "added", p: 0.5 });
    expect(frameAt(engine, 0, 400).objects.get("orders.state")?.mark).toMatchObject({ from: null, to: "added", p: 0.5 });
  });

  it("with reduced motion the frame takes its new size at the start of the action", () => {
    expect(frameAt(engine, 0, 0, "reduced").rows.get("orders#r4")).toBe(0);
    expect(frameAt(engine, 0, 1, "reduced").rows.get("orders#r4")).toBe(1);
  });
});

describe("delete and removeColumn in the frame", () => {
  const engine = tableEngine(withSteps([{ mark: { "orders#r1.note": "changed" } }, { apply: [{ table: "orders", delete: "r1" }, { table: "orders", removeColumn: "total" }] }]));

  it("the cells of a deleted row are struck as the delete runs; their own outline gives way to the row's mark", () => {
    const half = frameAt(engine, 1, 400);
    expect(half.cells.get("orders#r1.note")?.struck).toBeCloseTo(0.5);
    expect(half.cells.get("orders#r1.note")?.ownShare).toBeCloseTo(0.5);
    expect(frameAt(engine, 1, 800).cells.get("orders#r1.note")).toMatchObject({ struck: 1, ownShare: 0 });
    expect(half.objects.get("orders#r1")?.mark).toMatchObject({ from: null, to: "removed", p: 0.5 });
  });

  it("the cells of a removed column are struck as removeColumn runs", () => {
    expect(frameAt(engine, 1, 200).cells.get("orders#r2.total")?.struck).toBeCloseTo(0.25);
    expect(frameAt(engine, 1, 800).cells.get("orders#r3.total")?.struck).toBe(1);
    expect(frameAt(engine, 1, 800).cells.get("orders#r3.note")?.struck).toBe(0);
  });
});

describe("what a cell shows: numbers in their shortest form, booleans, null and missing", () => {
  it("formats values as section 8 says", () => {
    expect([1.5, 49, 0.1, 1e21, 1e-7, -0.25, true, false, null, "1.50", ""].map((v) => valueText(v))).toEqual(["1.5", "49", "0.1", "1000000000000000000000", "0.0000001", "-0.25", "true", "false", "null", "1.50", ""]);
  });

  it("draws them so: a null cell is an italic null in the middle tone, a missing cell is empty", () => {
    const scene = tableBase();
    const rows = ((scene["tables"] as Json[])[0] as Json)["rows"] as Json[];
    rows.push({ id: "r4", cells: { id: 1.5e3, total: 1.5, note: false } });
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: -1 });
    host.frame();
    const cell = (id: string) => container.querySelector(`[data-id="${id}"] .rv-table-value`);
    expect(cell("orders#r4.id")?.textContent).toBe("1500");
    expect(cell("orders#r4.total")?.textContent).toBe("1.5");
    expect(cell("orders#r4.note")?.textContent).toBe("false");
    expect(cell("orders#r3.total")?.textContent).toBe("true");
    expect(cell("orders#r2.note")?.textContent).toBe("null");
    expect(cell("orders#r2.note")?.getAttribute("class")).toContain("rv-table-null");
    expect(cell("orders#r1.note")?.getAttribute("class")).not.toContain("rv-table-null");
    const missing = container.querySelector('[data-id="orders#r3.note"] .rv-table-value');
    expect(missing?.textContent ?? "").toBe("");
    expect(container.querySelector("style")?.textContent).toMatch(/\.rv-table-value\.rv-table-null \{ fill: var\(--rv-text-3\); font-style: italic; \}/);
    viz.destroy();
  });
});

describe("the frame of the example", () => {
  const engine = tableEngine(example("table-order-status"));

  it("loops only while a pulse is drawn", () => {
    expect(frameAt(engine, 4, 400).loops).toBe(false);
    const pulsing = tableEngine(withSteps([{ pulse: ["orders#r1"] }]));
    expect(frameAt(pulsing, 0, 400).loops).toBe(true);
  });

  it("draws every cell of a drawn row and no cell of a row that does not exist yet", () => {
    expect(frameAt(engine, 3, 800).cells.has("history#h1.order")).toBe(false);
    expect(frameAt(engine, 4, 800).cells.get("history#h1.order")?.value).toBe(102);
  });
});

describe("values of one cell never lie on each other above a faint opacity, at any moment", () => {
  const meet = JSON.parse(readFileSync(new URL("fixtures/review-table/meet.json", import.meta.url), "utf8")) as Json;

  function pieces(container: HTMLElement, id: string): { left: number; right: number; opacity: number; text: string }[] {
    const root = container.querySelector(`g.rv-table-cell[data-id="${id}"]`);
    const out: { left: number; right: number; opacity: number; text: string }[] = [];
    for (const text of root?.querySelectorAll("text.rv-table-value") ?? []) {
      let opacity = 1;
      for (let e: Element | null = text; e && e !== root?.parentElement; e = e.parentElement) {
        if (e.getAttribute("visibility") === "hidden") opacity = 0;
        const v = e.getAttribute("opacity");
        if (v !== null) opacity *= Number(v);
      }
      const content = text.textContent ?? "";
      if (content === "" || opacity <= 0) continue;
      const width = estimateMeasure.width(content, TEXT_VALUE);
      const x = Number(text.getAttribute("x"));
      const end = text.getAttribute("text-anchor") === "end";
      out.push({ left: end ? x - width : x, right: end ? x : x + width, opacity, text: content });
    }
    return out;
  }

  it.each(["full", "reduced"] as const)("with %s motion, through steps 1 and 2 of meet", { timeout: 60000 }, (motion) => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, meet, { step: -1, motion });
    host.frame();
    const found: string[] = [];
    const cells = [...container.querySelectorAll("g.rv-table-cell")].map((g) => g.getAttribute("data-id") ?? "");
    for (const step of [1, 2]) {
      for (let ms = 0; ms <= 900; ms += 25) {
        viz.seek(step, ms);
        for (const id of cells) {
          const list = pieces(container, id);
          list.forEach((a, i) =>
            list.slice(i + 1).forEach((b) => {
              if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.opacity, b.opacity) > 0.15) found.push(`step ${String(step)} ${String(ms)} ms ${id}: "${a.text}" ${a.opacity.toFixed(2)} x "${b.text}" ${b.opacity.toFixed(2)}`);
            }),
          );
        }
      }
    }
    viz.destroy();
    expect(found).toEqual([]);
  });
});
