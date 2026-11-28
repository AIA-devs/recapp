import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { clone, example, expectClean, expectError, expectValid, expectWarning, type Json } from "./helpers.js";
import { tableBase, tableFixture, withSteps } from "./table-fixtures.js";

function tables(scene: Json): Json[] {
  return scene["tables"] as Json[];
}

function orders(scene: Json): Json {
  return tables(scene)[0] as Json;
}

function errors(input: unknown): string[] {
  const result = validateScene(input);
  return result.ok ? [] : result.issues.map((issue) => `${issue.path}: ${issue.message}`);
}

const insert = (id: string, cells: Json = {}) => ({ table: "orders", insert: { id, cells } });

describe("table scenes that pass", () => {
  it("the contract's example is valid without warnings", () => {
    expectClean(example("table-order-status"));
  });

  it("the base scene is valid without warnings", () => {
    expectClean(tableBase());
  });

  it.each(["table-limits", "table-marks", "table-three", "table-narrow", "table-long-values"])("the stress scene %s is valid", (name) => {
    expectValid(tableFixture(name));
  });

  it("normalises the default alignment of columns, the added ones included", () => {
    const result = expectValid(withSteps([{ apply: [{ table: "orders", addColumn: { id: "state", label: "state" } }] }]));
    const value = result.value as unknown as { tables: { columns: { align: string }[] }[]; steps: { apply?: { addColumn?: { align: string } }[] }[] };
    expect(value.tables[0]?.columns.map((c) => c.align)).toEqual(["right", "right", "left"]);
    expect(value.steps[0]?.apply?.[0]?.addColumn?.align).toBe("left");
  });

  it("a column id may repeat in another table", () => {
    const scene = tableBase();
    (tables(scene)[1] as Json)["columns"] = [{ id: "id", label: "id" }];
    expectClean(scene);
  });
});

describe("the structure of tables", () => {
  it("rejects a second table with the same id", () => {
    const scene = tableBase();
    (tables(scene)[1] as Json)["id"] = "orders";
    expect(expectError(scene, "tables[1].id", /already used at tables\[0\]/).hint).toMatch(/Rename/);
  });

  it("rejects a column id used twice in one table", () => {
    const scene = tableBase();
    (orders(scene)["columns"] as Json[]).push({ id: "note", label: "note 2" });
    expect(expectError(scene, "tables[0].columns[3].id", /column id "note" is already used in this table at tables\[0\]\.columns\[2\]/).hint).toMatch(/unique inside their table/);
  });

  it("rejects a row id used twice in one table", () => {
    const scene = tableBase();
    (orders(scene)["rows"] as Json[]).push({ id: "r2", cells: {} });
    expectError(scene, "tables[0].rows[3].id", /row id "r2" is already used/);
  });

  it("rejects a cell of a row that names no column, with a suggestion", () => {
    const scene = tableBase();
    (((orders(scene)["rows"] as Json[])[0] as Json)["cells"] as Json)["totl"] = 5;
    expect(expectError(scene, 'tables[0].rows[0].cells.totl', /No column "totl" in "orders"/).hint).toBe('Did you mean "total"?');
  });

  it("rejects a cell of a row in a column that a later step adds", () => {
    const scene = withSteps([{}, { apply: [{ table: "orders", addColumn: { id: "state", label: "state" }, fill: "new" }] }]);
    (((orders(scene)["rows"] as Json[])[0] as Json)["cells"] as Json)["state"] = "old";
    const issue = expectError(scene, "tables[0].rows[0].cells.state", /added only at steps\[1\]/);
    expect(issue.hint).toMatch(/fill/);
  });

  it("rejects cell values that are not text, numbers, booleans or null", () => {
    const scene = tableBase();
    (((orders(scene)["rows"] as Json[])[0] as Json)["cells"] as Json)["note"] = { text: "x" };
    expectError(scene, "tables[0].rows[0].cells.note");
  });

  it("rejects unknown fields on a table, a column, a row and an apply entry", () => {
    const scene = withSteps([{ apply: [{ table: "orders", delete: "r1", where: "x" }] }]);
    orders(scene)["color"] = "red";
    ((orders(scene)["columns"] as Json[])[0] as Json)["hidden"] = true;
    ((orders(scene)["rows"] as Json[])[0] as Json)["label"] = "first";
    const found = errors(scene);
    expect(found).toEqual(expect.arrayContaining(['tables[0].color: Unknown field "color".', 'tables[0].columns[0].hidden: Unknown field "hidden".', 'tables[0].rows[0].label: Unknown field "label".', 'steps[0].apply[0].where: Unknown field "where".']));
  });

  it("rejects a change field on an inserted row and on an added column: the operation sets the mark", () => {
    const scene = withSteps([{ apply: [{ table: "orders", insert: { id: "r4", cells: {}, change: "added" } }, { table: "orders", addColumn: { id: "x", label: "x", change: "added" } }] }]);
    expect(errors(scene)).toEqual(expect.arrayContaining(['steps[0].apply[0].insert.change: An inserted row takes no "change": insert gives it the mark "added".', 'steps[0].apply[1].addColumn.change: An added column takes no "change": addColumn gives it the mark "added".']));
    expect(expectError(scene, "steps[0].apply[0].insert.change").hint).toBe('Remove "change" from the row in "insert".');
  });

  it("needs a column in the definition of a table, with a hint", () => {
    const scene = tableBase();
    orders(scene)["columns"] = [];
    orders(scene)["rows"] = [];
    expect(expectError(scene, "tables[0].columns", /A table has at least one column in its definition/).hint).toMatch(/a column the work adds still comes with addColumn/);
  });

  it("names the column in the message about a value too long, and hints the limits of counts", () => {
    const scene = tableBase();
    (((orders(scene)["rows"] as Json[])[1] as Json)["cells"] as Json)["note"] = "x".repeat(61);
    expectError(scene, "tables[0].rows[1].cells.note", /^The value in "note" is 61 characters long; the limit is 60\.$/);
    const many = withSteps([{ apply: [3, 4, 5, 6, 7, 8].map((n) => insert(`r${String(n + 1)}`)) }]);
    expect(expectWarning(many, "tables[0].rows").hint).toMatch(/rows are examples/);
  });

  it("an update without cells hints the columns, not a first column as the example", () => {
    expect(expectError(withSteps([{ apply: [{ table: "orders", update: "r1" }] }]), "steps[0].apply[0].cells").hint).toBe('Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of "orders" here: "id", "total", "note".');
  });

  it("needs columns and rows on every table", () => {
    const scene = tableBase();
    delete orders(scene)["rows"];
    expectError(scene, "tables[0].rows", /Missing required field "rows"/);
  });
});

