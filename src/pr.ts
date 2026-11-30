import { execFile } from "node:child_process";
import type { PullRequest, RecapScope } from "./recap.js";

export { scopeLabel } from "./recap.js";

export const MAX_FOCUS_CHARACTERS = 2000;
export const MAX_DIFF_CHARACTERS = 60_000;
const MAX_BODY_CHARACTERS = 8000;

const PR_LINK = /https?:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)\S*/i;

export interface PrLink {
  url: string;
  owner: string;
  repo: string;
  number: number;
}

export type Run = (bin: string, args: string[], cwd: string) => Promise<string>;

export const run: Run = (bin, args, cwd) =>
  new Promise((done, failed) => {
    execFile(bin, args, { cwd, maxBuffer: 64 * 1024 * 1024, timeout: 60_000 }, (error, stdout, stderr) => {
      if (error) {
        const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
        failed(new Error(missing ? `${bin} is not installed` : (stderr || error.message).trim()));
      } else done(stdout);
    });
  });

export function prLink(text: string): PrLink | null {
  const match = PR_LINK.exec(text);
  if (!match) return null;
  const [, owner = "", repo = "", number = "0"] = match;
  return { url: `https://github.com/${owner}/${repo}/pull/${number}`, owner, repo: repo.replace(/\.git$/, ""), number: Number(number) };
}

function cut(text: string, limit: number): { text: string; cut: boolean } {
  return text.length <= limit ? { text, cut: false } : { text: text.slice(0, limit), cut: true };
}

interface PrJson {
  number?: unknown;
  title?: unknown;
  body?: unknown;
  baseRefName?: unknown;
  headRefName?: unknown;
  headRefOid?: unknown;
  files?: unknown;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export async function readPullRequest(link: PrLink, cwd: string, runner: Run = run): Promise<PullRequest> {
  const why = (error: unknown) =>
    new Error(`RECAPP could not read the pull request ${link.url}: ${error instanceof Error ? error.message : String(error)}. RECAPP reads it with the GitHub CLI, so gh has to be installed and signed in (gh auth login).`);
  const raw = await runner("gh", ["pr", "view", link.url, "--json", "number,title,body,baseRefName,headRefName,headRefOid,files"], cwd).catch((error) => {
    throw why(error);
  });
  let data: PrJson;
  try {
    data = JSON.parse(raw) as PrJson;
  } catch {
    throw why(new Error("gh answered with something that is not JSON"));
  }
  const headSha = str(data.headRefOid);
  if (!/^[0-9a-f]{40}$/.test(headSha)) throw why(new Error("gh did not say which commit the pull request is at"));
  const diff = cut(await runner("gh", ["pr", "diff", link.url], cwd).catch((error) => {
    throw why(error);
  }), MAX_DIFF_CHARACTERS);
  const files = Array.isArray(data.files) ? data.files.map((file) => str((file as { path?: unknown })?.path)).filter((path) => path !== "") : [];
  return {
    url: link.url,
    owner: link.owner,
    repo: link.repo,
    number: link.number,
    title: str(data.title),
    body: cut(str(data.body), MAX_BODY_CHARACTERS).text,
    base: str(data.baseRefName),
    head: str(data.headRefName),
    headSha,
    files,
    diff: diff.text,
    diffCut: diff.cut,
  };
}

/** What the person wrote after /recapp, as a scope: null when they wrote nothing, so the whole thread is recapped. */
export async function focusScope(text: string, cwd: string, runner: Run = run): Promise<RecapScope | null> {
  const focus = text.trim().slice(0, MAX_FOCUS_CHARACTERS);
  if (focus === "") return null;
  const link = prLink(focus);
  return { kind: "focus", text: focus, pr: link ? await readPullRequest(link, cwd, runner) : null };
}

const isString = (value: unknown): value is string => typeof value === "string";

/** Checks a focus scope sent to the RECAPP process, so a malformed one is refused rather than stored. */
export function focusScopeFrom(value: unknown): RecapScope | null {
  if (value === undefined || value === null) return null;
  const scope = value as { kind?: unknown; text?: unknown; pr?: unknown };
  if (scope.kind !== "focus" || !isString(scope.text) || scope.text.trim() === "") throw new Error("The scope must be a focus with its text");
  const text = scope.text.slice(0, MAX_FOCUS_CHARACTERS);
  if (scope.pr === null || scope.pr === undefined) return { kind: "focus", text, pr: null };
  const pr = scope.pr as Record<string, unknown>;
  const fields = ["url", "owner", "repo", "title", "body", "base", "head", "headSha", "diff"] as const;
  if (!fields.every((field) => isString(pr[field]))) throw new Error("The pull request in the scope is missing a field");
  if (typeof pr.number !== "number" || !Number.isInteger(pr.number) || pr.number <= 0) throw new Error("The pull request in the scope has no number");
  if (!Array.isArray(pr.files) || !pr.files.every(isString)) throw new Error("The pull request in the scope has no list of files");
  if (!/^[0-9a-f]{40}$/.test(pr.headSha as string)) throw new Error("The pull request in the scope has no commit");
  if (!/^[\w.-]+$/.test(pr.owner as string) || !/^[\w.-]+$/.test(pr.repo as string)) throw new Error("The pull request in the scope names no repository");
  return {
    kind: "focus",
    text,
    pr: {
      url: pr.url as string,
      owner: pr.owner as string,
      repo: pr.repo as string,
      number: pr.number,
      title: pr.title as string,
      body: (pr.body as string).slice(0, MAX_BODY_CHARACTERS),
      base: pr.base as string,
      head: pr.head as string,
      headSha: pr.headSha as string,
      files: pr.files as string[],
      diff: (pr.diff as string).slice(0, MAX_DIFF_CHARACTERS),
      diffCut: pr.diffCut === true || (pr.diff as string).length > MAX_DIFF_CHARACTERS,
    },
  };
}
