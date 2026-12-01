import { execFile } from "node:child_process";
import type { PullRequest, RecapScope } from "./recap.js";

export { scopeLabel } from "./recap.js";

export const MAX_FOCUS_CHARACTERS = 2000;
export const MAX_DIFF_CHARACTERS = 60_000;
export const MAX_PULL_REQUESTS = 5;
export const MAX_FILES = 300;
const MAX_BODY_CHARACTERS = 8000;
const MAX_TITLE_CHARACTERS = 300;

export interface Limits {
  diff: number;
  body: number;
  files: number;
}

export function limitsFor(count: number): Limits {
  const share = Math.max(1, count);
  return { diff: Math.floor(MAX_DIFF_CHARACTERS / share), body: Math.floor(MAX_BODY_CHARACTERS / share), files: Math.floor(MAX_FILES / share) };
}

const RUN_WORD = /(?:^|[^\w-])run:?\s+$/i;

const PR_LINK = /https?:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)\S*/gi;

export interface PrLink {
  url: string;
  owner: string;
  repo: string;
  number: number;
  run: boolean;
}

export type Run = (bin: string, args: string[], cwd: string, timeoutMs?: number) => Promise<string>;

export const run: Run = (bin, args, cwd, timeoutMs = 60_000) =>
  new Promise((done, failed) => {
    execFile(bin, args, { cwd, maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs, killSignal: "SIGTERM" }, (error, stdout, stderr) => {
      if (error) {
        const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
        failed(new Error(missing ? `${bin} is not installed` : (stderr || error.message).trim()));
      } else done(stdout);
    });
  });

export function prLinks(text: string): PrLink[] {
  const links = new Map<string, PrLink>();
  for (const match of text.matchAll(PR_LINK)) {
    const [, owner = "", named = "", number = "0"] = match;
    const repo = named.replace(/\.git$/, "");
    const url = `https://github.com/${owner}/${repo}/pull/${number}`;
    const run = RUN_WORD.test(text.slice(0, match.index));
    const known = links.get(url.toLowerCase());
    if (known) known.run ||= run;
    else links.set(url.toLowerCase(), { url, owner, repo, number: Number(number), run });
  }
  return [...links.values()];
}

export function prLink(text: string): PrLink | null {
  return prLinks(text)[0] ?? null;
}

