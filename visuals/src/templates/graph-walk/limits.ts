export const GW_LIMITS = {
  nodes: { recommended: 16, hard: 30 },
  edges: { recommended: 30, hard: 60 },
  seeds: { recommended: 4, hard: Infinity },
  steps: { recommended: 20, hard: 24 },
  layersRight: { recommended: 6, hard: Infinity },
  layersDown: { recommended: 5, hard: Infinity },
  perLayerRight: { recommended: 5, hard: Infinity },
  perLayerDown: { recommended: 4, hard: Infinity },
  queue: { recommended: 8, hard: 16 },
  visit: { recommended: 2, hard: 4 },
  hops: { recommended: 6, hard: 12 },
  ghosts: { recommended: 4, hard: 12 },
  insides: { recommended: 3, hard: 8 },
  nodeLabel: { recommended: 16, hard: 60 },
  edgeLabel: { recommended: 12, hard: 60 },
  sublabel: { recommended: 20, hard: 60 },
  value: { recommended: 10, hard: 24 },
  weight: { recommended: 10, hard: 24 },
  failure: { recommended: 20, hard: 40 },
  ghostLabel: { recommended: 24, hard: 60 },
  taintLabel: { recommended: 12, hard: 24 },
  queueLabel: { recommended: 16, hard: 40 },
  count: { min: 1, max: 999_999_999 },
} as const;

export const DIRECTIONS = ["right", "down"] as const;
export const ORDERS = ["fifo", "lifo"] as const;
export const INSIDE_TEMPLATES = ["anatomy", "formula", "table", "code"] as const;

export type Direction = (typeof DIRECTIONS)[number];
export type QueueOrder = (typeof ORDERS)[number];
export type InsideTemplate = (typeof INSIDE_TEMPLATES)[number];

export const INSIDE_FIELDS: Readonly<Record<InsideTemplate, readonly string[]>> = {
  anatomy: ["figures", "evaluate", "decide"],
  formula: ["put", "strike"],
  table: ["apply"],
  code: [],
};

export const WALK_FIELDS = ["restart", "visit", "enqueue", "write", "race", "fail", "taint", "open"] as const;

export const DEFAULT_TAINT = "uncertain";
export const DEFAULT_QUEUE_ID = "queue";
