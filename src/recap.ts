import type { RecapBridge } from "./voice/bridge.js";
import type { RecapGuide } from "./voice/guide.js";
import type { SessionRef, UserRequest } from "./agents/types.js";
import type { ClipWord, Failure, Presentation, Snapshot, Timeline } from "./presentation.js";
import type { SignIn } from "./signin.js";

export type StageStatus = "pending" | "running" | "done" | "failed";

export interface StageState {
  name: string;
  status: StageStatus;
  note: string | null;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

export type ItemStatus = "done" | "done_differently" | "partly_done" | "not_done" | "not_verified";

export interface BriefItem {
  request: string;
  sourceMessages: number[];
  status: ItemStatus;
  result: string;
  evidence: string;
}

export interface Brief {
  title: string;
  summary: string;
  items: BriefItem[];
  decisions: { decision: string; reason: string }[];
  run: { kind: "web_app" | "api" | "cli" | "library" | "none"; install: string; start: string; url: string; portEnv: string; reset: string; notes: string };
  demo: { title: string; shows: number[]; steps: string[] }[];
  questions: { question: string; answer: string }[];
  risks: string[];
}

export type RecapLength = "short" | "full";

export const RECAP_LENGTHS: readonly RecapLength[] = ["short", "full"];

export function recapLength(value: unknown): RecapLength | null {
  return RECAP_LENGTHS.find((length) => length === value) ?? null;
}

export interface RecapOptions {
  model: string | null;
  language: string | null;
  reset: boolean;
  length?: RecapLength;
}

export interface Product {
  command: string;
  url: string;
  portEnv: string;
  port: number | null;
  ownerChecked: boolean;
}

export interface PullRequest {
  url: string;
  owner: string;
  repo: string;
  number: number;
  title: string;
  body: string;
  base: string;
  head: string;
  headSha: string;
  files: string[];
  diff: string;
  diffCut: boolean;
}

export type RecapScope =
  | { kind: "changes"; from: string; requests: string[]; language?: string | null }
  | { kind: "focus"; text: string; prs: PullRequest[]; run: string | null }
  | { kind: "items"; kept: string[]; left: string[]; since: boolean };

export interface EarlierRecap {
  id: string;
  createdAt: string;
}

export interface Choice {
  ticked: number[];
  earlier: number[];
  until: string;
  done: boolean;
}

export function runPullRequest(scope: RecapScope | null | undefined): PullRequest | null {
  if (!scope || scope.kind !== "focus" || scope.run === null) return null;
  return scope.prs.find((pr) => pr.url === scope.run) ?? null;
}

export function scopeLabel(scope: RecapScope | null | undefined): string | null {
  if (scope?.kind === "items") {
    const count = `${scope.kept.length} of ${scope.kept.length + scope.left.length} items`;
    return scope.since ? `Since the last recap: ${count}` : `Chosen: ${count}`;
  }
  if (!scope || scope.kind !== "focus") return null;
  const [only] = scope.prs;
  if (only && scope.prs.length === 1) return `Pull request #${only.number}${only.title ? `: ${only.title}` : ""}`;
  if (scope.prs.length > 1) {
    const repos = new Set(scope.prs.map((pr) => `${pr.owner}/${pr.repo}`.toLowerCase()));
    return `Pull requests ${scope.prs.map((pr) => (repos.size > 1 ? `${pr.owner}/${pr.repo}#${pr.number}` : `#${pr.number}`)).join(", ")}`;
  }
  return `Focus: ${scope.text}`;
}

export function productDir(recap: Pick<Recap, "session" | "workdir">): string {
  return recap.workdir ?? recap.session.cwd;
}

export interface NarrationClip {
  pointIndex: number;
  beatIndex: number;
  file: string;
  durationMs: number;
  words?: ClipWord[];
}

export interface Narration {
  provider: string;
  model: string;
  voiceId: string;
  characters: number;
  clips: NarrationClip[];
}

export interface Recap {
  id: string;
  createdAt: string;
  session: SessionRef;
  options: RecapOptions;
  language?: string | null;
  stages: StageState[];
  requests: UserRequest[];
  brief: Brief | null;
  copyId: string | null;
  presentation: Presentation | null;
  product: Product | null;
  snapshots: Snapshot[];
  failures: Failure[];
  timeline: Timeline | null;
  scope?: RecapScope | null;
  earlier?: EarlierRecap | null;
  choice?: Choice | null;
  workdir?: string | null;
  signIn?: SignIn | null;
  narration?: Narration | null;
  bridge?: RecapBridge | null;
  guide?: RecapGuide | null;
}

export type RecapStatus = "preparing" | "ready" | "failed";

export type RecapView = Recap & { status: RecapStatus };

export interface RecapSummary {
  id: string;
  createdAt: string;
  agent: string;
  cwd: string;
  title: string | null;
  focus: string | null;
  status: RecapStatus;
  durationMs: number | null;
  stage: { name: string; index: number; total: number } | null;
}

const text = { type: "string" } as const;
const numbers = { type: "array", items: { type: "integer" } } as const;

export const BRIEF_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary", "items", "decisions", "run", "demo", "questions", "risks"],
  properties: {
    title: text,
    summary: text,
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["request", "sourceMessages", "status", "result", "evidence"],
        properties: {
          request: text,
          sourceMessages: numbers,
          status: { type: "string", enum: ["done", "done_differently", "partly_done", "not_done", "not_verified"] },
          result: text,
          evidence: text,
        },
      },
    },
    decisions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["decision", "reason"],
        properties: { decision: text, reason: text },
      },
    },
    run: {
      type: "object",
      additionalProperties: false,
      required: ["kind", "install", "start", "url", "portEnv", "reset", "notes"],
      properties: {
        kind: { type: "string", enum: ["web_app", "api", "cli", "library", "none"] },
        install: text,
        start: text,
        url: text,
        portEnv: text,
        reset: text,
        notes: text,
      },
    },
    demo: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "shows", "steps"],
        properties: { title: text, shows: numbers, steps: { type: "array", items: text } },
      },
    },
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "answer"],
        properties: { question: text, answer: text },
      },
    },
    risks: { type: "array", items: text },
  },
} as const;
