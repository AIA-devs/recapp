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

export type SignInAction = "goto" | "click" | "fill" | "press" | "select" | "cookie" | "storage";
export const SIGN_IN_ACTIONS: readonly SignInAction[] = ["goto", "click", "fill", "press", "select", "cookie", "storage"];

export interface SignInStep {
  action: SignInAction;
  find: "role" | "label" | "text" | "placeholder" | "css" | "";
  role: string;
  query: string;
  value: string;
}

/** How RECAPP signs the product in by itself before it records or opens it: a test account in the development environment the thread used. */
export interface SignInRecipe {
  account: string;
  where: string;
  prepare: string;
  steps: SignInStep[];
  check: string;
  cleanup: string;
}

export interface Brief {
  title: string;
  summary: string;
  items: BriefItem[];
  decisions: { decision: string; reason: string }[];
  run: { kind: "web_app" | "api" | "cli" | "library" | "none"; install: string; start: string; url: string; portEnv: string; reset: string; notes: string; signIn?: SignInRecipe };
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

export type Forge = "github" | "gitlab";

/** A pull request (GitHub) or merge request (GitLab) link, as found in what the person wrote after /recapp. */
export interface PullRequestLink {
  url: string;
  forge: Forge;
  host: string;
  project: string;
  number: number;
  run: boolean;
}

/** What RECAPP read about a linked pull request before the recap started: its details only, never its diff. */
export interface PullRequest {
  url: string;
  forge: Forge;
  host: string;
  project: string;
  number: number;
  title: string;
  body: string;
  base: string;
  head: string;
  headSha: string;
  baseSha: string;
  state: string;
  merged: boolean;
  mergeCommitSha: string | null;
  changedFiles: string | null;
  /** Whether RECAPP sends its token with requests for it: always on GitHub, on GitLab only for a host it trusts. */
  trusted?: boolean;
}

/** The folder that holds the pull request after run, merged into its target branch, which the copy reads and the product starts from. */
export interface Merged {
  url: string;
  top: string;
  dir: string;
  base: string;
  commit: string;
  alreadyMerged: boolean;
}

export type RecapScope =
  | { kind: "changes"; from: string; requests: string[]; language?: string | null }
  | { kind: "focus"; text: string; links?: PullRequestLink[]; prs: PullRequest[]; run: string | null }
  | { kind: "items"; kept: string[]; left: string[]; since: boolean }
  | DiveScope;

/** Where in its parent a recap of one part was asked for: the moment, the point and the element of its picture, when one was selected. */
export interface DiveAnchor {
  time: number;
  pointIndex: number | null;
  pointTitle: string | null;
  element: { id: string; type: string; label: string } | null;
  screen?: { path: string | null; live: boolean };
}

/** A recap of one part of another recap, asked for while watching it: what to explain, in their words, and where they asked. */
export interface DiveScope {
  kind: "dive";
  parent: string;
  text: string;
  anchor: DiveAnchor;
  language?: string | null;
  parentTitle?: string | null;
  /** The parent's copy of the thread, which the brief forks: it knows the show and what was said about it. */
  copyFrom?: string | null;
  /** How the parent starts the product: the only way a recap of a part may start it, never a command of its own brief. */
  run?: Brief["run"] | null;
  /** The parent's pull requests, so the copy keeps the tools that read their code. */
  prs?: PullRequest[];
}

export const NO_RUN: Brief["run"] = { kind: "none", install: "", start: "", url: "", portEnv: "", reset: "", notes: "" };

export function diveOf(scope: RecapScope | null | undefined): DiveScope | null {
  return scope?.kind === "dive" ? scope : null;
}

/** What they asked a recap of a part to explain, or, when they wrote nothing, what pressing the button means. */
export function diveAsked(scope: Pick<DiveScope, "text" | "anchor">): string {
  if (scope.text !== "") return scope.text;
  if (scope.anchor.element) return `How ${scope.anchor.element.label} works, in detail`;
  if (scope.anchor.screen?.path) return `How the screen at ${scope.anchor.screen.path} works, in detail`;
  if (scope.anchor.screen?.live) return "How this screen works, in detail";
  if (scope.anchor.pointTitle) return `${scope.anchor.pointTitle}, in detail`;
  return "This part, in detail";
}

export function sameDiveAnchor(a: DiveAnchor | null, b: DiveAnchor | null): boolean {
  return (a?.pointIndex ?? null) === (b?.pointIndex ?? null) &&
    (a?.element?.id ?? null) === (b?.element?.id ?? null) &&
    (a?.screen?.path ?? null) === (b?.screen?.path ?? null) &&
    (a?.screen?.live ?? false) === (b?.screen?.live ?? false);
}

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
  const found = scope.prs.find((pr) => pr.url === scope.run);
  return found ? normalPullRequest(found) : null;
}