describe("limits of 3.9 for tables", () => {
  it("warns above two tables and rejects more than three", () => {
    const scene = tableBase();
    tables(scene).push({ id: "t3", label: "t3", columns: [{ id: "a", label: "a" }], rows: [] });
    expectWarning(scene, "tables", /3 tables in one scene; up to 2 reads best/);
    tables(scene).push({ id: "t4", label: "t4", columns: [{ id: "a", label: "a" }], rows: [] });
    expectError(scene, "tables", /has 4 entries; the limit is 3/);
  });

  it("counts inserted rows: nine rows warn, thirty-one fail", () => {
    const steps = [{ apply: [3, 4, 5, 6, 7, 8, 9].map((n) => insert(`r${String(n + 1)}`)) }];
    const warned = expectWarning(withSteps(steps), "tables[0].rows", /10 rows in "orders", counting the rows the steps insert; up to 8 reads best/);
    expect(warned.message).toBeTruthy();
    const many = withSteps([{ apply: Array.from({ length: 28 }, (_, i) => insert(`n${String(i)}`)) }]);
    expectError(many, "tables[0].rows", /31 rows in "orders", counting the rows the steps insert; the limit is 30/);
  });

  it("counts added columns: seven columns warn, thirteen fail", () => {
    const add = (n: number) => ({ table: "orders", addColumn: { id: `c${String(n)}`, label: `c${String(n)}` } });
    expectWarning(withSteps([{ apply: [1, 2, 3, 4].map(add) }]), "tables[0].columns", /7 columns in "orders", counting the columns the steps add; up to 6 reads best/);
    expectError(withSteps([{ apply: Array.from({ length: 10 }, (_, i) => add(i)) }]), "tables[0].columns", /13 columns in "orders", counting the columns the steps add; the limit is 12/);
  });

  it("rejects more than twelve columns and thirty rows in a definition", () => {
    const scene = tableBase();
    orders(scene)["columns"] = Array.from({ length: 13 }, (_, i) => ({ id: `c${String(i)}`, label: `c${String(i)}` }));
    orders(scene)["rows"] = Array.from({ length: 31 }, (_, i) => ({ id: `r${String(i)}`, cells: {} }));
    expect(errors(scene)).toEqual(expect.arrayContaining(["tables[0].columns: \"columns\" has 13 entries; the limit is 12.", "tables[0].rows: \"rows\" has 31 entries; the limit is 30."]));
  });

  it("measures a cell value as text: 24 characters read best, 60 is the hard limit", () => {
    const scene = withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "y".repeat(30) } }, { table: "orders", addColumn: { id: "big", label: "big" }, fill: 1e-70 }] }]);
    (((orders(scene)["rows"] as Json[])[1] as Json)["cells"] as Json)["note"] = "x".repeat(25);
    expectWarning(scene, "tables[0].rows[1].cells.note", /25 characters long; up to 24 reads best/);
    expectWarning(scene, "steps[0].apply[0].cells.note", /30 characters long/);
    expectError(scene, "steps[0].apply[1].fill", /72 characters long as text; the limit is 60/);
    (((orders(scene)["rows"] as Json[])[1] as Json)["cells"] as Json)["note"] = "x".repeat(61);
    expectError(scene, "tables[0].rows[1].cells.note", /61 characters long; the limit is 60/);
  });

  it("checks the texts of inserted rows and added columns like those of defined ones", () => {
    const scene = withSteps([{ apply: [{ table: "orders", insert: { id: "r4", cells: { note: "z".repeat(26) }, note: "n".repeat(201) } }, { table: "orders", addColumn: { id: "c", label: "l".repeat(29) } }] }]);
    expectWarning(scene, "steps[0].apply[0].insert.cells.note", /26 characters long/);
    expectWarning(scene, "steps[0].apply[0].insert.note", /201 characters long/);
    expectWarning(scene, "steps[0].apply[1].addColumn.label", /29 characters long/);
  });
});

