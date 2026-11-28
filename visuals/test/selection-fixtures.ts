import type { Visual } from "../src/delivery.js";
import { clone, type Json } from "./helpers.js";

export function shopScene(): Json {
  return {
    version: 1,
    id: "shop",
    template: "flow",
    title: "Shop orders",
    nodes: [
      { id: "web", kind: "client", label: "Web shop" },
      {
        id: "api",
        kind: "service",
        label: "Orders API",
        group: "backend",
        note: "Handles orders.",
        ref: [{ file: "src/api.ts", line: 3, symbol: "create" }, { file: "src/routes.ts" }],
        data: { port: 8080, tls: true, ratio: 1.5 },
        inside: {
          direction: "down",
          nodes: [
            { id: "handler", kind: "function", label: "createOrder", group: "core", note: "Entry point of the API." },
            { id: "validate", kind: "function", label: "validateCart", group: "core" },
            { id: "log", kind: "file", label: "audit.log" },
          ],
          edges: [
            { from: "handler", to: "validate", label: "check" },
            { from: "handler", to: "log", style: "async" },
          ],
          groups: [{ id: "core", label: "Core" }],
        },
      },
      { id: "db", kind: "database", label: "Postgres", sublabel: "orders", group: "backend", note: "Stores orders." },
    ],
    edges: [
      { from: "web", to: "api", label: "POST /orders" },
      { from: "api", to: "db", label: "INSERT" },
    ],
    groups: [{ id: "backend", label: "Backend" }],
    steps: [
      { part: "Order", say: "The shop sends the order.", send: [{ path: ["web", "api"], label: "order" }], focus: ["api"] },
      { set: { db: { status: "busy", badge: "+1 row" } }, mark: { db: "changed" }, callout: [{ at: "db", text: "Writes one row" }], title: "Saving" },
      { open: "api", say: "Inside the API.", send: [{ path: ["handler", "validate"], label: "cart" }] },
      { open: null },
    ],
  };
}

export function teamVisual(): Visual {
  return {
    template: "flow",
    data: {
      title: "Two databases",
      nodes: [
        { id: "main", kind: "database", label: "Main database", note: "Takes every write." },
        { id: "replica", kind: "database", label: "Replica", note: "A read-only copy of the main database." },
      ],
      edges: [{ from: "main", to: "replica", label: "replication", style: "data" }],
    },
    steps: [{ say: "The main database copies every change to the replica." }],
  };
}

export function visualOf(scene: Json): Visual {
  const { template, steps, version: _version, ...data } = clone(scene);
  return { template: template as string, data, steps: steps as unknown[] };
}
