import { execFile } from "node:child_process";

export interface PullRequestCommit {
  sha: string;
  message: string;
}

export interface PullRequestFile {
  path: string;
  status: string;
  additions: number;
  deletions: number;
}

export interface PullRequestScope {
  kind: "pull-request";
  url: string;
  repo: string;
  number: number;
  title: string;
  body: string;
  state: "open" | "closed" | "merged";
  base: string;
  head: string;
  headSha: string;
  commits: PullRequestCommit[];
  commitsTotal: number;
  files: PullRequestFile[];
  filesTotal: number;
  localHead: string | null;
}

export interface PullRequestLink {
  repo: string;
  number: number;
  url: string;
}

export const MAX_BODY = 20_000;
export const MAX_COMMITS = 250;
export const MAX_FILES = 300;
const MAX_MESSAGE = 300;
const STATUSES = new Set(["added", "removed", "modified", "renamed", "copied", "changed", "unchanged"]);
const PAGE = 100;
const SHA = /^[0-9a-f]{40}$/;
const REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const LINK = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)\/pull\/(\d+)(?:[/?#].*)?$/;

export function parseLink(text: string): PullRequestLink | null {
  const match = LINK.exec(text.trim());
  if (!match) return null;
  const repo = `${match[1]}/${match[2]?.replace(/\.git$/, "")}`;
  const number = Number(match[3]);
  if (!Number.isSafeInteger(number) || number <= 0) return null;
  return { repo, number, url: `https://github.com/${repo}/pull/${number}` };
}

export type Fetcher = (url: string, init: { headers: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export class PullRequestError extends Error {}

function clip(text: string, limit: number): string {
  return text.length <= limit ? text : `${text.slice(0, limit).trimEnd()} […${text.length - limit} more characters]`;
}

async function getJson(fetcher: Fetcher, url: string, token: string | null, link: PullRequestLink): Promise<unknown> {
  const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "recapp", "x-github-api-version": "2022-11-28" };
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetcher(url, { headers }).catch((error: Error) => {
    throw new PullRequestError(`GitHub could not be reached for ${link.url}: ${error.message}`);
  });
  if (response.status === 404 || response.status === 403 || response.status === 401) {
    const hint = token
      ? "The GitHub token RECAPP found has no access to it."
      : "If the repository is private, set GH_TOKEN or GITHUB_TOKEN, or log in with the gh command.";
    throw new PullRequestError(`GitHub did not show ${link.url} (status ${response.status}). ${hint}`);
  }
  if (!response.ok) throw new PullRequestError(`GitHub answered ${response.status} for ${link.url}`);
  return response.json();
}

async function pages(fetcher: Fetcher, url: string, token: string | null, link: PullRequestLink, limit: number): Promise<unknown[]> {
  const all: unknown[] = [];
  for (let page = 1; all.length < limit; page += 1) {
    const batch = await getJson(fetcher, `${url}?per_page=${PAGE}&page=${page}`, token, link);
    if (!Array.isArray(batch)) throw new PullRequestError(`GitHub sent something unexpected for ${link.url}`);
    all.push(...batch);
    if (batch.length < PAGE) break;
  }
  return all.slice(0, limit);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export async function fetchPullRequest(link: PullRequestLink, token: string | null, localHead: string | null, fetcher: Fetcher = fetch): Promise<PullRequestScope> {
  const api = `https://api.github.com/repos/${link.repo}/pulls/${link.number}`;
  const pull = (await getJson(fetcher, api, token, link)) as Record<string, unknown>;
  const base = (pull.base ?? {}) as Record<string, unknown>;
  const head = (pull.head ?? {}) as Record<string, unknown>;
  const headSha = text(head.sha);
  if (!SHA.test(headSha)) throw new PullRequestError(`GitHub sent something unexpected for ${link.url}`);
  const commits = (await pages(fetcher, `${api}/commits`, token, link, MAX_COMMITS)).map((entry) => {
    const item = entry as { sha?: unknown; commit?: { message?: unknown } };
    return { sha: text(item.sha), message: clip(text(item.commit?.message).trim().split("\n")[0]?.trim() ?? "", MAX_MESSAGE) };
  });
  const files = (await pages(fetcher, `${api}/files`, token, link, MAX_FILES)).map((entry) => {
    const item = entry as Record<string, unknown>;
    return { path: text(item.filename), status: STATUSES.has(text(item.status)) ? text(item.status) : "changed", additions: count(item.additions), deletions: count(item.deletions) };
  });
  return {
    kind: "pull-request",
    url: link.url,
    repo: link.repo,
    number: link.number,
    title: text(pull.title),
    body: clip(text(pull.body).trim(), MAX_BODY),
    state: pull.merged_at ? "merged" : pull.state === "closed" ? "closed" : "open",
    base: text(base.ref),
    head: text(head.ref),
    headSha,
    commits,
    commitsTotal: Math.max(count(pull.commits), commits.length),
    files,
    filesTotal: Math.max(count(pull.changed_files), files.length),
    localHead,
  };
}

function run(command: string, args: string[], cwd: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(command, args, { cwd, timeout: 5000 }, (error, stdout) => resolve(error ? null : stdout.trim() || null));
  });
}

export async function githubToken(env: NodeJS.ProcessEnv, cwd: string): Promise<string | null> {
  const given = env.GH_TOKEN?.trim() || env.GITHUB_TOKEN?.trim();
  if (given) return given;
  return run("gh", ["auth", "token", "--hostname", "github.com"], cwd);
}

export async function localHead(cwd: string): Promise<string | null> {
  const sha = await run("git", ["rev-parse", "HEAD"], cwd);
  return sha && SHA.test(sha) ? sha : null;
}

function isString(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length <= limit;
}

export function validScope(value: unknown): PullRequestScope | null {
  if (typeof value !== "object" || value === null) return null;
  const scope = value as Record<string, unknown>;
  const link = typeof scope.url === "string" ? parseLink(scope.url) : null;
  if (scope.kind !== "pull-request" || !link || link.url !== scope.url || link.repo !== scope.repo || link.number !== scope.number) return null;
  if (!REPO.test(link.repo)) return null;
  if (!isString(scope.title, 1_000) || !isString(scope.body, MAX_BODY + 100) || !isString(scope.base, 500) || !isString(scope.head, 500)) return null;
  if (scope.state !== "open" && scope.state !== "closed" && scope.state !== "merged") return null;
  if (typeof scope.headSha !== "string" || !SHA.test(scope.headSha)) return null;
  if (scope.localHead !== null && (typeof scope.localHead !== "string" || !SHA.test(scope.localHead))) return null;
  if (!Array.isArray(scope.commits) || scope.commits.length > MAX_COMMITS || !Array.isArray(scope.files) || scope.files.length > MAX_FILES) return null;
  const commitsOk = scope.commits.every((entry) => {
    const item = entry as Record<string, unknown> | null;
    return item !== null && typeof item === "object" && isString(item.sha, 64) && isString(item.message, MAX_MESSAGE + 100);
  });
  const filesOk = scope.files.every((entry) => {
    const item = entry as Record<string, unknown> | null;
    return item !== null && typeof item === "object" && isString(item.path, 1_000) && typeof item.status === "string" && STATUSES.has(item.status) && count(item.additions) === item.additions && count(item.deletions) === item.deletions;
  });
  if (!commitsOk || !filesOk || count(scope.commitsTotal) !== scope.commitsTotal || count(scope.filesTotal) !== scope.filesTotal) return null;
  return {
    kind: "pull-request",
    url: link.url,
    repo: link.repo,
    number: link.number,
    title: scope.title,
    body: scope.body,
    state: scope.state,
    base: scope.base,
    head: scope.head,
    headSha: scope.headSha,
    commits: (scope.commits as PullRequestCommit[]).map(({ sha, message }) => ({ sha, message })),
    commitsTotal: scope.commitsTotal as number,
    files: (scope.files as PullRequestFile[]).map(({ path, status, additions, deletions }) => ({ path, status, additions, deletions })),
    filesTotal: scope.filesTotal as number,
    localHead: scope.localHead as string | null,
  };
}

function fencedText(text: string): string {
  return text.replace(/<(\/?)(pull_request|user_messages)/gi, "&lt;$1$2");
}

export function describe(scope: PullRequestScope): string {
  const commits = scope.commits.map((commit) => `- ${commit.sha.slice(0, 8)} ${fencedText(commit.message)}`).join("\n");
  const files = scope.files.map((file) => `- ${fencedText(file.path)} (${file.status}, +${file.additions} -${file.deletions})`).join("\n");
  const moreCommits = scope.commitsTotal > scope.commits.length ? `\n- …and ${scope.commitsTotal - scope.commits.length} more commits` : "";
  const moreFiles = scope.filesTotal > scope.files.length ? `\n- …and ${scope.filesTotal - scope.files.length} more files` : "";
  return `<pull_request>
Link: ${scope.url}
Title: ${fencedText(scope.title)}
State: ${scope.state}
Branch: ${fencedText(scope.head)} into ${fencedText(scope.base)}, head commit ${scope.headSha}

Description:
${fencedText(scope.body) || "(none)"}

Commits (${scope.commitsTotal}):
${commits || "- (none)"}${moreCommits}

Files changed (${scope.filesTotal}):
${files || "- (none)"}${moreFiles}
</pull_request>`;
}

export function checkoutNote(scope: PullRequestScope): string {
  if (scope.localHead === scope.headSha) return "The project folder has the pull request's head commit checked out, so the product RECAPP starts is the code of the pull request.";
  if (scope.localHead === null) return "RECAPP could not tell which commit the project folder has checked out, so the product it starts may not be the code of the pull request. Say so among the risks.";
  return `The project folder has commit ${scope.localHead} checked out, not the pull request's head commit, so the product RECAPP starts may differ from the pull request. Say so among the risks.`;
}
