import { randomBytes, timingSafeEqual } from "node:crypto";
import { chmod, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { hostname } from "node:os";
import { join } from "node:path";

export const KEY_FILE = "viewer-key";
export const KEY_PARAMETER = "k";
export const FORWARDING_HEADERS = ["forwarded", "x-forwarded-for", "x-forwarded-host", "x-real-ip", "via", "x-recapp-proxy"];

const KEY = /^[a-f0-9]{64}$/;
const LOOPBACK = /^(?:127(?:\.\d{1,3}){3}|::1|::ffff:127(?:\.\d{1,3}){3})$/;
const WILDCARDS = new Set(["", "0.0.0.0", "::", "[::]"]);
const COOKIE_MAX_AGE_S = 365 * 24 * 60 * 60;
const PRIVATE = 0o600;
const CROSS_SITE = "Cross-site requests are not accepted";
const FOREIGN_FETCH_SITES = new Set(["cross-site", "same-site"]);

export type Verdict = { allowed: true } | { allowed: false; status: 403; message: string };

export interface AccessOptions {
  key: string;
  listenHost: string;
  port: number;
  publicUrl?: string | null;
  machineName?: string;
}

interface Endpoint {
  remoteAddress?: string;
  localAddress?: string;
}

export function fromThisMachine(socket: Endpoint): boolean {
  const remote = socket.remoteAddress ?? "";
  return LOOPBACK.test(remote) || (remote !== "" && remote === socket.localAddress);
}

export function forwarded(req: Pick<IncomingMessage, "headers">): boolean {
  return FORWARDING_HEADERS.some((name) => req.headers[name] !== undefined);
}

export function hostName(header: string | undefined): string | null {
  if (!header || /[\s/?#@\\]/.test(header)) return null;
  let parsed: URL;
  try {
    parsed = new URL(`http://${header}`);
  } catch {
    return null;
  }
  return parsed.hostname.toLowerCase().replace(/\.$/, "");
}

export function ownOrigin(req: Pick<IncomingMessage, "headers">): boolean {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  const host = req.headers.host;
  return host !== undefined && URL.canParse(origin) && new URL(origin).host === host.toLowerCase();
}

function sameKey(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

function cookieValues(header: string | undefined, name: string): string[] {
  const values: string[] = [];
  for (const part of (header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index !== -1 && part.slice(0, index).trim() === name) values.push(part.slice(index + 1).trim());
  }
  return values;
}

async function keepPrivate(path: string): Promise<void> {
  const mode = (await stat(path)).mode & 0o777;
  if (mode !== PRIVATE) await chmod(path, PRIVATE);
}

export async function loadKey(home: string): Promise<string> {
  const path = join(home, KEY_FILE);
  const existing = (await readFile(path, "utf8").catch(() => "")).trim();
  if (KEY.test(existing)) {
    await keepPrivate(path);
    return existing;
  }
  await mkdir(home, { recursive: true });
  const key = randomBytes(32).toString("hex");
  try {
    await writeFile(path, `${key}\n`, { mode: PRIVATE, flag: existing === "" ? "wx" : "w" });
    await keepPrivate(path);
    return key;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const written = (await readFile(path, "utf8")).trim();
    if (!KEY.test(written)) throw new Error(`${path} does not hold a viewer key`);
    return written;
  }
}

export class Access {
  private readonly hosts = new Set<string>(["localhost", "127.0.0.1", "[::1]"]);
  private readonly publicHost: string | null;
  private readonly secure: boolean;
  readonly cookieName: string;

  constructor(private readonly options: AccessOptions) {
    const machine = hostName(options.machineName ?? hostname());
    if (machine) this.hosts.add(machine);
    if (!WILDCARDS.has(options.listenHost)) {
      const listen = hostName(options.listenHost.includes(":") && !options.listenHost.startsWith("[") ? `[${options.listenHost}]` : options.listenHost);
      if (listen) this.hosts.add(listen);
    }
    const publicUrl = options.publicUrl && URL.canParse(options.publicUrl) ? new URL(options.publicUrl) : null;
    this.publicHost = publicUrl ? publicUrl.hostname.toLowerCase().replace(/\.$/, "") : null;
    if (this.publicHost) this.hosts.add(this.publicHost);
    this.secure = publicUrl?.protocol === "https:";
    this.cookieName = `recapp_key_${options.port}`;
  }

  static async open(home: string, listenHost: string, port: number, publicUrl: string | null = process.env.RECAPP_PUBLIC_URL ?? null): Promise<Access> {
    return new Access({ key: await loadKey(home), listenHost, port, publicUrl });
  }

  get key(): string {
    return this.options.key;
  }

  knownHost(header: string | undefined): boolean {
    const name = hostName(header);
    return name !== null && this.hosts.has(name);
  }

  local(req: IncomingMessage): boolean {
    return fromThisMachine(req.socket) && !forwarded(req) && hostName(req.headers.host) !== this.publicHost;
  }

  hasKey(req: IncomingMessage): boolean {
    const bearer = /^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1];
    if (bearer !== undefined && sameKey(this.options.key, bearer)) return true;
    return cookieValues(req.headers.cookie, this.cookieName).some((value) => sameKey(this.options.key, value));
  }

  check(req: IncomingMessage, needsKey = true): Verdict {
    const host = req.headers.host;
    if (!this.knownHost(host)) {
      return { allowed: false, status: 403, message: `RECAPP does not answer for the address "${host ?? ""}". Open it by this machine's name, localhost, or the address in RECAPP_PUBLIC_URL.` };
    }
    if (!ownOrigin(req)) return { allowed: false, status: 403, message: CROSS_SITE };
    if (needsKey && FOREIGN_FETCH_SITES.has(String(req.headers["sec-fetch-site"] ?? ""))) return { allowed: false, status: 403, message: CROSS_SITE };
    if (!needsKey || this.local(req) || this.hasKey(req)) return { allowed: true };
    return { allowed: false, status: 403, message: "From another machine, RECAPP needs its viewer key. Open the link that recapp start printed." };
  }

  viewer(req: IncomingMessage): Verdict {
    const host = req.headers.host;
    if (!this.knownHost(host)) return { allowed: false, status: 403, message: `RECAPP does not answer for the address "${host ?? ""}".` };
    if (this.local(req) || this.hasKey(req)) return { allowed: true };
    return { allowed: false, status: 403, message: "From another machine, RECAPP needs its viewer key. Open the link that recapp start printed." };
  }

  localOnly(req: IncomingMessage): Verdict {
    const known = this.check(req, false);
    if (!known.allowed) return known;
    if (!this.local(req)) return { allowed: false, status: 403, message: "This action is only available on the machine RECAPP runs on" };
    return { allowed: true };
  }

  link(url: string): string {
    const address = new URL(url);
    address.searchParams.set(KEY_PARAMETER, this.options.key);
    return address.toString();
  }

  admission(url: URL): { location: string; cookie: string } | null {
    if (url.pathname.startsWith("/api/")) return null;
    const given = url.searchParams.get(KEY_PARAMETER);
    if (given === null || !sameKey(this.options.key, given)) return null;
    const clean = new URL(url.toString());
    clean.searchParams.delete(KEY_PARAMETER);
    const cookie = [`${this.cookieName}=${this.options.key}`, "Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${COOKIE_MAX_AGE_S}`];
    if (this.secure) cookie.push("Secure");
    return { location: `${clean.pathname}${clean.search}`, cookie: cookie.join("; ") };
  }

  admit(req: IncomingMessage, res: ServerResponse): boolean {
    if (req.method !== "GET" && req.method !== "HEAD") return false;
    const admitted = this.admission(new URL(req.url ?? "/", "http://recapp.local"));
    if (!admitted) return false;
    res.writeHead(303, { location: admitted.location, "set-cookie": admitted.cookie, "cache-control": "no-store" });
    res.end();
    return true;
  }
}