describe("the parts of a table in the common step fields", () => {
  it("show and hide take tables only", () => {
    const issue = expectError(withSteps([{ show: ["orders.total"] }]), "steps[0].show[0]", /"orders.total" is a column, which "show" does not take/);
    expect(issue.hint).toMatch(/table/);
    expectError(withSteps([{ hide: ["orders#r1"] }]), "steps[0].hide[0]", /is a row/);
  });

  it("set: a table takes badge and label, a column label and sublabel, a row and a cell nothing", () => {
    expectValid(withSteps([{ set: { orders: { badge: "3 rows", label: "orders_v2" }, "orders.total": { label: "amount", sublabel: "numeric(10,2)" } } }]));
    expect(expectError(withSteps([{ set: { orders: { sublabel: "x" } } }]), "steps[0].set.orders.sublabel", /A table has no "sublabel" to set/).hint).toBe("A table accepts: badge, label.");
    expect(expectError(withSteps([{ set: { "orders.total": { status: "ok" } } }]), 'steps[0].set["orders.total"].status', /A column has no "status"/).hint).toBe("A column accepts: label, sublabel.");
    expect(expectError(withSteps([{ set: { "orders#r1": { badge: "x" } } }]), 'steps[0].set["orders#r1"].badge', /A row has no "badge"/).hint).toBe("A row accepts: nothing.");
    expect(expectError(withSteps([{ set: { "orders#r1.total": { label: "x" } } }]), 'steps[0].set["orders#r1.total"].label', /A cell has no "label"/).hint).toBe("A cell accepts: nothing.");
  });

  it("a cell id written with a dot instead of # gets the right id as a hint", () => {
    expect(expectError(withSteps([{ focus: ["orders.r1.total"] }]), "steps[0].focus[0]", /No object with id "orders.r1.total"/).hint).toBe('Did you mean "orders#r1.total"?');
  });

  it("focus, pulse, callout and camera may not name a row before its insert, and the hint says when it is visible", () => {
    const scene = withSteps([{ focus: ["orders#r4"] }, { apply: [insert("r4")] }, { pulse: ["orders#r4.note"], camera: ["orders#r4"] }]);
    const issue = expectError(scene, "steps[0].focus[0]", /"orders#r4" is not visible at this step, so "focus" cannot name it: it does not exist yet: steps\[1\] inserts it/);
    expect(issue.hint).toBe("It is visible at steps[1] to steps[3].");
    expectValid(withSteps([{}, { apply: [insert("r4")] }, { pulse: ["orders#r4.note"], camera: ["orders#r4"] }]));
  });

  it("a cell of an added column cannot be named before the column is added", () => {
    const scene = withSteps([{ callout: [{ at: "orders#r1.state", text: "x" }] }, { apply: [{ table: "orders", addColumn: { id: "state", label: "state" } }] }]);
    expectError(scene, "steps[0].callout[0].at", /it does not exist yet: steps\[1\] adds its column/);
  });

  it("mark and set may not name a row or column that does not exist yet", () => {
    const scene = withSteps([{ mark: { "orders#r4": "changed" }, set: { "orders.state": { label: "s" } } }, { apply: [insert("r4"), { table: "orders", addColumn: { id: "state", label: "state" } }] }]);
    expect(expectError(scene, 'steps[0].mark["orders#r4"]', /"orders#r4" does not exist at this step: it does not exist yet: steps\[1\] inserts it/).hint).toBe('Name it in "mark" from steps[1] on.');
    expectError(scene, 'steps[0].set["orders.state"]', /does not exist at this step: it does not exist yet: steps\[1\] adds it/);
  });

  it("a row inserted in a step may be marked in the same step: apply comes first", () => {
    expectValid(withSteps([{ apply: [insert("r4")], mark: { "orders#r4": "none" } }]));
  });

  it("a deleted row and a removed column count as visible", () => {
    expectValid(withSteps([{ apply: [{ table: "orders", delete: "r1" }, { table: "orders", removeColumn: "note" }] }, { focus: ["orders#r1", "orders.note"], callout: [{ at: "orders#r1.note", text: "gone" }] }]));
  });

  it("a row inserted into a hidden table exists but is not visible until the table is shown", () => {
    const scene = withSteps([{ apply: [{ table: "log", insert: { id: "e1", cells: { order: 1 } } }], focus: ["log#e1"] }]);
    expectError(scene, "steps[0].focus[0]", /its table "log" is hidden/);
    expectValid(withSteps([{ apply: [{ table: "log", insert: { id: "e1", cells: { order: 1 } } }] }, { show: ["log"], focus: ["log#e1"] }]));
  });

  it("a deleted row keeps its removed mark: any other mark is an error", () => {
    const base = [{ apply: [{ table: "orders", delete: "r2" }] }];
    for (const value of ["none", "added", "changed"]) {
      const issue = expectError(withSteps([...base, { mark: { "orders#r2": value } }]), 'steps[1].mark["orders#r2"]', /"orders#r2" is a deleted row, so its mark stays "removed"/);
      expect(issue.hint).toMatch(/Remove this entry/);
    }
    expectError(withSteps([{ apply: [{ table: "orders", delete: "r2" }], mark: { "orders#r2": "none" } }]), 'steps[0].mark["orders#r2"]', /deleted row/);
    expectValid(withSteps([...base, { mark: { "orders#r2": "removed" } }]));
  });

  it("a removed column keeps its removed mark: any other mark is an error", () => {
    const scene = withSteps([{ apply: [{ table: "orders", removeColumn: "note" }] }, { mark: { "orders.note": "none" } }]);
    expectError(scene, 'steps[1].mark["orders.note"]', /"orders.note" is a removed column, so its mark stays "removed"/);
  });

  it("marks on the cells of a deleted row are allowed", () => {
    expectValid(withSteps([{ apply: [{ table: "orders", delete: "r2" }] }, { mark: { "orders#r2.note": "none" } }]));
  });
});

