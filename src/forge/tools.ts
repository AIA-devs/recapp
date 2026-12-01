import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ToolDefinition, ToolResult } from "../ask/tools.js";
import { prMark, prNoun } from "../recap.js";
import { safeRepoPath, SHA } from "./http.js";
import type { ChangedFile, PullRequestRef, ReaderFor, Side } from "./types.js";

import { FILE_AT, FILE_DIFF, LIST_FILES, PR_TOOL_SERVER } from "./names.js";

export { FILE_AT, FILE_DIFF, LIST_FILES, PR_TOOL_SERVER } from "./names.js";
export const MAX_TOOL_CHARACTERS = 40_000;
export const PR_CACHE_DIR = "pr-cache";
export const CACHE_DAYS = 14;

const which = {
  type: "string",
  description: "Which pull or merge request: its link, or its number such as !53 or #12. Leave it out when the recap has only one.",
} as const;
const offset = { type: "integer", minimum: 0, description: "Where to go on from, in characters, when an earlier answer was cut off." } as const;
const path = { type: "string", description: "The file's path in the repository, as pr_files lists it." } as const;

export const PR_TOOLS: ToolDefinition[] = [
  {
    name: LIST_FILES,
    description: "List the files a pull request (GitHub) or merge request (GitLab) changes: for each, how it changed, its path and the lines added and removed. Read-only.",
    inputSchema: { type: "object", additionalProperties: false, properties: { pr: which, offset } },
  },
  {
    name: FILE_DIFF,
    description: "The diff of one file of a pull or merge request, between its base and its head. Read-only.",
    inputSchema: { type: "object", additionalProperties: false, required: ["path"], properties: { pr: which, path, offset } },
  },
  {
    name: FILE_AT,
    description: 'The whole content of one file the pull or merge request changes, as pr_files lists it by its path or its old path, as it is at the base ("base", the target branch it starts from) or at the head ("head", its latest commit). Read-only.',
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["path", "side"],
      properties: { pr: which, path, side: { type: "string", enum: ["base", "head"] }, offset },
    },
  },
];

export function prToolNames(): string[] {
  return PR_TOOLS.map((tool) => `mcp__${PR_TOOL_SERVER}__${tool.name}`);
}

export interface FileCache {
  get(key: string): Promise<ChangedFile[] | null>;
  set(key: string, files: ChangedFile[]): Promise<void>;
}

/** Keeps the files of a pull request at one head commit on disk, so each step of a recap reads them from the forge once. */
export function diskCache(dir: string): FileCache {
  const fileOf = (key: string) => join(dir, `${createHash("sha256").update(key).digest("hex").slice(0, 32)}.json`);
  return {
    async get(key) {
      const saved = await readFile(fileOf(key), "utf8").catch(() => null);
      if (saved !== null) await utimes(fileOf(key), new Date(), new Date()).catch(() => undefined);
      if (saved === null) return null;
      try {
        const files = JSON.parse(saved) as unknown;
        return Array.isArray(files) ? (files as ChangedFile[]) : null;
      } catch {
        return null;
      }
    },
    async set(key, files) {
      await mkdir(dir, { recursive: true });
      const target = fileOf(key);
      const temporary = `${target}.${process.pid}.tmp`;
      await writeFile(temporary, JSON.stringify(files));
      await rename(temporary, target);
    },
  };
}

/** Removes the kept files of pull requests not read for CACHE_DAYS days. Returns how many were removed. */
export async function pruneCache(dir: string, now: number = Date.now(), days: number = CACHE_DAYS): Promise<number> {
  const names = await readdir(dir).catch(() => [] as string[]);
  let removed = 0;
  for (const name of names) {
    const path = join(dir, name);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile() || now - info.mtimeMs < days * 24 * 60 * 60 * 1000) continue;
    await rm(path, { force: true });
    removed += 1;
  }
  return removed;
}

export interface ToolDeps {
  prs: readonly PullRequestRef[];
  readerFor: ReaderFor;
  cache?: FileCache | null;
}

class ToolRefusal extends Error {}

