import type { PullRequest, PullRequestLink } from "../recap.js";

export interface ForgeResponse {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}

export type Fetcher = (url: string, init: { headers: Record<string, string> }) => Promise<ForgeResponse>;

export type FileStatus = "added" | "removed" | "modified" | "renamed" | "copied" | "changed" | "unchanged";

export interface ChangedFile {
  path: string;
  oldPath: string | null;
  status: FileStatus;
  additions: number;
  deletions: number;
  diff: string | null;
  tooLarge: boolean;
}

export type Side = "base" | "head";

/** The commits a reader needs to read files, kept in the scope so the tools need no second request for them. */
export type PullRequestRef = Pick<PullRequest, "url" | "forge" | "host" | "project" | "number" | "baseSha" | "headSha">;

/** Reads one pull or merge request, read-only. Every failure is a ForgeError whose message says what to do. */
export interface PrReader {
  pullRequest(): Promise<PullRequest>;
  files(): Promise<ChangedFile[]>;
  fileAt(path: string, side: Side, ref: PullRequestRef): Promise<string | null>;
}

export interface ForgeDeps {
  fetcher: Fetcher;
  token(): Promise<Token | null>;
  /** Said when a refusal came to a request made without a token because the host is not trusted with it. */
  untrusted?: string | null;
}

export interface Token {
  value: string;
  from: string;
}

export class ForgeError extends Error {
  constructor(
    message: string,
    readonly status: number | null = null,
  ) {
    super(message);
  }
}

export type ReaderFor = (link: Pick<PullRequestLink, "url" | "forge" | "host" | "project" | "number">) => PrReader;
