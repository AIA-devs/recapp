export const TIMELINE_LIMITS = {
  lanes: { recommended: 8, hard: 16 },
  groups: { recommended: 3, hard: 4 },
  spans: { recommended: 16, hard: 40 },
  spansPerLane: { recommended: 4, hard: 12 },
  events: { recommended: 6, hard: 16 },
  timesPerStep: { recommended: 6, hard: 40 },
  shortSpan: 100,
} as const;
