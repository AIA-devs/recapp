export const TREE_LIMITS = {
  nodes: { recommended: 30, hard: 80 },
  roots: { recommended: 3, hard: 10 },
  children: { recommended: 8, hard: 24 },
  depth: { recommended: 4, hard: 8 },
  perDepth: { recommended: 5, hard: 16 },
  text: { recommended: 20, hard: 60 },
  stepIds: { recommended: 3, hard: 20 },
} as const;

export const LOOKS = ["list", "tree"] as const;
export const KINDS = ["folder", "file", "module", "component", "function", "generic"] as const;

export type Look = (typeof LOOKS)[number];
export type Kind = (typeof KINDS)[number];

export function isLook(value: unknown): value is Look {
  return typeof value === "string" && (LOOKS as readonly string[]).includes(value);
}

export function isKind(value: unknown): value is Kind {
  return typeof value === "string" && (KINDS as readonly string[]).includes(value);
}
