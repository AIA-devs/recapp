import { homedir, hostname } from "node:os";
import { join } from "node:path";

export const VERSION = "0.0.1";

export function recappHome(): string {
  return process.env.RECAPP_HOME ?? join(homedir(), ".recapp");
}

export function figureRequestsDir(): string {
  return process.env.RECAPP_FIGURE_REQUESTS_DIR ?? join(recappHome(), "figure-requests");
}

export function daemonPort(): number {
  const raw = process.env.RECAPP_PORT;
  const port = raw ? Number(raw) : 4821;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`Invalid RECAPP_PORT: ${raw}`);
  return port;
}

export function daemonHost(): string {
  return process.env.RECAPP_HOST ?? "127.0.0.1";
}

export function publicBaseUrl(host: string, port: number): string {
  const explicit = process.env.RECAPP_PUBLIC_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const wildcard = host === "0.0.0.0" || host === "::";
  const shown = wildcard ? hostname() : host === "127.0.0.1" ? "localhost" : host;
  return `http://${shown}:${port}`;
}

export function embedOrigins(raw: string | undefined = process.env.RECAPP_EMBED_ORIGINS): string[] {
  if (!raw) return [];
  const origins: string[] = [];
  for (const part of raw.split(",")) {
    const value = part.trim();
    if (!URL.canParse(value)) continue;
    const url = new URL(value);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.origin === "null") continue;
    if (!origins.includes(url.origin)) origins.push(url.origin);
  }
  return origins;
}

export function pageFramers(origins: readonly string[]): string | null {
  return origins.length === 0 ? null : `frame-ancestors 'self' ${origins.join(" ")}`;
}
