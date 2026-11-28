import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import type { Json } from "./helpers.js";
import { described, describesEveryObject, order, rig, selected, spot, agentChecks, viewerChecks, viewerOf } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";

function ordersScene(): Json {
  return {
    version: 1,
    id: "orders",
    template: "table",
    title: "Orders",
    tables: [
      {
        id: "orders",
        label: "orders",
        note: "One row per order.",
        columns: [
          { id: "id", label: "id", align: "right" },
          { id: "total", label: "total", sublabel: "numeric", align: "right", note: "In euros." },
        ],
        rows: [
          { id: "r1", cells: { id: 1, total: "49.00" }, note: "The first order." },
          { id: "r2", cells: { id: 2, total: null } },
        ],
      },
      { id: "audit", label: "audit", hidden: true, columns: [{ id: "at", label: "at" }], rows: [] },
    ],
    steps: [
      { part: "Before" },
      {
        apply: [
          { table: "orders", update: "r1", cells: { total: "0.00" } },
          { table: "orders", delete: "r2" },
          { table: "orders", insert: { id: "r3", cells: { id: 3 } } },
        ],
        focus: ["orders#r1"],
      },
      { apply: [{ table: "orders", addColumn: { id: "status", label: "status" }, fill: "new" }], mark: { "orders#r1.id": "changed" }, show: ["audit"] },
    ],
  };
}

describe("table: payload and text", () => {
  it("a table: what it contains, counts, note and code", () => {
    const { element, item } = described(ordersScene(), "orders", 1);
    expect(item).toMatchObject({ id: "orders", type: "table", label: "orders", note: "One row per order." });
    expect(item.relations.map((r) => r.id)).toEqual(["orders.id", "orders.total", "orders#r1", "orders#r2", "orders#r3"]);
    expect(item.relations.map((r) => r.label)).toEqual(["id", "total", "orders row 1", "orders row 2", "orders row 3"]);
    expect(element.text).toContain("   It has 2 columns and 3 rows at this step.");
    expect(element.text).toContain("   Columns: id, total.");
    expect(element.text).toContain("   1 row of them is deleted and still drawn, marked as removed.");
    expect(item.state.emphasis).toBe("focused");
  });

  it("a column: sublabel, note, its table", () => {
    const { element, item } = described(ordersScene(), "orders.total", 0);
    expect(item).toMatchObject({ id: "orders.total", type: "column", label: "total", sublabel: "numeric", note: "In euros." });
    expect(item.relations).toEqual([{ role: "column-of", id: "orders", label: "orders" }]);
    expect(element.text).toContain('1. Column "total" (id orders.total), "numeric", in table "orders".');
    expect(element.text).not.toContain("Column of:");
    expect(described(ordersScene(), "orders.status", 2).item.state.mark).toBe("added");
  });

  it("a row: the label of a row, its cells, its mark", () => {
    const { element, item } = described(ordersScene(), "orders#r1", 0);
    expect(item).toMatchObject({ id: "orders#r1", type: "row", label: "orders row 1", note: "The first order.", cells: { id: 1, total: "49.00" } });
    expect(item.relations).toEqual([{ role: "row-of", id: "orders", label: "orders" }]);
    expect(element.text).toContain('1. Row "orders row 1" (id orders#r1), in table "orders".');
    expect(element.text).toContain("   Cells: id = 1; total = 49.00.");
    expect(described(ordersScene(), "orders#r2", 0).item["cells"]).toEqual({ id: 2, total: null });
    expect(described(ordersScene(), "orders#r2", 1).item.state.mark).toBe("removed");
    const inserted = described(ordersScene(), "orders#r3", 2).item;
    expect(inserted).toMatchObject({ label: "orders row 3", cells: { id: 3, status: "new" } });
    expect(inserted.state.mark).toBe("added");
  });

  it("a cell: label, value, previous at the step that updated it, the mark it is drawn with", () => {
    const updated = described(ordersScene(), "orders#r1.total", 1);
    expect(updated.item).toMatchObject({ id: "orders#r1.total", type: "cell", label: "orders row 1, total", value: "0.00", previous: "49.00" });
    expect(updated.item.state.mark).toBe("changed");
    expect(updated.item.state.emphasis).toBe("focused");
    expect(updated.item.relations).toEqual([
      { role: "cell-of", id: "orders#r1", label: "orders row 1" },
      { role: "cell-of", id: "orders.total", label: "total" },
    ]);
    expect(updated.element.text).toContain('1. Cell "orders row 1, total" (id orders#r1.total), in row "orders row 1" and column "total" of table "orders". Marked as changed. In focus.');
    expect(updated.element.text).toContain("   Value: 0.00.");
    expect(updated.element.text).toContain("   Updated at this step from 49.00; the old value is drawn struck through next to the new one.");
    const later = described(ordersScene(), "orders#r1.total", 2).item;
    expect(later["value"]).toBe("0.00");
    expect(later).not.toHaveProperty("previous");
    expect(described(ordersScene(), "orders#r2.total", 0).item).toMatchObject({ value: null, state: { mark: null } });
    expect(described(ordersScene(), "orders#r2.total", 1).item.state.mark).toBe("removed");
    expect(described(ordersScene(), "orders#r3.id", 1).item.state.mark).toBe("added");
    expect(described(ordersScene(), "orders#r1.status", 2).item.state.mark).toBe("added");
    expect(described(ordersScene(), "orders#r1.id", 2).item.state.mark).toBe("changed");
    const empty = described(ordersScene(), "orders#r3.total", 1);
    expect(empty.item).not.toHaveProperty("value");
    expect(empty.element.text).toContain("It is empty: the row has no value in this column.");
  });

  it("parts that do not exist yet and a hidden table cannot be selected", () => {
    const visual = visualOf(ordersScene());
    expect(describeElement(visual, "orders#r3", 0)).toBeNull();
    expect(describeElement(visual, "orders#r3.id", 0)).toBeNull();
    expect(describeElement(visual, "orders.status", 1)).toBeNull();
    expect(describeElement(visual, "orders#r1.status", 1)).toBeNull();
    expect(describeElement(visual, "audit", 1)).toBeNull();
    expect(describeElement(visual, "audit.at", 1)).toBeNull();
    expect(describeElement(visual, "audit", 2)?.type).toBe("table");
    expect(describeElement(visual, "orders#r2", 2)?.type).toBe("row");
  });

  it("Tab order: for each table the table, its columns, then its rows; no cells", () => {
    expect(order(ordersScene(), 0)).toEqual(["orders", "orders.id", "orders.total", "orders#r1", "orders#r2"]);
    expect(order(ordersScene(), 2)).toEqual(["orders", "orders.id", "orders.total", "orders.status", "orders#r1", "orders#r2", "orders#r3", "audit", "audit.at"]);
  });
});

