import { appendFile, stat } from "node:fs/promises";

export const LOG_FILE = "narration-debug.log";
export const MAX_LOG_BYTES = 5 * 1024 * 1024;
export const MAX_ENTRIES = 500;
export const MAX_LINE_BYTES = 2000;

const PAGE = /^[A-Za-z0-9_-]{1,40}$/;

export function logLines(body: unknown, received: string): string[] | null {
  if (typeof body !== "object" || body === null) return null;
  const { page, entries } = body as { page?: unknown; entries?: unknown };
  if (typeof page !== "string" || !PAGE.test(page) || !Array.isArray(entries) || entries.length > MAX_ENTRIES) return null;
  const lines: string[] = [];
  for (const entry of entries) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return null;
    const fields = Object.entries(entry as Record<string, unknown>).filter(([, value]) => value === null || ["string", "number", "boolean"].includes(typeof value));
    const line = JSON.stringify({ received, page, ...Object.fromEntries(fields) });
    if (Buffer.byteLength(line) <= MAX_LINE_BYTES) lines.push(line);
  }
  return lines;
}

export async function appendLog(path: string, lines: readonly string[], limit = MAX_LOG_BYTES): Promise<{ kept: number; full: boolean }> {
  const size = await stat(path).then(
    (found) => found.size,
    () => 0,
  );
  const text = lines.map((line) => `${line}\n`).join("");
  if (size + Buffer.byteLength(text) > limit) return { kept: 0, full: true };
  if (text !== "") await appendFile(path, text, { mode: 0o600 });
  return { kept: lines.length, full: false };
}
