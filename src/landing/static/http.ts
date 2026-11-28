import { RequestError } from "../../ask/question.js";

export class Refused extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export function randomHex(bytes: number): string {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return [...values].map((value) => value.toString(16).padStart(2, "0")).join("");
}

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

export function empty(status: number): Response {
  return new Response(null, { status, headers: { "cache-control": "no-store" } });
}

export function refusal(error: unknown): Response {
  if (error instanceof Refused) return json(error.status, { error: error.message, ...error.details });
  if (error instanceof RequestError) return json(error.status, { error: error.message });
  return json(500, { error: error instanceof Error ? error.message : String(error) });
}

export async function readJson(request: Request, limit: number): Promise<unknown> {
  if (!(request.headers.get("content-type") ?? "").startsWith("application/json")) throw new Refused(415, "Send the request as application/json");
  const body = await request.arrayBuffer();
  if (body.byteLength > limit) throw new Refused(413, "The request is too large");
  try {
    return JSON.parse(new TextDecoder().decode(body));
  } catch {
    throw new Refused(400, "The request is not valid JSON");
  }
}

export async function readObject(request: Request, limit: number): Promise<Record<string, unknown>> {
  const parsed = await readJson(request, limit);
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
}

export function base64Bytes(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