describe("table: every object of the example is described at every step where it is drawn", () => {
  it("table-order-status", () => {
    describesEveryObject("table-order-status");
  });
});

describe("table: the viewer", () => {
  agentChecks(ordersScene, 1, "orders#r1.total", "orders.id");
  viewerChecks(ordersScene, 1, "orders#r1.total", "orders.id", "orders.status");
});

describe("table: selection on a step change", () => {
  it("table: a hidden table is dropped, a cell that stays keeps its selection with the new step's state", () => {
    const r = rig(ordersScene(), 2);
    r.viz.select(["audit.at", "orders#r1.total"]);
    void r.viz.setStep(1, { animate: false });
    expect(selected(r)).toEqual(["orders#r1.total"]);
    expect(r.viz.getSelection()?.items[0]).toMatchObject({ value: "0.00", previous: "49.00" });
  });
});

describe("how the viewer reaches the parts of a table", () => {
  it("the title bar selects the table, the header a column, the left gutter a row, a value its cell", () => {
    const r = rig(ordersScene(), 0);
    const viewer = viewerOf(r.viz);
    const cell = spot(r, "orders#r1.total");
    expect(viewer.hit(cell.x, cell.y)).toEqual({ kind: "object", id: "orders#r1.total" });
    expect(viewer.hit(spot(r, "orders.total").x, spot(r, "orders.total").y)).toEqual({ kind: "object", id: "orders.total" });
    expect(viewer.hit(spot(r, "orders#r1").x, spot(r, "orders#r1").y)).toEqual({ kind: "object", id: "orders#r1" });
    expect(viewer.hit(spot(r, "orders").x, spot(r, "orders").y)).toEqual({ kind: "object", id: "orders" });
    const row = spot(r, "orders#r1");
    expect(row.x).toBeLessThan(spot(r, "orders#r1.id").x);
    expect(viewer.hit(row.x, cell.y)).toEqual({ kind: "object", id: "orders#r1" });
  });
});
