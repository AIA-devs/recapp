import type { ChartSceneInput } from "./schema.js";
import type { ChartPlot, ChartScene, ChartStep, ChartTile } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

type PlotInput = NonNullable<ChartSceneInput["plot"]>;

function normalisePlot(plot: PlotInput): ChartPlot {
  const { categories, series, thresholds, stacked, horizontal, delta, ...rest } = plot;
  return {
    ...(strip({ ...rest }) as Omit<ChartPlot, "categories" | "series" | "thresholds" | "stacked" | "horizontal" | "delta">),
    stacked: stacked ?? false,
    horizontal: horizontal ?? false,
    delta: delta ?? false,
    categories: categories.map((category) => strip({ ...category })),
    series: series.map((entry) => strip({ ...entry, values: { ...entry.values } })),
    thresholds: (thresholds ?? []).map((threshold) => strip({ ...threshold })),
  };
}

function normaliseStep(step: ChartSceneInput["steps"][number]): ChartStep {
  const { values, ...rest } = step;
  const out = strip({ ...rest }) as ChartStep;
  if (values) out.values = { ...values };
  return out;
}

export function normaliseChartScene(scene: ChartSceneInput): ChartScene {
  const out: ChartScene = {
    version: 1,
    template: "chart",
    title: scene.title,
    tiles: (scene.tiles ?? []).map((tile) => strip({ ...tile }) as ChartTile),
    steps: scene.steps.map(normaliseStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.plot) out.plot = normalisePlot(scene.plot);
  return out;
}
