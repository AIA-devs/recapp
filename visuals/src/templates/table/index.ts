import { defineTemplate } from "../../core/define.js";
import { estimateTableSize } from "./budget.js";
import { checkTable } from "./check.js";
import { TableEngine } from "./engine.js";
import type { TableFrame } from "./frame.js";
import { normaliseTableScene } from "./normalise.js";
import { tableSceneSchema, type TableSceneInput } from "./schema.js";
import { TABLE_CSS } from "./style.js";
import type { TableScene } from "./types.js";

export const table = defineTemplate<TableSceneInput, TableScene, TableFrame>({
  name: "table",
  summary:
    "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: tableSceneSchema,
  css: TABLE_CSS,
  normalise: normaliseTableScene,
  check: (parsed, scene, ctx) => {
    checkTable(parsed, scene, ctx);
  },
  size: (scene) => estimateTableSize(scene),
  engine: (scene) => new TableEngine(scene),
});