export function remoteFor(remotes: string, owner: string, repo: string): string | null {
  const wanted = (url: string) => {
    const match = /github\.com[:/]+([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(url);
    return match !== null && match[1]?.toLowerCase() === owner.toLowerCase() && match[2]?.toLowerCase() === repo.toLowerCase();
  };
  for (const line of remotes.split("\n")) {
    const [name, url, kind] = line.trim().split(/\s+/);
    if (name && url && kind === "(fetch)" && wanted(url)) return name;
  }
  return null;
}

export async function projectRemote(link: Pick<PrLink, "owner" | "repo" | "url">, cwd: string, runner: Run = run): Promise<string> {
  const remotes = await runner("git", ["remote", "-v"], cwd).catch(() => "");
  const name = remoteFor(remotes, link.owner, link.repo);
  if (name === null) {
    throw new Error(
      `The pull request ${link.url} is not of this project: none of its git remotes is github.com/${link.owner}/${link.repo}. Start the recap from that project's folder, or add the repository as a remote (git remote add upstream https://github.com/${link.owner}/${link.repo}.git).`,
    );
  }
  return name;
}

function cut(text: string, limit: number): { text: string; cut: boolean } {
  return text.length <= limit ? { text, cut: false } : { text: text.slice(0, limit), cut: true };
}

const PAGE = 100;

export interface GithubResponse {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}

export type Fetcher = (url: string, init: { headers: Record<string, string> }) => Promise<GithubResponse>;

export interface Github {
  fetcher: Fetcher;
  token(): Promise<string | null>;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export async function githubToken(env: NodeJS.ProcessEnv, cwd: string, runner: Run = run): Promise<string | null> {
  const given = env.GH_TOKEN?.trim() || env.GITHUB_TOKEN?.trim();
  if (given) return given;
  const signedIn = (await runner("gh", ["auth", "token", "--hostname", "github.com"], cwd).catch(() => "")).trim();
  return signedIn === "" ? null : signedIn;
}

export function github(cwd: string, env: NodeJS.ProcessEnv = process.env): Github {
  let token: Promise<string | null> | null = null;
  return {
    fetcher: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(30_000) }),
    token: () => (token ??= githubToken(env, cwd)),
  };
}

class GithubError extends Error {}

async function get(link: PrLink, path: string, accept: string, api: Github, token: string | null): Promise<string> {
  const headers: Record<string, string> = { accept, "user-agent": "recapp", "x-github-api-version": "2022-11-28" };
  if (token) headers.authorization = `Bearer ${token}`;
  const url = `https://api.github.com/repos/${link.owner}/${link.repo}/pulls/${link.number}${path}`;
  const response = await api.fetcher(url, { headers }).catch((error: unknown) => {
    throw new GithubError(`GitHub did not answer (${error instanceof Error ? error.message : String(error)})`);
  });
  if (response.ok) return response.text();
  if (response.status === 404 || response.status === 401) {
    throw new GithubError(
      token
        ? `GitHub says it does not exist or the token RECAPP found has no access to it (${response.status})`
        : `GitHub says it does not exist (${response.status}). If the repository is private, set GH_TOKEN or GITHUB_TOKEN, or sign in with gh auth login`,
    );
  }
  if (response.status === 403 || response.status === 429) {
    throw new GithubError(`GitHub refused the request (${response.status}), most likely its limit for requests without a token. Set GH_TOKEN or GITHUB_TOKEN, or sign in with gh auth login`);
  }
  throw new GithubError(`GitHub answered ${response.status}`);
}

function json(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new GithubError("GitHub answered with something that is not JSON");
  }
}

export async function readPullRequest(link: PrLink, api: Github, limits: Limits = limitsFor(1)): Promise<PullRequest> {
  try {
    let token = await api.token();
    const first = await get(link, "", "application/vnd.github+json", api, token).catch((error: unknown) => {
      if (token === null || !(error instanceof GithubError) || !/\(401\)/.test(error.message)) throw error;
      token = null;
      return get(link, "", "application/vnd.github+json", api, null);
    });
    const pull = json(first) as Record<string, unknown>;
    const base = (pull.base ?? {}) as Record<string, unknown>;
    const head = (pull.head ?? {}) as Record<string, unknown>;
    const headSha = str(head.sha);
    if (!/^[0-9a-f]{40}$/.test(headSha)) throw new GithubError("GitHub did not say which commit the pull request is at");
    const files: string[] = [];
    for (let page = 1; files.length < limits.files; page += 1) {
      const batch = json(await get(link, `/files?per_page=${PAGE}&page=${page}`, "application/vnd.github+json", api, token));
      if (!Array.isArray(batch)) break;
      for (const file of batch) {
        const name = str((file as { filename?: unknown })?.filename);
        if (name !== "" && files.length < limits.files) files.push(name);
      }
      if (batch.length < PAGE) break;
    }
    const raw = await get(link, "", "application/vnd.github.diff", api, token).catch((error: unknown) => {
      if (error instanceof GithubError && /answered (406|422)/.test(error.message)) return null;
      throw error;
    });
    const diff = raw === null ? { text: "", cut: true } : cut(raw, limits.diff);
    return {
      url: link.url,
      owner: link.owner,
      repo: link.repo,
      number: link.number,
      title: str(pull.title).slice(0, MAX_TITLE_CHARACTERS),
      body: cut(str(pull.body), limits.body).text,
      base: str(base.ref),
      head: str(head.ref),
      headSha,
      files,
      diff: diff.text,
      diffCut: diff.cut,
    };
  } catch (error) {
    throw new Error(`RECAPP could not read the pull request ${link.url}: ${error instanceof Error ? error.message : String(error)}.`);
  }
}

