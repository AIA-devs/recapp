import { readFileSync } from "node:fs";
import { validateScene } from "../src/core/validate.js";
import { TableEngine } from "../src/templates/table/engine.js";
import type { TableScene } from "../src/templates/table/types.js";
import { clone, type Json } from "./helpers.js";

const ROOT = new URL("../", import.meta.url);

export function tableFixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/table/${name}.json`, ROOT), "utf8")) as Json;
}

export function tableBase(): Json {
  return {
    version: 1,
    id: "base-table",
    template: "table",
    title: "Orders",
    tables: [
      {
        id: "orders",
        label: "orders",
        columns: [
          { id: "id", label: "id", align: "right" },
          { id: "total", label: "total", sublabel: "numeric", align: "right" },
          { id: "note", label: "note" },
        ],
        rows: [
          { id: "r1", cells: { id: 1, total: "49.00", note: "first" } },
          { id: "r2", cells: { id: 2, total: 1.5, note: null } },
          { id: "r3", cells: { id: 3, total: true } },
        ],
      },
      {
        id: "log",
        label: "order_log",
        hidden: true,
        columns: [{ id: "order", label: "order_id" }],
        rows: [],
      },
    ],
    steps: [{ say: "One." }, { say: "Two." }, { say: "Three." }, { say: "Four." }],
  };
}

export function withSteps(steps: Json[], scene: Json = tableBase()): Json {
  const copy = clone(scene);
  const list = [...steps];
  while (list.length < 4) list.push({ say: "More." });
  copy["steps"] = list;
  return copy;
}

export function tableEngine(input: unknown): TableEngine {
  const result = validateScene(input);
  if (!result.ok) throw new Error(`Expected a valid table scene, got ${JSON.stringify(result.issues, null, 1)}`);
  return new TableEngine(result.value as TableScene);
}
