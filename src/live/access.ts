import type { IncomingMessage } from "node:http";
import type { Verdict } from "../access.js";

export interface Gate {
  check(req: IncomingMessage, needsKey?: boolean): Verdict;
  localOnly(req: IncomingMessage): Verdict;
}

export type Need = "key" | "this machine";

export function accessProblem(req: IncomingMessage, gate: Gate, need: Need = "key"): string | null {
  const verdict = need === "this machine" ? gate.localOnly(req) : gate.check(req, true);
  if (!verdict.allowed) return verdict.message;
  const origin = req.headers.origin;
  if (origin === undefined) return null;
  return URL.canParse(origin) && new URL(origin).host === req.headers.host ? null : "Cross-site requests are not accepted";
}