export async function focusScope(text: string, api: Github, ofProject: (link: PrLink) => Promise<unknown> = async () => undefined): Promise<RecapScope | null> {
  const focus = text.trim().slice(0, MAX_FOCUS_CHARACTERS);
  if (focus === "") return null;
  const links = prLinks(focus);
  if (links.length > MAX_PULL_REQUESTS) {
    throw new Error(`RECAPP reads at most ${MAX_PULL_REQUESTS} pull requests for one recap, and the text holds ${links.length}. Leave out the ones the recap does not need.`);
  }
  const runs = links.filter((link) => link.run);
  if (runs.length > 1) {
    throw new Error(`RECAPP starts the product from the code of one pull request, and the text says "run" before ${runs.length}: ${runs.map((link) => link.url).join(", ")}. Keep "run" in front of one of them only.`);
  }
  const [run] = runs;
  if (run) await ofProject(run);
  const prs: PullRequest[] = [];
  for (const link of links) prs.push(await readPullRequest(link, api, limitsFor(links.length)));
  return { kind: "focus", text: focus, prs, run: run?.url ?? null };
}

const isString = (value: unknown): value is string => typeof value === "string";

function pullRequestFrom(value: unknown, limits: Limits): PullRequest {
  const pr = (value ?? {}) as Record<string, unknown>;
  const fields = ["url", "owner", "repo", "title", "body", "base", "head", "headSha", "diff"] as const;
  if (!fields.every((field) => isString(pr[field]))) throw new Error("A pull request in the scope is missing a field");
  if (typeof pr.number !== "number" || !Number.isInteger(pr.number) || pr.number <= 0) throw new Error("A pull request in the scope has no number");
  if (!Array.isArray(pr.files) || !pr.files.every(isString)) throw new Error("A pull request in the scope has no list of files");
  if (!/^[0-9a-f]{40}$/.test(pr.headSha as string)) throw new Error("A pull request in the scope has no commit");
  if (!/^[\w.-]+$/.test(pr.owner as string) || !/^[\w.-]+$/.test(pr.repo as string)) throw new Error("A pull request in the scope names no repository");
  return {
    url: pr.url as string,
    owner: pr.owner as string,
    repo: pr.repo as string,
    number: pr.number,
    title: (pr.title as string).slice(0, MAX_TITLE_CHARACTERS),
    body: (pr.body as string).slice(0, limits.body),
    base: pr.base as string,
    head: pr.head as string,
    headSha: pr.headSha as string,
    files: (pr.files as string[]).slice(0, limits.files),
    diff: (pr.diff as string).slice(0, limits.diff),
    diffCut: pr.diffCut === true || (pr.diff as string).length > limits.diff,
  };
}

export function focusScopeFrom(value: unknown): RecapScope | null {
  if (value === undefined || value === null) return null;
  const scope = value as { kind?: unknown; text?: unknown; prs?: unknown; run?: unknown };
  if (scope.kind !== "focus" || !isString(scope.text) || scope.text.trim() === "") throw new Error("The scope must be a focus with its text");
  const text = scope.text.slice(0, MAX_FOCUS_CHARACTERS);
  const listed = scope.prs ?? [];
  if (!Array.isArray(listed) || listed.length > MAX_PULL_REQUESTS) throw new Error(`The scope must list at most ${MAX_PULL_REQUESTS} pull requests`);
  const prs = listed.map((pr) => pullRequestFrom(pr, limitsFor(listed.length)));
  const run = scope.run ?? null;
  if (run !== null && !(isString(run) && prs.some((pr) => pr.url === run))) throw new Error("The pull request to run is not one of the scope's");
  return { kind: "focus", text, prs, run };
}
