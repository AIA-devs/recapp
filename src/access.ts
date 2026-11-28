import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { hostname } from "node:os";
import { join } from "node:path";

export const KEY_FILE = "viewer-key";
export const KEY_COOKIE = "recapp_key";
export const KEY_PARAMETER = "k";

const KEY = /^[a-f0-9]{64}$/;
const LOOPBACK = /^(?:127(?:\.\d{1,3}){3}|::1|::ffff:127(?:\.\d{1,3}){3})$/;
const WILDCARDS = new Set(["", "0.0.0.0", "::", "[::]"]);
const COOKIE_MAX_AGE_S = 365 * 24 * 60 * 60;

export type Verdict = { allowed: true } | { allowed: false; status: 403; message: string };

export interface AccessOptions {
  key: string;
  listenHost: string;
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

function sameKey(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

function cookieValue(header: string | undefined, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index !== -1 && part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

export async function loadKey(home: string): Promise<string> {
  const path = join(home, KEY_FILE);
  const existing = (await readFile(path, "utf8").catch(() => "")).trim();
  if (KEY.test(existing)) return existing;
  await mkdir(home, { recursive: true });
  const key = randomBytes(32).toString("hex");
  try {
    await writeFile(path, `${key}\n`, { mode: 0o600, flag: existing === "" ? "wx" : "w" });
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
  }

  static async open(home: string, listenHost: string, publicUrl: string | null = process.env.RECAPP_PUBLIC_URL ?? null): Promise<Access> {
    return new Access({ key: await loadKey(home), listenHost, publicUrl });
  }

  get key(): string {
    return this.options.key;
  }

  knownHost(header: string | undefined): boolean {
    const name = hostName(header);
    return name !== null && this.hosts.has(name);
  }

  hasKey(req: IncomingMessage): boolean {
    const bearer = /^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1];
    const given = bearer ?? cookieValue(req.headers.cookie, KEY_COOKIE);
    return given !== null && given !== undefined && sameKey(this.options.key, given);
  }

  check(req: IncomingMessage, needsKey = true): Verdict {
    const host = req.headers.host;
    if (!this.knownHost(host)) {
      return { allowed: false, status: 403, message: `RECAPP does not answer for the address "${host ?? ""}". Open it by this machine's name, localhost, or the address in RECAPP_PUBLIC_URL.` };
    }
    if (!needsKey) return { allowed: true };
    const local = fromThisMachine(req.socket) && hostName(host) !== this.publicHost;
    if (local || this.hasKey(req)) return { allowed: true };
    return { allowed: false, status: 403, message: "From another machine, RECAPP needs its viewer key. Open the link that recapp start printed." };
  }

  link(url: string): string {
    const address = new URL(url);
    address.searchParams.set(KEY_PARAMETER, this.options.key);
    return address.toString();
  }

  admit(url: URL): { location: string; cookie: string } | null {
    const given = url.searchParams.get(KEY_PARAMETER);
    if (given === null || !sameKey(this.options.key, given)) return null;
    const clean = new URL(url.toString());
    clean.searchParams.delete(KEY_PARAMETER);
    const cookie = [`${KEY_COOKIE}=${this.options.key}`, "Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${COOKIE_MAX_AGE_S}`];
    if (this.secure) cookie.push("Secure");
    return { location: `${clean.pathname}${clean.search}`, cookie: cookie.join("; ") };
  }
}