function chosen(prs: readonly PullRequestRef[], asked: unknown): PullRequestRef {
  const named = typeof asked === "string" ? asked.trim() : "";
  const [only] = prs;
  if (named === "" && only && prs.length === 1) return only;
  const number = /^[#!]?(\d+)$/.exec(named)?.[1];
  const found = prs.filter((pr) => pr.url.toLowerCase() === named.replace(/\/+$/, "").toLowerCase() || (number !== undefined && pr.number === Number(number)));
  const [one] = found;
  if (one && found.length === 1) return one;
  const known = prs.map((pr) => `${pr.url} (${prMark(pr)})`).join(", ");
  throw new ToolRefusal(named === "" ? `Say which one with "pr": ${known}` : `"${named}" is none of this recap's pull or merge requests, or more than one: ${known}`);
}

function sliced(text: string, from: unknown): string {
  const start = typeof from === "number" && Number.isInteger(from) && from > 0 ? from : 0;
  if (start >= text.length && text.length > 0) throw new ToolRefusal(`The text has only ${text.length} characters`);
  const part = text.slice(start, start + MAX_TOOL_CHARACTERS);
  const end = start + part.length;
  return end < text.length ? `${part}\n\n[Cut off at character ${end} of ${text.length}. Call again with "offset": ${end} for the rest.]` : part;
}

function fileLine(file: ChangedFile): string {
  const from = file.oldPath && file.oldPath !== file.path ? ` (from ${file.oldPath})` : "";
  const size = file.tooLarge ? "no diff given, too large or binary" : `+${file.additions} -${file.deletions}`;
  return `${file.status.padEnd(8)} ${file.path}${from}  ${size}`;
}

function filePath(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") throw new ToolRefusal('Give the file\'s path in "path"');
  const path = value.trim().replace(/^\.\//, "");
  if (!safeRepoPath(path)) throw new ToolRefusal(`${JSON.stringify(path)} is not a path inside the repository: give it as ${LIST_FILES} lists it, without "..", ".", a leading "/" or backslashes`);
  return path;
}

/** RECAPP's read-only tools over the linked pull and merge requests, for the copy. Errors are answers to the copy, never the forge's own bodies. */
export function prTools(deps: ToolDeps): (name: string, args: Record<string, unknown>) => Promise<ToolResult> {
  const loaded = new Map<string, Promise<ChangedFile[]>>();
  const filesOf = (pr: PullRequestRef): Promise<ChangedFile[]> => {
    const key = `${pr.url}\n${pr.headSha}`;
    let files = loaded.get(key);
    if (!files) {
      files = (async () => {
        const kept = await deps.cache?.get(key).catch(() => null);
        if (kept) return kept;
        const read = await deps.readerFor(pr).files();
        await deps.cache?.set(key, read).catch(() => undefined);
        return read;
      })();
      files.catch(() => loaded.delete(key));
      loaded.set(key, files);
    }
    return files;
  };

  const list = async (pr: PullRequestRef, args: Record<string, unknown>) => {
    const files = await filesOf(pr);
    const head = `${prNoun(pr)} ${prMark(pr)} of ${pr.host}/${pr.project}, base ${pr.baseSha.slice(0, 10)}, head ${pr.headSha.slice(0, 10)}: ${files.length} files changed`;
    return sliced([head, ...files.map(fileLine)].join("\n"), args.offset);
  };

  const changed = async (pr: PullRequestRef, wanted: string): Promise<ChangedFile> => {
    const file = (await filesOf(pr)).find((candidate) => candidate.path === wanted || candidate.oldPath === wanted);
    if (!file) throw new ToolRefusal(`${prNoun(pr)} ${prMark(pr)} does not change ${wanted}. ${LIST_FILES} lists the files it changes, and only those can be read here: read other files in the project folder`);
    return file;
  };

  const diff = async (pr: PullRequestRef, args: Record<string, unknown>) => {
    const file = await changed(pr, filePath(args.path));
    if (file.diff === null) return `${prNoun(pr)} ${prMark(pr)} gives no diff for ${file.path}: it is too large or binary. Read it with ${FILE_AT} at "base" and at "head" instead.`;
    return sliced(`--- a/${file.oldPath ?? file.path}\n+++ b/${file.path}\n${file.diff}`, args.offset);
  };

  const content = async (pr: PullRequestRef, args: Record<string, unknown>) => {
    const wanted = filePath(args.path);
    if (args.side !== "base" && args.side !== "head") throw new ToolRefusal('Give "side" as "base" or "head"');
    await changed(pr, wanted);
    const side: Side = args.side;
    const commit = side === "base" ? pr.baseSha : pr.headSha;
    const text = await deps.readerFor(pr).fileAt(wanted, side, pr);
    if (text === null) return `There is no file ${wanted} at the ${side} of ${prNoun(pr)} ${prMark(pr)} (commit ${commit.slice(0, 10)}).`;
    if (text.includes("\u0000")) return `${wanted} at the ${side} is a binary file of ${Buffer.byteLength(text)} bytes.`;
    return sliced(text, args.offset);
  };

  const tools: Record<string, (pr: PullRequestRef, args: Record<string, unknown>) => Promise<string>> = { [LIST_FILES]: list, [FILE_DIFF]: diff, [FILE_AT]: content };

  return async (name, args) => {
    const tool = tools[name];
    if (!tool) return { text: `Unknown tool: ${name}`, isError: true };
    try {
      return { text: await tool(chosen(deps.prs, args.pr), args), isError: false };
    } catch (error) {
      return { text: error instanceof Error ? error.message : String(error), isError: true };
    }
  };
}

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

/** Reads the pull requests RECAPP hands its tool server, and refuses anything that is not one. */
export function prRefsFrom(value: string | undefined): PullRequestRef[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value ?? "[]");
  } catch {
    throw new Error("RECAPP gave its tool server a list of pull requests that is not JSON");
  }
  if (!Array.isArray(parsed)) throw new Error("RECAPP gave its tool server no list of pull requests");
  return parsed.map((item) => {
    const pr = (item ?? {}) as Record<string, unknown>;
    const fine =
      isText(pr.url) &&
      (pr.forge === "github" || pr.forge === "gitlab") &&
      isText(pr.host) &&
      /^[\w.-]+(?::\d+)?$/.test(pr.host) &&
      isText(pr.project) &&
      /^[\w.-]+(?:\/[\w.-]+)+$/.test(pr.project) &&
      typeof pr.number === "number" &&
      Number.isInteger(pr.number) &&
      pr.number > 0 &&
      isText(pr.baseSha) &&
      SHA.test(pr.baseSha) &&
      isText(pr.headSha) &&
      SHA.test(pr.headSha);
    if (!fine) throw new Error("RECAPP gave its tool server a pull request it cannot read");
    return { url: pr.url, forge: pr.forge, host: pr.host, project: pr.project, number: pr.number, baseSha: pr.baseSha, headSha: pr.headSha } as PullRequestRef;
  });
}