describe("apply: the shape of an entry", () => {
  it("an entry names exactly one change", () => {
    expect(expectError(withSteps([{ apply: [{ table: "orders" }] }]), "steps[0].apply[0]", /names no change/).hint).toMatch(/exactly one of "insert", "update", "delete", "addColumn" and "removeColumn"/);
    expect(expectError(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "x" }, delete: "r2" }] }]), "steps[0].apply[0].delete", /makes one change, but this one has "update", "delete"/).hint).toMatch(/Split it/);
  });

  it("names a table that exists, with a suggestion", () => {
    expect(expectError(withSteps([{ apply: [{ table: "ordres", delete: "r1" }] }]), "steps[0].apply[0].table", /No table with id "ordres"/).hint).toBe('Did you mean "orders"?');
    expectError(withSteps([{ apply: [{ table: "orders.total", delete: "r1" }] }]), "steps[0].apply[0].table", /"orders.total" is a column, not a table/);
  });

  it("cells belong to an update and fill to an addColumn", () => {
    expect(expectError(withSteps([{ apply: [{ table: "orders", insert: { id: "r4", cells: {} }, cells: { note: "x" } }] }]), "steps[0].apply[0].cells", /go inside "insert"/).hint).toMatch(/"insert": \{ "id"/);
    expectError(withSteps([{ apply: [{ table: "orders", delete: "r1", cells: { note: "x" } }] }]), "steps[0].apply[0].cells", /belongs to an "update"/);
    expectError(withSteps([{ apply: [{ table: "orders", delete: "r1", fill: 0 }] }]), "steps[0].apply[0].fill", /belongs to an "addColumn"/);
  });
});

