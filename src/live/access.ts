import type { IncomingMessage } from "node:http";
import { hostname } from "node:os";

const ALWAYS_KNOWN = ["localhost", "127.0.0.1", "[::1]"];
const WILDCARDS = new Set(["0.0.0.0", "::", "[::]"]);

function nameOf(host: string | undefined): string | null {
  if (!host || !URL.canParse(`http://${host}`)) return null;
  return new URL(`http://${host}`).hostname.toLowerCase();
}

export function knownHosts(env: NodeJS.ProcessEnv = process.env, machine: string = hostname()): Set<string> {
  const known = new Set(ALWAYS_KNOWN);
  const add = (host: string | undefined) => {
    const name = nameOf(host);
    if (name && !WILDCARDS.has(name)) known.add(name);
  };
  add(machine);
  add(env.RECAPP_HOST?.includes(":") && !env.RECAPP_HOST.startsWith("[") ? `[${env.RECAPP_HOST}]` : env.RECAPP_HOST);
  if (env.RECAPP_PUBLIC_URL && URL.canParse(env.RECAPP_PUBLIC_URL)) add(new URL(env.RECAPP_PUBLIC_URL).host);
  return known;
}

export function accessProblem(req: IncomingMessage, known: Set<string> = knownHosts()): string | null {
  const host = nameOf(req.headers.host);
  if (host === null || !known.has(host)) return "RECAPP does not answer to this address";
  const origin = req.headers.origin;
  if (origin === undefined) return null;
  const sameSite = URL.canParse(origin) && new URL(origin).host === req.headers.host;
  return sameSite ? null : "Cross-site requests are not accepted";
}
