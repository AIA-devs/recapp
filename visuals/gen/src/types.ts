export interface Ref {
  file: string;
  line?: number;
  symbol?: string;
}

export interface Issue {
  path: string;
  message: string;
  hint?: string;
}

export type Form = "scene" | "visual";

export interface Scene {
  version?: number;
  id?: string;
  template: string;
  title: string;
  summary?: string;
  steps: unknown[];
  [key: string]: unknown;
}

export interface Visual {
  template: string;
  data: Record<string, unknown>;
  steps: unknown[];
}

export type ValidationResult =
  | { ok: true; value: unknown; warnings: Issue[] }
  | { ok: false; issues: Issue[]; warnings: Issue[] };

export interface ChangedFile {
  path: string;
  status: string;
  additions: number;
  deletions: number;
  binary?: boolean;
}

export interface SourceFile {
  path: string;
  content: string;
  truncated?: boolean;
}

export interface RepoInfo {
  root?: string;
  url?: string;
  base?: string;
  head?: string;
  change?: string;
}

export interface WorkContext {
  asked: string;
  done: string;
  repo?: RepoInfo;
  files?: ChangedFile[];
  diff?: string;
  diffTruncated?: boolean;
  sources?: SourceFile[];
  commits?: string[];
  notes?: string;
}

export interface OutlineVisual {
  id: string;
  template: string;
  title: string;
  question: string;
  purpose: string;
  mustShow: string[];
  objects: string[];
  beats: string[];
}

export interface Outline {
  visuals: OutlineVisual[];
  skipped: string;
}

export type StageName = "context" | "outline" | "objects" | "steps" | "validate" | "check";

export const GLOBAL_STAGES = ["context", "outline"] as const;
export const VISUAL_STAGES = ["objects", "steps", "validate", "check"] as const;
export const STAGES: readonly StageName[] = [...GLOBAL_STAGES, ...VISUAL_STAGES];

export type GlobalStage = (typeof GLOBAL_STAGES)[number];
export type VisualStage = (typeof VISUAL_STAGES)[number];

export interface RefCheck {
  path: string;
  ref: Ref;
  ok: boolean;
  problem?: string;
  hint?: string;
  inDiff: boolean;
  side?: "head" | "base";
  excerpt?: string;
  unchecked?: boolean;
}

export interface ValidationRound {
  round: number;
  file: string;
  ok: boolean;
  issues: Issue[];
  warnings: Issue[];
  refIssues: Issue[];
  breaches: Issue[];
  changes?: string[];
}

export interface ValidationLog {
  validator: string;
  form: Form;
  ok: boolean;
  refsOk: boolean;
  limitsOk: boolean;
  stopped?: string;
  rounds: ValidationRound[];
  final: string;
}

export type Verdict = "pass" | "fail";

export interface CheckVerdict {
  point: string;
  verdict: Verdict;
  reason: string;
}

export interface CheckLog {
  verdicts: CheckVerdict[];
  fixes: string[];
  improved: boolean;
  outcome: "no-fail" | "improved" | "improvement-invalid" | "incomplete" | "skipped";
  complete: boolean;
  missing: string[];
  improveChanges?: string[];
  rejected?: string;
  improveValidation?: ValidationLog;
}

export interface VisualResult {
  id: string;
  template: string;
  title: string;
  question: string;
  valid: boolean;
  refsOk: boolean;
  repairRounds: number;
  improved: boolean;
  issues: Issue[];
  warnings: Issue[];
  breaches: Issue[];
  selfCheck: CheckLog["outcome"] | "not run";
  scene: Scene | null;
  visual: Visual | null;
  sceneFile: string | null;
  visualFile: string | null;
  formsAgree: boolean | null;
  coreReady: boolean | null;
  coreIssues: Issue[];
}
