export const STATES_LIMITS = {
  states: { min: 1, recommendedMin: 3, recommended: 8, hard: 20 },
  transitions: { recommended: 14, hard: 40 },
  via: { recommended: 4, hard: 8 },
  layers: { right: 4, down: 6 },
  perLayer: { right: 5, down: 3 },
  endsPerSide: 4,
  label: { recommended: 16, hard: 60 },
  sublabel: { recommended: 20, hard: 60 },
  item: { recommended: 16, hard: 60 },
  tag: { recommended: 12, hard: 24 },
} as const;
