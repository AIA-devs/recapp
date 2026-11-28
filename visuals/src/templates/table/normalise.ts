import type { TableSceneInput } from "./schema.js";
import type { ApplyEntry, NewColumn, TableColumn, TableDef, TableScene, TableStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

type ColumnInput = TableSceneInput["tables"][number]["columns"][number];
type NewColumnInput = NonNullable<NonNullable<TableSceneInput["steps"][number]["apply"]>[number]["addColumn"]>;

function normaliseColumn(column: ColumnInput): TableColumn {
  return strip({ ...column, align: column.align ?? "left" }) as TableColumn;
}

function normaliseNewColumn(column: NewColumnInput): NewColumn {
  const { change: _change, ...rest } = column;
  return strip({ ...rest, align: column.align ?? "left" }) as NewColumn;
}

function normaliseTable(table: TableSceneInput["tables"][number]): TableDef {
  const { columns, rows, ...rest } = table;
  return { ...(strip({ ...rest }) as Omit<TableDef, "columns" | "rows">), columns: columns.map(normaliseColumn), rows: rows.map((row) => strip({ ...row, cells: { ...row.cells } }) as TableDef["rows"][number]) };
}

function normaliseEntry(entry: NonNullable<TableSceneInput["steps"][number]["apply"]>[number]): ApplyEntry {
  const { addColumn, insert, cells, ...rest } = entry;
  const out = strip({ ...rest }) as ApplyEntry;
  if (insert) {
    const { change: _change, ...row } = insert;
    out.insert = strip({ ...row, cells: { ...row.cells } }) as ApplyEntry["insert"] & object;
  }
  if (cells) out.cells = { ...cells };
  if (addColumn) out.addColumn = normaliseNewColumn(addColumn);
  return out;
}

function normaliseStep(step: TableSceneInput["steps"][number]): TableStep {
  const { apply, ...rest } = step;
  const out = strip({ ...rest }) as TableStep;
  if (apply) out.apply = apply.map(normaliseEntry);
  return out;
}

export function normaliseTableScene(scene: TableSceneInput): TableScene {
  const out: TableScene = {
    version: 1,
    template: "table",
    title: scene.title,
    tables: scene.tables.map(normaliseTable),
    steps: scene.steps.map(normaliseStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  return out;
}
