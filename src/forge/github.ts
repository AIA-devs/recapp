import { prMark, type PullRequest, type PullRequestLink } from "../recap.js";
import { encodePath, getText, safeRepoPath, lineCounts, MAX_PAGES, num, PAGE, parseJson, record, sha, str } from "./http.js";
import { ForgeError, type ChangedFile, type FileStatus, type ForgeDeps, type PrReader, type Token } from "./types.js";

const API = "https://api.github.com";
const WHO = "GitHub";
const SET = "Set GH_TOKEN or GITHUB_TOKEN, or sign in with gh auth login";
const STATUSES: readonly FileStatus[] = ["added", "removed", "modified", "renamed", "copied", "changed", "unchanged"];

type Link = Pick<PullRequestLink, "url" | "project" | "number" | "forge" | "host">;

export function githubRefusal(status: number, token: Token | null): string {
  if (status === 401 || status === 404) {
    return token
      ? `${WHO} answered ${status}: the pull request does not exist, or the token RECAPP found (${token.from}) cannot read it. ${SET} with a token that can`
      : `${WHO} answered ${status}: the pull request does not exist, or its repository is private. ${SET}`;
  }
  if (status === 403 || status === 429) return `${WHO} answered ${status}, most likely its limit for requests${token ? "" : " without a token"}. ${SET}, or wait a while`;
  return `${WHO} answered ${status}`;
}

function headers(token: Token | null, accept: string): Record<string, string> {
  const sent: Record<string, string> = { accept, "user-agent": "recapp", "x-github-api-version": "2022-11-28" };
  if (token) sent.authorization = `Bearer ${token.value}`;
  return sent;
}

function fileFrom(value: unknown): ChangedFile | null {
  const file = record(value);
  const path = str(file.filename);
  if (path === "") return null;
  const status = STATUSES.find((known) => known === file.status) ?? "modified";
  const patch = typeof file.patch === "string" ? file.patch : null;
  const counted = patch === null ? null : lineCounts(patch);
  return {
    path,
    oldPath: str(file.previous_filename) || null,
    status,
    additions: num(file.additions) || (counted?.additions ?? 0),
    deletions: num(file.deletions) || (counted?.deletions ?? 0),
    diff: patch,
    tooLarge: patch === null,
  };
}

function pullRequestFrom(link: Link, value: unknown): PullRequest {
  const pull = record(value);
  const base = record(pull.base);
  const head = record(pull.head);
  const headSha = sha(head.sha);
  const baseSha = sha(base.sha);
  if (!headSha || !baseSha) throw new ForgeError(`${WHO} did not say which commits the pull request is at`);
  const merged = pull.merged === true;
  return {
    url: link.url,
    forge: "github",
    host: link.host,
    project: link.project,
    number: link.number,
    title: str(pull.title),
    body: str(pull.body),
    base: str(base.ref),
    head: str(head.ref),
    headSha,
    baseSha,
    state: merged ? "merged" : str(pull.state),
    merged,
    mergeCommitSha: merged ? sha(pull.merge_commit_sha) : null,
    changedFiles: typeof pull.changed_files === "number" ? String(pull.changed_files) : null,
  };
}

export function githubReader(link: Link, deps: ForgeDeps): PrReader {
  const pulls = `${API}/repos/${link.project}/pulls/${link.number}`;
  let token: Promise<Token | null> | null = null;
  const tokenNow = () => (token ??= deps.token());
  const get = async (url: string, accept = "application/vnd.github+json") => {
    if (new URL(url).origin !== API) throw new ForgeError(`RECAPP reads GitHub only through ${API}`);
    const used = await tokenNow();
    try {
      return await getText(deps.fetcher, url, headers(used, accept), WHO, (status) => githubRefusal(status, used));
    } catch (error) {
      if (!used || !(error instanceof ForgeError) || error.status !== 401) throw error;
      token = Promise.resolve(null);
      return getText(deps.fetcher, url, headers(null, accept), WHO, (status) => githubRefusal(status, null));
    }
  };
  return {
    async pullRequest() {
      return pullRequestFrom(link, parseJson(await get(pulls), WHO));
    },
    async files() {
      const files: ChangedFile[] = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const batch = parseJson(await get(`${pulls}/files?per_page=${PAGE}&page=${page}`), WHO);
        if (!Array.isArray(batch)) throw new ForgeError(`${WHO} did not list the files of pull request ${prMark(link)}`);
        for (const file of batch.map(fileFrom)) if (file) files.push(file);
        if (batch.length < PAGE) break;
      }
      return files;
    },
    async fileAt(path, side, ref) {
      if (!safeRepoPath(path)) throw new ForgeError(`${path} is not a path inside the repository`);
      const commit = side === "base" ? ref.baseSha : ref.headSha;
      try {
        return await get(`${API}/repos/${link.project}/contents/${encodePath(path)}?ref=${commit}`, "application/vnd.github.raw");
      } catch (error) {
        if (error instanceof ForgeError && error.status === 404) return null;
        throw error;
      }
    },
  };
}
