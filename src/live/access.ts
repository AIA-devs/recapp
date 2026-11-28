import type { IncomingMessage } from "node:http";

export function sameSite(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  return URL.canParse(origin) && new URL(origin).host === req.headers.host;
}

export function mayOpenStream(req: IncomingMessage): boolean {
  return sameSite(req);
}
