import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ChangedFile, SourceFile, WorkContext } from "./types.js";
import { git } from "./util.js";

export interface GatherOptions {
  maxDiffChars?: number;
  maxFileDiffChars?: number;
  maxSourceChars?: number;
  maxFileSourceChars?: number;
  maxSources?: number;
}

const DEFAULTS: Required<GatherOptions> = {
  maxDiffChars: 90_000,
  maxFileDiffChars: 24_000,
  maxSourceChars: 120_000,
  maxFileSourceChars: 30_000,
  maxSources: 14,
};

const NOISE = [
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|Cargo\.lock|composer\.lock|Gemfile\.lock|uv\.lock|go\.sum|bun\.lockb?)$/,
  /\.min\.(js|css)$/,
  /\.snap$/,
  /\.map$/,
  /(^|\/)(dist|build|vendor|node_modules)\//,
];
const TEST = /(^|\/)(tests?|__tests__|spec|e2e)\/|\.(test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|_test\.(py|go)$/;
const DOCS = /\.(md|mdx|rst|txt)$|(^|\/)(docs?|CHANGELOG|HISTORY)/i;
const BINARY = /\.(png|jpe?g|gif|webp|ico|svg|woff2?|ttf|eot|pdf|zip|gz|mp4|mp3|wasm)$/i;

export function isNoise(path: string): boolean {
  return NOISE.some((pattern) => pattern.test(path)) || BINARY.test(path);
}

export function rank(path: string): number {
  if (isNoise(path)) return 4;
  if (TEST.test(path)) return 2;
  if (DOCS.test(path)) return 3;
  return 1;
}

function parseNumstat(numstat: string, nameStatus: string): ChangedFile[] {
  const statuses = new Map<string, string>();
  for (const line of nameStatus.split("\n")) {
    const parts = line.split("\t");
    if (parts.length < 2) continue;
    const status = (parts[0] ?? "").charAt(0);
    const path = parts[parts.length - 1] as string;
    statuses.set(path, { A: "added", M: "modified", D: "deleted", R: "renamed", C: "copied", T: "modified" }[status] ?? status);
  }
  const files: ChangedFile[] = [];
  for (const line of numstat.split("\n")) {
    const parts = line.split("\t");
    if (parts.length < 3) continue;
    const [added, deleted] = parts;
    let path = parts.slice(2).join("\t");
    const rename = /^(.*)\{(.*) => (.*)\}(.*)$/.exec(path);
    if (rename) path = `${rename[1]}${rename[3]}${rename[4]}`.replace(/\/\//g, "/");
    else if (path.includes(" => ")) path = path.split(" => ")[1] as string;
    const binary = added === "-";
    const file: ChangedFile = {
      path,
      status: statuses.get(path) ?? "modified",
      additions: binary ? 0 : Number(added),
      deletions: binary ? 0 : Number(deleted),
    };
    if (binary) file.binary = true;
    files.push(file);
  }
  return files;
}

function withLineNumbers(content: string): string {
  const lines = content.split("\n");
  const width = String(lines.length).length;
  return lines.map((line, index) => `${String(index + 1).padStart(width, " ")}| ${line}`).join("\n");
}

export async function gatherGitChanges(root: string, base: string, head: string, options: GatherOptions = {}): Promise<Pick<WorkContext, "files" | "diff" | "diffTruncated" | "sources" | "commits">> {
  const limits = { ...DEFAULTS, ...options };
  const numstat = await git(root, ["diff", "--numstat", "-M", base, head]);
  const nameStatus = await git(root, ["diff", "--name-status", "-M", base, head]);
  const files = parseNumstat(numstat, nameStatus);
  const ordered = [...files].sort((a, b) => rank(a.path) - rank(b.path) || b.additions + b.deletions - (a.additions + a.deletions));
  let diff = "";
  let diffTruncated = false;
  for (const file of ordered) {
    if (isNoise(file.path) || file.binary) {
      diff += `\n# ${file.path}: ${file.status}, ${file.additions} lines added, ${file.deletions} removed (diff left out: generated or binary)\n`;
      continue;
    }
    let piece = await git(root, ["diff", "-M", "--unified=6", base, head, "--", file.path]);
    if (piece.length > limits.maxFileDiffChars) {
      piece = `${piece.slice(0, limits.maxFileDiffChars)}\n# ... diff of ${file.path} cut here, ${piece.length - limits.maxFileDiffChars} more characters\n`;
      diffTruncated = true;
    }
    if (diff.length + piece.length > limits.maxDiffChars) {
      diff += `\n# ${file.path}: diff left out to keep the context small (${file.additions} added, ${file.deletions} removed). Read the file if you need it.\n`;
      diffTruncated = true;
      continue;
    }
    diff += piece;
  }
  const sources: SourceFile[] = [];
  let total = 0;
  for (const file of ordered) {
    if (sources.length >= limits.maxSources) break;
    if (file.status === "deleted" || file.binary || rank(file.path) > 2) continue;
    let content: string;
    try {
      content = await readFile(join(root, file.path), "utf8");
    } catch {
      continue;
    }
    let truncated = false;
    if (content.length > limits.maxFileSourceChars) {
      content = content.slice(0, limits.maxFileSourceChars);
      truncated = true;
    }
    const numbered = withLineNumbers(content);
    if (total + numbered.length > limits.maxSourceChars) continue;
    total += numbered.length;
    const source: SourceFile = { path: file.path, content: numbered };
    if (truncated) source.truncated = true;
    sources.push(source);
  }
  const log = await git(root, ["log", "--format=%s%n%n%b%x1e", `${base}..${head}`]).catch(() => "");
  const commits = log
    .split("\x1e")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, 30);
  return { files, diff: diff.trim(), diffTruncated, sources, commits };
}

export function renderContext(context: WorkContext): string {
  const parts: string[] = [];
  parts.push("## What the person asked", "", context.asked.trim(), "");
  parts.push("## What was done, as reported by the agent that did it", "", context.done.trim(), "");
  if (context.repo) {
    const repo = context.repo;
    const lines = [
      repo.url ? `- Repository: ${repo.url}` : null,
      repo.change ? `- Change: ${repo.change}` : null,
      repo.base ? `- Before: ${repo.base}` : null,
      repo.head ? `- After: ${repo.head} (the working copy you can read is at this version)` : null,
    ].filter((line): line is string => line !== null);
    if (lines.length > 0) parts.push("## Repository", "", ...lines, "");
  }
  if (context.commits && context.commits.length > 0) {
    parts.push("## Commit messages", "", ...context.commits.map((commit) => `- ${commit.replace(/\n+/g, " ").slice(0, 600)}`), "");
  }
  if (context.files && context.files.length > 0) {
    parts.push("## Files changed", "", "| File | Status | + | - |", "|---|---|---|---|");
    for (const file of context.files) parts.push(`| ${file.path} | ${file.status} | ${file.additions} | ${file.deletions} |`);
    parts.push("");
  }
  if (context.diff) {
    parts.push(`## Diff${context.diffTruncated ? " (shortened; read the files for the rest)" : ""}`, "", "```diff", context.diff, "```", "");
  }
  if (context.sources && context.sources.length > 0) {
    parts.push("## Changed files at the new version, with line numbers", "");
    for (const source of context.sources) {
      parts.push(`### ${source.path}${source.truncated ? " (first part only)" : ""}`, "", "```", source.content, "```", "");
    }
  }
  if (context.notes) parts.push("## Notes", "", context.notes.trim(), "");
  return parts.join("\n").trim();
}

export function contextChangedFiles(context: WorkContext): string[] {
  return (context.files ?? []).map((file) => file.path);
}
