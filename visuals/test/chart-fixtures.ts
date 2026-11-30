import { validateScene } from "../src/scenes.js";
import { ChartEngine } from "../src/templates/chart/engine.js";
import type { ChartScene } from "../src/templates/chart/types.js";
import { clone, type Json } from "./helpers.js";

export function chartScene(): Json {
  return {
    version: 1,
    id: "base",
    template: "chart",
    title: "Base chart",
    tiles: [{ id: "p95", label: "p95", value: 210, unit: "ms", before: 820, better: "lower" }],
    plot: {
      id: "latency",
      label: "p95 by endpoint",
      kind: "bar",
      unit: "ms",
      delta: true,
      categories: [
        { id: "list", label: "List" },
        { id: "item", label: "Item" },
      ],
      series: [
        { id: "old", label: "Before", role: "before", values: { list: 820, item: 340 } },
        { id: "new", label: "After", role: "after", hidden: true, values: { list: 140, item: 120 } },
      ],
      thresholds: [{ id: "slo", label: "target 300 ms", value: 300 }],
    },
    steps: [{ say: "One." }, { show: ["new"] }, { values: { "new.item": 180 } }, { say: "Four." }],
  };
}

export function stackedScene(): Json {
  return {
    version: 1,
    id: "stack",
    template: "chart",
    title: "Stacked chart",
    plot: {
      id: "stages",
      label: "Time per stage",
      kind: "bar",
      stacked: true,
      unit: "min",
      categories: [
        { id: "before", label: "Before" },
        { id: "after", label: "After", hidden: true },
      ],
      series: [
        { id: "install", label: "Install", values: { before: 5.8, after: 0.9 } },
        { id: "rest", label: "Rest", hidden: true, values: { before: 8.3, after: 8.3 } },
      ],
    },
    steps: [{ say: "One." }, { show: ["rest"] }, { show: ["after"] }, { values: { "install.after": 2.4 } }],
  };
}

export function lineScene(): Json {
  return {
    version: 1,
    id: "line",
    template: "chart",
    title: "Line chart",
    plot: {
      id: "runs",
      label: "Runs",
      kind: "line",
      unit: "min",
      categories: [
        { id: "a", label: "#1" },
        { id: "b", label: "#2" },
        { id: "c", label: "#3" },
      ],
      series: [{ id: "total", label: "Total", values: { a: 16, b: 15 } }],
      thresholds: [{ id: "budget", label: "budget 10 min", value: 10 }],
    },
    steps: [{ say: "One." }, { values: { "total.c": 7 } }, { values: { "total.b": 9 } }, { values: { "total.c": null } }],
  };
}

export function withPlot(scene: Json, plot: Json): Json {
  const copy = clone(scene);
  copy["plot"] = { ...(copy["plot"] as Json), ...plot };
  return copy;
}

export function withSteps(scene: Json, steps: Json[]): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function chartEngine(input: unknown): ChartEngine {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  return new ChartEngine(result.value as ChartScene);
}
