export const FORMULA_LIMITS = {
  lines: { recommended: 3, hard: 4 },
  terms: { recommended: 12, hard: 24 },
  nesting: { recommended: 2, hard: 3 },
  text: { recommended: 12, hard: 24 },
  script: { recommended: 8, hard: 16 },
  unit: { recommended: 6, hard: 12 },
  label: { recommended: 16, hard: 28 },
  results: { recommended: 1, hard: 1 },
  put: { recommended: 3, hard: 12 },
  strike: { recommended: 2, hard: 8 },
  width: { recommended: 110 },
  height: { recommended: 60 },
} as const;

export const ALIGNS = ["equals", "left"] as const;

export type Align = (typeof ALIGNS)[number];

export const OPERATORS: ReadonlySet<string> = new Set(["=", "≈", "≠", "<", ">", "≤", "≥", "+", "−", "-", "×", "·", "÷", "/", "→", "⇒", "(", ")"]);

export const EQUALS: ReadonlySet<string> = new Set(["=", "≈"]);

export function isOperator(term: string): boolean {
  return OPERATORS.has(term);
}

export function operatorText(term: string): string {
  return term === "-" ? "−" : term;
}

export const PUT_TEXT_MAX = 24;
