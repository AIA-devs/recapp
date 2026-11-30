export const CHECKLIST_LIMITS = {
  asks: { recommended: 7, hard: 20 },
  work: { recommended: 8, hard: 24 },
  risks: { recommended: 4, hard: 8 },
  details: { recommended: 2, hard: 3 },
  detail: { recommended: 48, hard: 100 },
  outcome: { recommended: 48, hard: 100 },
  answers: { recommended: 3, hard: 8 },
  about: { recommended: 2, hard: 6 },
} as const;

export const RESULTS = ["done", "partly", "not-done", "changed", "dropped"] as const;
export const LEVELS = ["low", "medium", "high"] as const;

export type Result = (typeof RESULTS)[number];
export type Level = (typeof LEVELS)[number];

export function isResult(value: unknown): value is Result {
  return typeof value === "string" && (RESULTS as readonly string[]).includes(value);
}

export function isLevel(value: unknown): value is Level {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}
