import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { prMark, type PullRequest, type PullRequestLink } from "../recap.js";
import { getText, lineCounts, safeRepoPath, MAX_PAGES, PAGE, parseJson, record, sha, str } from "./http.js";
import { ForgeError, type ChangedFile, type FileStatus, type ForgeDeps, type PrReader, type Token } from "./types.js";

const WHO = "GitLab";
export const TOKEN_FILE = "~/.gitlab-token";
const SET = `Set GITLAB_TOKEN or put a read token in ${TOKEN_FILE}`;

type Link = Pick<PullRequestLink, "url" | "project" | "number" | "forge" | "host">;

export async function gitlabToken(env: NodeJS.ProcessEnv, home: string = homedir()): Promise<Token | null> {
  const given = env.GITLAB_TOKEN?.trim();
  if (given) return { value: given, from: "GITLAB_TOKEN" };
  const saved = (await readFile(join(home, ".gitlab-token"), "utf8").catch(() => "")).trim();
  return saved === "" ? null : { value: saved, from: TOKEN_FILE };
}

export function gitlabRefusal(status: number, token: Token | null, untrusted: string | null = null): string {
  if (!token && untrusted && [401, 403, 404].includes(status)) return `${WHO} answered ${status}. ${untrusted}`;
  if (status === 401) return token ? `${WHO} answered 401: it does not accept the token in ${token.from}. Set GITLAB_TOKEN or put a valid read token in ${TOKEN_FILE}` : `${WHO} answered 401. ${SET}`;
  if (status === 403) return `${WHO} answered 403: ${token ? `the token in ${token.from} may not read this project` : "this project needs a token"}. Use a token with the read_api scope from an account that can see it, in GITLAB_TOKEN or ${TOKEN_FILE}`;
  if (status === 404) {
    return token
      ? `${WHO} answered 404: the merge request does not exist, or the token in ${token.from} cannot see its project`
      : `${WHO} answered 404: the merge request does not exist, or its project is private. ${SET}`;
  }
  if (status === 429) return `${WHO} answered 429: too many requests. Wait a while and start the recap again`;
  return `${WHO} answered ${status}`;
}

function statusOf(file: Record<string, unknown>): FileStatus {
  if (file.new_file === true) return "added";
  if (file.deleted_file === true) return "removed";
  if (file.renamed_file === true) return "renamed";
  return "modified";
}

function fileFrom(value: unknown): ChangedFile | null {
  const file = record(value);
  const path = str(file.new_path) || str(file.old_path);
  if (path === "") return null;
  const diff = str(file.diff);
  const status = statusOf(file);
  const tooLarge = diff === "" && (file.too_large === true || file.collapsed === true);
  return { path, oldPath: status === "renamed" ? str(file.old_path) || null : null, status, ...lineCounts(diff), diff: tooLarge ? null : diff, tooLarge };
}

function pullRequestFrom(link: Link, value: unknown): PullRequest {
  const request = record(value);
  const refs = record(request.diff_refs);
  const headSha = sha(request.sha) ?? sha(refs.head_sha);
  const baseSha = sha(refs.base_sha) ?? sha(refs.start_sha);
  if (!headSha || !baseSha) throw new ForgeError(`${WHO} did not say which commits the merge request is at`);
  const merged = request.state === "merged";
  return {
    url: link.url,
    forge: "gitlab",
    host: link.host,
    project: link.project,
    number: link.number,
    title: str(request.title),
    body: str(request.description),
    base: str(request.target_branch),
    head: str(request.source_branch),
    headSha,
    baseSha,
    state: str(request.state),
    merged,
    mergeCommitSha: merged ? (sha(request.merge_commit_sha) ?? sha(request.squash_commit_sha)) : null,
    changedFiles: str(request.changes_count) || null,
  };
}

export function gitlabReader(link: Link, deps: ForgeDeps): PrReader {
  const project = `${new URL(link.url).origin}/api/v4/projects/${encodeURIComponent(link.project)}`;
  const request = `${project}/merge_requests/${link.number}`;
  let token: Promise<Token | null> | null = null;
  const get = async (url: string) => {
    const used = await (token ??= deps.token());
    const headers: Record<string, string> = { accept: "application/json", "user-agent": "recapp" };
    if (used) headers["private-token"] = used.value;
    return getText(deps.fetcher, url, headers, `${WHO} at ${link.host}`, (status) => gitlabRefusal(status, used, deps.untrusted ?? null));
  };
  return {
    async pullRequest() {
      return pullRequestFrom(link, parseJson(await get(request), WHO));
    },
    async files() {
      const files: ChangedFile[] = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const batch = parseJson(await get(`${request}/diffs?per_page=${PAGE}&page=${page}`), WHO);
        if (!Array.isArray(batch)) throw new ForgeError(`${WHO} did not list the files of merge request ${prMark(link)}`);
        for (const file of batch.map(fileFrom)) if (file) files.push(file);
        if (batch.length < PAGE) break;
      }
      return files;
    },
    async fileAt(path, side, ref) {
      if (!safeRepoPath(path)) throw new ForgeError(`${path} is not a path inside the repository`);
      const commit = side === "base" ? ref.baseSha : ref.headSha;
      try {
        return await get(`${project}/repository/files/${encodeURIComponent(path)}/raw?ref=${commit}`);
      } catch (error) {
        if (error instanceof ForgeError && error.status === 404) return null;
        throw error;
      }
    },
  };
}
