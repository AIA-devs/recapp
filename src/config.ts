import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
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

export const PUBLIC_URL_FILE = "public-url";

function webAddress(value: string): string | null {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!URL.canParse(trimmed)) return null;
  const protocol = new URL(trimmed).protocol;
  return protocol === "http:" || protocol === "https:" ? trimmed : null;
}

/**
 * The address people open RECAPP by. RECAPP_PUBLIC_URL wins and is remembered in RECAPP's home folder, so a process
 * started later without it, as `recapp start` does after `recapp update` stopped the old one, keeps that address.
 * An empty RECAPP_PUBLIC_URL forgets it.
 */
export async function resolvePublicUrl(home: string, env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  const path = join(home, PUBLIC_URL_FILE);
  const explicit = env.RECAPP_PUBLIC_URL;
  if (explicit !== undefined && explicit.trim() === "") {
    await rm(path, { force: true }).catch((error: unknown) => console.error(`Could not forget the public address in ${path}:`, error instanceof Error ? error.message : error));
    return null;
  }
  if (explicit !== undefined) {
    const address = webAddress(explicit);
    if (address === null) {
      console.error(`RECAPP_PUBLIC_URL "${explicit}" is not an http or https address, so it is not remembered`);
      return explicit;
    }
    await mkdir(home, { recursive: true })
      .then(() => writeFile(path, `${address}\n`))
      .catch((error: unknown) => console.error(`Could not remember the public address in ${path}:`, error instanceof Error ? error.message : error));
    return address;
  }
  const remembered = await readFile(path, "utf8").catch(() => null);
  if (remembered === null) return null;
  const address = webAddress(remembered);
  if (address === null) console.error(`${path} does not hold an http or https address, so it was ignored`);
  return address;
}

export function publicBaseUrl(host: string, port: number, publicUrl: string | null = process.env.RECAPP_PUBLIC_URL || null): string {
  const explicit = publicUrl;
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