describe("apply: insert", () => {
  it("rejects an id the table already has, and says when the row was deleted", () => {
    expect(expectError(withSteps([{ apply: [insert("r2")] }]), "steps[0].apply[0].insert.id", /The row "r2" already exists in "orders"\./).hint).toBe('Give the new row an id the table does not use yet, such as "r4".');
    expectError(withSteps([{ apply: [{ table: "orders", delete: "r2" }] }, { apply: [insert("r2")] }]), "steps[1].apply[0].insert.id", /already exists in "orders": it was deleted at steps\[0\] and stays in the picture/);
    expectError(withSteps([{ apply: [insert("r4")] }, { apply: [insert("r4")] }]), "steps[1].apply[0].insert.id", /already exists/);
  });

  it("rejects cells in columns that do not exist, are added later or are removed", () => {
    expect(expectError(withSteps([{ apply: [insert("r4", { nte: "x" })] }]), "steps[0].apply[0].insert.cells.nte", /No column "nte" in "orders"/).hint).toBe('Did you mean "note"?');
    expectError(withSteps([{ apply: [insert("r4", { state: "x" })] }, { apply: [{ table: "orders", addColumn: { id: "state", label: "state" } }] }]), "steps[0].apply[0].insert.cells.state", /does not exist yet: steps\[1\] adds it/);
    expectError(withSteps([{ apply: [{ table: "orders", removeColumn: "note" }] }, { apply: [insert("r4", { note: "x" })] }]), "steps[1].apply[0].insert.cells.note", /was removed at steps\[0\], so its cells take no new values/);
  });

  it("accepts cells in a column added earlier in the same step", () => {
    expectValid(withSteps([{ apply: [{ table: "orders", addColumn: { id: "state", label: "state" } }, insert("r4", { state: "new" })] }]));
  });
});

