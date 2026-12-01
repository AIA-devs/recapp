import { createInterface } from "node:readline";
import { VERSION } from "../config.js";
import { TOOL_SERVER, TOOLS, type ToolDefinition, type ToolResult } from "./tools.js";

export const ENDPOINT_VARIABLE = "RECAPP_ASK_ENDPOINT";
export const TOKEN_VARIABLE = "RECAPP_ASK_TOKEN";

const FALLBACK_PROTOCOL = "2025-06-18";
const FORWARD_TIMEOUT_MS = 4 * 60 * 1000;

export type Forward = (name: string, args: Record<string, unknown>) => Promise<ToolResult>;

interface Request {
  id?: unknown;
  method?: unknown;
  params?: { protocolVersion?: unknown; name?: unknown; arguments?: unknown };
}

type Id = string | number | null;

export interface ServerInfo {
  name: string;
  tools: readonly ToolDefinition[];
}

const ANSWER_SERVER: ServerInfo = { name: TOOL_SERVER, tools: TOOLS };

function reply(id: Id, result: object): object {
  return { jsonrpc: "2.0", id, result };
}

function failure(id: Id, code: number, message: string): object {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function validId(value: unknown): value is string | number {
  return typeof value === "string" || typeof value === "number";
}

export async function handleMessage(message: unknown, forward: Forward, server: ServerInfo = ANSWER_SERVER): Promise<object | null> {
  if (typeof message !== "object" || message === null || Array.isArray(message)) return failure(null, -32600, "Invalid request");
  const request = message as Request;
  const isNotification = !("id" in request);
  if (typeof request.method !== "string") return isNotification ? null : failure(validId(request.id) ? request.id : null, -32600, "Invalid request");
  if (isNotification) return null;
  const id: Id = validId(request.id) ? request.id : null;
  switch (request.method) {
    case "initialize": {
      const asked = request.params?.protocolVersion;
      return reply(id, {
        protocolVersion: typeof asked === "string" ? asked : FALLBACK_PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: server.name, version: VERSION },
      });
    }
    case "ping":
      return reply(id, {});
    case "tools/list":
      return reply(id, { tools: server.tools });
    case "tools/call": {
      const name = request.params?.name;
      if (typeof name !== "string" || !server.tools.some((tool) => tool.name === name)) return failure(id, -32602, `Unknown tool: ${String(name)}`);
      const raw = request.params?.arguments;
      const args = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
      const result = await forward(name, args).catch((error: unknown) => ({
        text: error instanceof Error ? error.message : String(error),
        isError: true,
      }));
      return reply(id, { content: [{ type: "text", text: result.text }], isError: result.isError });
    }
    default:
      return failure(id, -32601, `Method not found: ${request.method}`);
  }
}

export function forwarder(endpoint: string | undefined, token: string | undefined): Forward {
  return async (name, args) => {
    if (!endpoint || !token) return { text: "RECAPP did not start this tool server for an answer, so it cannot act.", isError: true };
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ name, arguments: args }),
      signal: AbortSignal.timeout(FORWARD_TIMEOUT_MS),
    });
    const body = (await response.json().catch(() => null)) as { text?: unknown; isError?: unknown; error?: unknown } | null;
    if (!response.ok) return { text: `RECAPP refused the call: ${String(body?.error ?? response.statusText)}`, isError: true };
    return { text: typeof body?.text === "string" ? body.text : "", isError: body?.isError === true };
  };
}

export async function serveMcp(): Promise<void> {
  await serveStdio(forwarder(process.env[ENDPOINT_VARIABLE], process.env[TOKEN_VARIABLE]));
}

/** Answers MCP requests on stdin, one JSON message a line, until stdin closes. */
export async function serveStdio(forward: Forward, server: ServerInfo = ANSWER_SERVER): Promise<void> {
  const write = (message: object) => process.stdout.write(`${JSON.stringify(message)}\n`);
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  const pending = new Set<Promise<void>>();
  for await (const line of lines) {
    if (line.trim() === "") continue;
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      write(failure(null, -32700, "Parse error"));
      continue;
    }
    const job: Promise<void> = handleMessage(message, forward, server).then((response) => {
      if (response) write(response);
    });
    pending.add(job);
    void job.finally(() => pending.delete(job));
  }
  await Promise.allSettled(pending);
}
