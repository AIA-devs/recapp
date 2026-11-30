export const ANATOMY_LIMITS = {
  parts: { recommended: 3, hard: 4 },
  figure: { recommended: 12, hard: 20 },
  caption: { recommended: 10, hard: 16 },
  terms: { recommended: 10, hard: 16 },
  outcomes: { recommended: 2, hard: 4 },
  outcomeLabel: { recommended: 28, hard: 28 },
  outcomeSublabel: { recommended: 32, hard: 32 },
  ghosts: { recommended: 1, hard: 3 },
  figuresPerStep: { recommended: 4, hard: 16 },
  nesting: 3,
  termText: { hard: 24 },
  termScript: { hard: 16 },
  termUnit: { hard: 12 },
} as const;

export const FIGURE_NAMES = ["amount", "price", "value"] as const;
export type FigureName = (typeof FIGURE_NAMES)[number];

export const OPERATOR_GLYPHS: Readonly<Record<FigureName, string>> = { amount: "", price: "×", value: "=" };

export const OPS = [">=", ">", "<=", "<"] as const;
export type Op = (typeof OPS)[number];

export const OP_GLYPH: Readonly<Record<Op, string>> = { ">=": "≥", ">": ">", "<=": "≤", "<": "<" };

export const THRESHOLD_STATUSES = ["idle", "ok", "error", "off"] as const;

export const ANATOMY_KINDS = ["figure", "evaluate", "decide"] as const;