describe("apply: update", () => {
  it("rejects a row that does not exist, with the rows that do", () => {
    expect(expectError(withSteps([{ apply: [{ table: "orders", update: "r9", cells: { note: "x" } }] }]), "steps[0].apply[0].update", /No row "r9" in "orders"/).hint).toMatch(/Did you mean "r1"\?|Rows of "orders"/);
  });

  it("rejects a row written with its table, and names its own id", () => {
    expect(expectError(withSteps([{ apply: [{ table: "orders", update: "orders#r1", cells: { note: "x" } }] }]), "steps[0].apply[0].update", /"orders#r1" is not a row id of "orders"/).hint).toMatch(/own id, "r1"/);
  });

  it("rejects a row that a later step inserts, and one inserted by a later entry of the same step", () => {
    expectError(withSteps([{ apply: [{ table: "orders", update: "r4", cells: { note: "x" } }] }, { apply: [insert("r4")] }]), "steps[0].apply[0].update", /does not exist yet: steps\[1\] inserts it/);
    expectError(withSteps([{ apply: [{ table: "orders", delete: "r4" }, insert("r4")] }]), "steps[0].apply[0].delete", /inserted only by a later entry of this step/);
  });

  it("rejects a deleted row", () => {
    expect(expectError(withSteps([{ apply: [{ table: "orders", delete: "r1" }] }, { apply: [{ table: "orders", update: "r1", cells: { note: "x" } }] }]), "steps[1].apply[0].update", /was deleted at steps\[0\], so it cannot change again/).hint).toMatch(/stays in the picture/);
  });

  it("rejects a row inserted in the same step", () => {
    expect(expectError(withSteps([{ apply: [insert("r4"), { table: "orders", update: "r4", cells: { note: "x" } }] }]), "steps[0].apply[1].update", /inserted in this step, so it cannot be updated in the same step/).hint).toMatch(/Give the values in the insert/);
  });

  it("rejects an update and a delete of one row in one step, in either order", () => {
    expectError(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "x" } }, { table: "orders", delete: "r1" }] }]), "steps[0].apply[1].delete", /updated in this step, by apply\[0\], so it cannot be deleted in the same step/);
    expectError(withSteps([{ apply: [{ table: "orders", delete: "r1" }, { table: "orders", update: "r1", cells: { note: "x" } }] }]), "steps[0].apply[1].update", /deleted in this step, so it cannot be updated in it/);
  });

  it("needs cells, and at least one", () => {
    expectError(withSteps([{ apply: [{ table: "orders", update: "r1" }] }]), "steps[0].apply[0].cells", /An "update" needs "cells"/);
    expectError(withSteps([{ apply: [{ table: "orders", update: "r1", cells: {} }] }]), "steps[0].apply[0].cells", /"cells" is empty/);
  });

  it("updates a cell at most once per step", () => {
    const issue = expectError(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "x" } }, { table: "orders", update: "r1", cells: { note: "y" } }] }]), "steps[0].apply[1].cells.note", /"orders#r1.note" is already updated by apply\[0\] in this step/);
    expect(issue.hint).toMatch(/at most once per step/);
    expectValid(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "x" } }, { table: "orders", update: "r1", cells: { total: 1 } }] }]));
  });

  it("rejects cells of removed, unknown or later columns", () => {
    expectError(withSteps([{ apply: [{ table: "orders", removeColumn: "note" }] }, { apply: [{ table: "orders", update: "r1", cells: { note: "x" } }] }]), "steps[1].apply[0].cells.note", /was removed at steps\[0\]/);
    expectError(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { notes: "x" } }] }]), "steps[0].apply[0].cells.notes", /No column "notes"/);
    expect(expectError(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { "orders.note": "x" } }] }]), 'steps[0].apply[0].cells["orders.note"]', /is not a column id of "orders"/).hint).toBe('Write the column\'s own id, "note".');
  });

  it("warns about a cell that gets the value it already has, and does not mark it", () => {
    expectWarning(withSteps([{ apply: [{ table: "orders", update: "r2", cells: { note: null, total: 2 } }] }]), "steps[0].apply[0].cells.note", /value it already has/);
  });

  it("may update a cell of a column added in the same step, and a row updated in an earlier step", () => {
    expectClean(withSteps([{ apply: [{ table: "orders", addColumn: { id: "state", label: "state" }, fill: "new" }, { table: "orders", update: "r1", cells: { state: "paid" } }] }, { apply: [{ table: "orders", update: "r1", cells: { state: "shipped" } }] }]));
  });
});

describe("apply: delete, addColumn and removeColumn", () => {
  it("rejects deleting a row twice, in one step or across steps", () => {
    expectError(withSteps([{ apply: [{ table: "orders", delete: "r1" }] }, { apply: [{ table: "orders", delete: "r1" }] }]), "steps[1].apply[0].delete", /already deleted at steps\[0\]/);
    expectError(withSteps([{ apply: [{ table: "orders", delete: "r1" }, { table: "orders", delete: "r1" }] }]), "steps[0].apply[1].delete", /already deleted in this step, by apply\[0\]/);
  });

  it("allows inserting and deleting a row in one step, in that order", () => {
    expectValid(withSteps([{ apply: [insert("r4"), { table: "orders", delete: "r4" }] }]));
  });

  it("rejects adding a column the table has, removed ones included", () => {
    expectError(withSteps([{ apply: [{ table: "orders", addColumn: { id: "note", label: "note" } }] }]), "steps[0].apply[0].addColumn.id", /The column "note" already exists in "orders"\./);
    expectError(withSteps([{ apply: [{ table: "orders", removeColumn: "note" }] }, { apply: [{ table: "orders", addColumn: { id: "note", label: "note" } }] }]), "steps[1].apply[0].addColumn.id", /removed at steps\[0\] and stays in the picture/);
  });

  it("rejects removing a column that is unknown, added later or removed already", () => {
    expect(expectError(withSteps([{ apply: [{ table: "orders", removeColumn: "nots" }] }]), "steps[0].apply[0].removeColumn", /No column "nots"/).hint).toBe('Did you mean "note"?');
    expectError(withSteps([{ apply: [{ table: "orders", removeColumn: "state" }] }, { apply: [{ table: "orders", addColumn: { id: "state", label: "state" } }] }]), "steps[0].apply[0].removeColumn", /does not exist yet: steps\[1\] adds it/);
    expectError(withSteps([{ apply: [{ table: "orders", removeColumn: "note" }] }, { apply: [{ table: "orders", removeColumn: "note" }] }]), "steps[1].apply[0].removeColumn", /already removed at steps\[0\]/);
    expectError(withSteps([{ apply: [{ table: "orders", removeColumn: "note" }, { table: "orders", removeColumn: "note" }] }]), "steps[0].apply[1].removeColumn", /already removed in this step/);
  });

  it("allows fill with null, and an addColumn without fill", () => {
    expectClean(withSteps([{ apply: [{ table: "orders", addColumn: { id: "a", label: "a" }, fill: null }, { table: "orders", addColumn: { id: "b", label: "b" } }] }]));
  });

  it("every issue of a broken scene has a hint", () => {
    const scene = clone(withSteps([{ apply: [{ table: "orders" }, { table: "ordrs", delete: "r1" }, { table: "orders", update: "r9", cells: { note: "x" } }, insert("r1"), { table: "orders", removeColumn: "zz" }] }]));
    const result = validateScene(scene);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.length).toBeGreaterThanOrEqual(5);
    for (const issue of result.issues) expect(issue.hint, issue.message).toBeTruthy();
  });
});

