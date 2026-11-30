export const TR_LIMITS = {
  iterations: { min: 2, recommendedMin: 3, recommended: 8, hard: 16 },
  rails: { hard: 2 },
  ghosts: { recommended: 2, hard: 4 },
  label: { recommended: 8, hard: 16 },
  failed: { recommended: 24, hard: 40 },
  standing: { hard: 16 },
  unit: { recommended: 6, hard: 12 },
  axisLabel: { hard: 32 },
} as const;

export const BETTER = ["higher", "lower"] as const;
export const ROLES = ["enter", "stay"] as const;
export const STARTS = ["in", "out"] as const;
export const RESERVED = ["start", "end"] as const;

export type Better = (typeof BETTER)[number];
export type Role = (typeof ROLES)[number];
export type Start = (typeof STARTS)[number];

export const LABEL_PX = 13;
