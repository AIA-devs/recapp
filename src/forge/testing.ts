import type { PullRequest } from "../recap.js";
import type { Fetcher, ForgeResponse } from "./types.js";

export const HEAD_SHA = "0123456789abcdef0123456789abcdef01234567";
export const BASE_SHA = "89abcdef0123456789abcdef0123456789abcdef";

export function samplePr(overrides: Partial<PullRequest> = {}): PullRequest {
  return {
    url: "https://github.com/acme/shop/pull/12",
    forge: "github",
    host: "github.com",
    project: "acme/shop",
    number: 12,
    title: "Green button",
    body: "Makes the Post idea button green",
    base: "main",
    head: "green",
    headSha: HEAD_SHA,
    baseSha: BASE_SHA,
    state: "open",
    merged: false,
    mergeCommitSha: null,
    changedFiles: "1",
    ...overrides,
  };
}

export function sampleMr(overrides: Partial<PullRequest> = {}): PullRequest {
  return samplePr({
    url: "https://gitlab.example.com/src/dex-periphery/-/merge_requests/53",
    forge: "gitlab",
    host: "gitlab.example.com",
    project: "src/dex-periphery",
    number: 53,
    title: "Index liquidity from pool events",
    ...overrides,
  });
}

export interface Call {
  url: string;
  headers: Record<string, string>;
}

export type Route = (url: URL, headers: Record<string, string>) => { status: number; body: string } | null;

/** A forge that answers from routes and notes every request, for tests. */
export function fakeFetcher(route: Route): { fetcher: Fetcher; calls: Call[] } {
  const calls: Call[] = [];
  const fetcher: Fetcher = async (url, init) => {
    calls.push({ url, headers: init.headers });
    const answer = route(new URL(url), init.headers) ?? { status: 404, body: '{"message":"404 Not Found"}' };
    const response: ForgeResponse = { ok: answer.status < 300, status: answer.status, text: async () => answer.body };
    return response;
  };
  return { fetcher, calls };
}