/**
 * A pull request as a recap saved before GitLab support holds it: owner and repo of GitHub, no forge, no base commit, no state.
 * It is read as a GitHub pull request that is not merged, so the parts that are missing are never undefined.
 */
export function normalPullRequest(pr: PullRequest): PullRequest {
  const old = pr as Partial<PullRequest> & { owner?: string; repo?: string };
  if (typeof old.project === "string" && (old.forge === "github" || old.forge === "gitlab")) return pr;
  return {
    ...pr,
    forge: "github",
    host: "github.com",
    project: `${old.owner ?? ""}/${old.repo ?? ""}`,
    baseSha: typeof old.baseSha === "string" ? old.baseSha : "",
    state: typeof old.state === "string" ? old.state : "",
    merged: old.merged === true,
    mergeCommitSha: typeof old.mergeCommitSha === "string" ? old.mergeCommitSha : null,
    changedFiles: typeof old.changedFiles === "string" ? old.changedFiles : null,
    title: typeof old.title === "string" ? old.title : "",
    body: typeof old.body === "string" ? old.body : "",
  };
}

export function scopeLinks(scope: RecapScope | null | undefined): PullRequestLink[] {
  return scope?.kind === "focus" ? (scope.links ?? []) : [];
}

type Marked = { forge?: Forge; number: number; project?: string; owner?: string; repo?: string };

function projectOf(pr: Marked): string {
  return pr.project ?? `${pr.owner ?? ""}/${pr.repo ?? ""}`;
}

/** "#12" on GitHub, "!53" on GitLab, as each names its own. */
export function prMark(pr: Pick<Marked, "forge" | "number">): string {
  return `${pr.forge === "gitlab" ? "!" : "#"}${pr.number}`;
}

export function prNoun(pr: Pick<Marked, "forge">, plural = false): string {
  return `${pr.forge === "gitlab" ? "merge request" : "pull request"}${plural ? "s" : ""}`;
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function scopeLabel(scope: RecapScope | null | undefined): string | null {
  if (scope?.kind === "dive") return `Part: ${diveAsked(scope)}`;
  if (scope?.kind === "items") {
    const count = `${scope.kept.length} of ${scope.kept.length + scope.left.length} items`;
    return scope.since ? `Since the last recap: ${count}` : `Chosen: ${count}`;
  }
  if (!scope || scope.kind !== "focus") return null;
  const read = scope.prs as (Marked & { title?: string })[];
  const listed: (Marked & { title?: string })[] = read.length > 0 ? read : scopeLinks(scope);
  const [only] = listed;
  if (only && listed.length === 1) return `${capital(prNoun(only))} ${prMark(only)}${only.title ? `: ${only.title}` : ""}`;
  if (listed.length > 1) {
    const projects = new Set(listed.map((pr) => projectOf(pr).toLowerCase()));
    const noun = listed.every((pr) => pr.forge === "gitlab") ? "Merge requests" : "Pull requests";
    return `${noun} ${listed.map((pr) => (projects.size > 1 ? `${projectOf(pr)}${prMark(pr)}` : prMark(pr))).join(", ")}`;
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
  merge?: Merged | null;
  /** Made from what was written after /recapp alone, in a thread with no work in it: the copy explains work it did not do. */
  fromInstruction?: boolean;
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
  /** The recap this one goes deeper into, and where in it; null for a recap of a thread. */
  parent: string | null;
  anchor: DiveAnchor | null;
  /** What a recap of one part was asked to explain, in their words. */
  asked: string | null;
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
      required: ["kind", "install", "start", "url", "portEnv", "reset", "notes", "signIn"],
      properties: {
        kind: { type: "string", enum: ["web_app", "api", "cli", "library", "none"] },
        install: text,
        start: text,
        url: text,
        portEnv: text,
        reset: text,
        notes: text,
        signIn: {
          type: "object",
          additionalProperties: false,
          required: ["account", "where", "prepare", "steps", "check", "cleanup"],
          properties: {
            account: text,
            where: text,
            prepare: text,
            steps: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["action", "find", "role", "query", "value"],
                properties: {
                  action: { type: "string", enum: [...SIGN_IN_ACTIONS] },
                  find: { type: "string", enum: ["", "role", "label", "text", "placeholder", "css"] },
                  role: text,
                  query: text,
                  value: text,
                },
              },
            },
            check: text,
            cleanup: text,
          },
        },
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