describe("the catalog entry of the table template", () => {
  const ROOT = new URL("../", import.meta.url);
  const entry = JSON.parse(readFileSync(new URL("catalog/table.json", ROOT), "utf8")) as { name: string; summary: string; dataSchema: Json; stepSchema: Json; example: { data: Json; steps: Json[] } };
  const Ajv = createRequire(import.meta.url)("ajv") as new (options: object) => { compile(schema: object): ((data: unknown) => boolean) & { errors?: unknown }; addSchema(schema: object, key: string): void; getSchema(key: string): (((data: unknown) => boolean) & { errors?: unknown }) | undefined };
  const draft7 = (schema: Json): Json => {
    const { $schema: _schema, ...rest } = clone(schema);
    return rest;
  };
  const ajv = new Ajv({ allErrors: true, unknownFormats: "ignore" });
  ajv.addSchema(draft7(entry.stepSchema), "step");
  const data = ajv.compile(draft7(entry.dataSchema));
  const step = ajv.getSchema("step");
  const steps = ajv.getSchema("step#/$defs/steps");

  it("has the summary of the guidance, word for word", () => {
    const guidance = readFileSync(new URL("gen/guidance/table.md", ROOT), "utf8");
    const summary = /## Summary\s+([\s\S]*?)\n## /.exec(guidance)?.[1] ?? "";
    const one = (text: string) => text.replace(/\s+/g, " ").trim();
    expect(one(entry.summary)).toBe(one(summary));
    expect(entry.summary.split(/(?<=\.)\s/).length).toBeLessThanOrEqual(2);
  });

  it("its example is the contract's example and passes both schemas", () => {
    const { template: _template, steps: exampleSteps, version: _version, ...rest } = example("table-order-status");
    expect(entry.example).toEqual({ data: rest, steps: exampleSteps });
    expect(data(entry.example.data), JSON.stringify(data.errors)).toBe(true);
    expect(steps?.(entry.example.steps)).toBe(true);
  });

  it.each(["table-limits", "table-marks", "table-three", "table-narrow", "table-long-values"])("the stress scene %s passes both schemas", (name) => {
    const { template: _template, steps: sceneSteps, version: _version, id: _id, ...rest } = tableFixture(name);
    expect(data(rest), JSON.stringify(data.errors)).toBe(true);
    for (const s of sceneSteps as Json[]) expect(step?.(s), JSON.stringify(step?.errors)).toBe(true);
  });

  it("the schemas refuse what the structure forbids: a change on an inserted row, an unknown operation, a fourth table", () => {
    expect(step?.({ apply: [{ table: "orders", insert: { id: "r9", cells: {}, change: "added" } }] })).toBe(false);
    expect(step?.({ apply: [{ table: "orders", upsert: "r1" }] })).toBe(false);
    const four = { title: "T", tables: Array.from({ length: 4 }, (_, i) => ({ id: `t${String(i)}`, label: "t", columns: [{ id: "a", label: "a" }], rows: [] })) };
    expect(data(four)).toBe(false);
  });
});
