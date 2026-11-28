export const PIPELINE_LIMITS = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 },
} as const;
