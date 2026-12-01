export const RULER_LIMITS = {
  rates: { recommended: 2, hard: 4 },
  windows: { recommended: 3, hard: 6 },
  pins: { recommended: 4, hard: 8 },
  gaps: { recommended: 2, hard: 4 },
  readouts: { recommended: 2 },
  place: { recommended: 3, hard: 10 },
  unit: { recommended: 8, hard: 16 },
  rateLabel: { recommended: 20, hard: 40 },
  ticks: { recommended: { min: 3, max: 9 }, hard: { min: 2, max: 13 } },
} as const;
