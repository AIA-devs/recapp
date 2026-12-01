import { ForgeError, type Fetcher, type ForgeResponse } from "./types.js";

export const REQUEST_TIMEOUT_MS = 30_000;
export const PAGE = 100;
export const MAX_PAGES = 30;

export const MAX_REDIRECTS = 5;
const SECRET_HEADERS = ["authorization", "private-token"];

export interface RawResponse extends ForgeResponse {
  headers: { get(name: string): string | null };
}

export type RawFetch = (url: string, init: { headers: Record<string, string>; redirect: "manual" }) => Promise<RawResponse>;

function withoutSecrets(headers: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !SECRET_HEADERS.includes(name.toLowerCase())));
}

/** Follows redirects by hand: a token goes on only to the same origin, and is dropped for any other, such as a storage host. */
export function safeFetcher(raw: RawFetch): Fetcher {
  return async (url, init) => {
    let current = url;
    let headers = init.headers;
    for (let hop = 0; ; hop += 1) {
      const response = await raw(current, { headers, redirect: "manual" });
      const location = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null;
      if (location === null) return response;
      if (hop >= MAX_REDIRECTS) throw new Error(`too many redirects from ${new URL(url).origin}`);
      const next = new URL(location, current);
      if (next.protocol !== "https:" && next.protocol !== "http:") throw new Error("a redirect to an address that is not http");
      if (next.origin !== new URL(current).origin) headers = withoutSecrets(headers);
      current = next.href;
    }
  };
}

export const networkFetcher: Fetcher = safeFetcher((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }));

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Sends one GET. A refusal is handed to the forge's own wording; the body of a refusal is never shown, so nothing sent with it comes back. */
export async function getText(fetcher: Fetcher, url: string, headers: Record<string, string>, who: string, refused: (status: number) => string): Promise<string> {
  let response: ForgeResponse;
  try {
    response = await fetcher(url, { headers });
  } catch (error) {
    throw new ForgeError(`${who} did not answer (${messageOf(error)}). Check the address and the network`);
  }
  if (response.ok) return response.text();
  throw new ForgeError(refused(response.status), response.status);
}

export function parseJson(text: string, who: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ForgeError(`${who} answered with something that is not JSON`);
  }
}

export function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export const SHA = /^[0-9a-f]{40}$/;

export function sha(value: unknown): string | null {
  const text = str(value);
  return SHA.test(text) ? text : null;
}

/** Counts the added and removed lines of a diff as GitHub and GitLab give it: hunks only, without file headers. */
export function lineCounts(diff: string): { additions: number; deletions: number } {
  let additions = 0;
  let deletions = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+")) additions += 1;
    else if (line.startsWith("-")) deletions += 1;
  }
  return { additions, deletions };
}

/** A path inside a repository: no leading slash, no "." or ".." or empty part, no backslash and no control character. */
export function safeRepoPath(path: string): boolean {
  if (path === "" || path.startsWith("/") || path.includes("\\") || /[\u0000-\u001f\u007f]/.test(path)) return false;
  return path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

export function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}
