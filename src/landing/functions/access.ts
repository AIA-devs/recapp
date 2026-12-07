import { RequestError } from "../../ask/question.js";
import type { FunctionHandler } from "./data.js";
import { jsonResponse, limitedBody } from "./http.js";

export const MAX_ACCESS_BYTES = 4096;
export const MAX_EMAIL_CHARS = 254;
export const ACCESS_TIMEOUT_MS = 8000;
export const VISITOR_LIMIT = 5;
export const TOTAL_LIMIT = 30;
export const LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const TELEGRAM_API = "https://api.telegram.org";
export const INVALID_EMAIL = "Check the email address.";
export const NOT_SET_UP = "Access requests cannot be taken on this page right now.";
export const NOT_DELIVERED = "The request did not go through. Try again in a minute.";
export const TOO_MANY = "Too many requests. Try again later.";

const EMAIL = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const HOME_PAGE = /^\/(index\.html)?$/;
const PITCH_PAGE = /^\/pitch(\/(index\.html)?)?$/;

export interface AccessOptions {
  env?: NodeJS.ProcessEnv;
  now?(): Date;
}

export function emailOf(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim();
  if (email.length === 0 || email.length > MAX_EMAIL_CHARS || !EMAIL.test(email)) return null;
  return email;
}

export function pageOf(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (HOME_PAGE.test(raw)) return "/";
  if (PITCH_PAGE.test(raw)) return "/pitch/";
  return null;
}

interface Taken {
  visitors: Map<string, number[]>;
  all: number[];
}

function visitorOf(given: Request): string {
  return given.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || given.headers.get("x-real-ip")?.trim() || "unknown";
}

function take(taken: Taken, visitor: string, at: number): boolean {
  const from = at - LIMIT_WINDOW_MS;
  taken.all = taken.all.filter((time) => time > from);
  for (const [key, times] of taken.visitors) {
    const kept = times.filter((time) => time > from);
    if (kept.length > 0) taken.visitors.set(key, kept);
    else taken.visitors.delete(key);
  }
  const mine = taken.visitors.get(visitor) ?? [];
  if (mine.length >= VISITOR_LIMIT || taken.all.length >= TOTAL_LIMIT) return false;
  taken.visitors.set(visitor, [...mine, at]);
  taken.all.push(at);
  return true;
}

export function accessMessage(email: string, page: string | null, at: Date): string {
  const time = `${at.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  return ["Access request", email, ...(page ? [`Page: ${page}`] : []), time].join("\n");
}

function telegramApi(env: NodeJS.ProcessEnv): string {
  return env.TELEGRAM_BASE_URL?.trim().replace(/\/+$/, "") || TELEGRAM_API;
}

async function deliver(env: NodeJS.ProcessEnv, text: string): Promise<void> {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const chat = env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chat) throw new RequestError(503, NOT_SET_UP);
  let status: number;
  try {
    const response = await fetch(`${telegramApi(env)}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(ACCESS_TIMEOUT_MS),
    });
    status = response.status;
    await response.body?.cancel().catch(() => {});
  } catch (error) {
    console.error("Sending an access request to Telegram failed:", error instanceof Error ? error.name : "unknown error");
    throw new RequestError(502, NOT_DELIVERED);
  }
  if (status < 200 || status >= 300) {
    console.error(`Telegram answered an access request with status ${status}`);
    throw new RequestError(502, NOT_DELIVERED);
  }
}

async function request(given: Request, env: NodeJS.ProcessEnv, now: () => Date, taken: Taken): Promise<Response> {
  try {
    if (given.method !== "POST") throw new RequestError(405, "Use POST");
    if (!(given.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) throw new RequestError(415, "Send the request as JSON");
    const raw = await limitedBody(given, MAX_ACCESS_BYTES, "The request is too large");
    let body: { email?: unknown; page?: unknown; check?: unknown };
    try {
      const parsed: unknown = JSON.parse(new TextDecoder().decode(raw));
      if (typeof parsed !== "object" || parsed === null) throw new Error("not an object");
      body = parsed;
    } catch {
      throw new RequestError(400, "The request is not valid JSON");
    }
    const email = emailOf(body.email);
    if (!email) throw new RequestError(400, INVALID_EMAIL);
    if (typeof body.check === "string" && body.check.trim() !== "") return jsonResponse(200, { ok: true });
    const at = now();
    if (!take(taken, visitorOf(given), at.getTime())) throw new RequestError(429, TOO_MANY);
    await deliver(env, accessMessage(email, pageOf(body.page), at));
    return jsonResponse(200, { ok: true });
  } catch (error) {
    if (error instanceof RequestError) return jsonResponse(error.status, { error: error.message });
    throw error;
  }
}

export function accessHandler(options: AccessOptions = {}): FunctionHandler {
  const env = options.env ?? process.env;
  const now = options.now ?? (() => new Date());
  const taken: Taken = { visitors: new Map(), all: [] };
  return { fetch: (given) => request(given, env, now, taken) };
}
