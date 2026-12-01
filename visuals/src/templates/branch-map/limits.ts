export const BM_LIMITS = {
  branches: { recommended: 4, hard: 8 },
  commits: { recommended: 10, hard: 24 },
  columns: { recommended: 14, hard: 30 },
  labelled: { recommended: 8 },
  commitLabel: { recommended: 16, hard: 28 },
  branchLabel: { recommended: 32, hard: 60 },
  chips: { recommended: 2, hard: 4 },
  chipLabel: { recommended: 24, hard: 40 },
  brackets: { recommended: 3, hard: 6 },
  links: { recommended: 3, hard: 8 },
  gutter: { recommended: 2, hard: 3 },
} as const;

export const TONES = ["plain", "strong", "unsure"] as const;
export const LINK_KINDS = ["landed", "replaced", "related"] as const;
export const BRANCH_STATUSES = ["idle", "ok", "error", "off"] as const;
export const COMMIT_STATUSES = ["idle", "active", "ok", "error", "off"] as const;
export const SHA_PATTERN = /^[0-9a-f]{4,40}$/;
export const SHA_SHOWN = 7;
export const LABEL_PX = 13;
