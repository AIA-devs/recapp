import type { IncomingMessage, ServerResponse } from "node:http";
import { recappHome } from "../config.js";
import { voiceId, voiceProvider } from "./config.js";
import type { VoiceProvider } from "./types.js";
import { chooseVoiceId, offered, VOICES, type OfferedVoice } from "./voices.js";

export const CHOICE_PATH = "/api/voice";
const MAX_BODY_BYTES = 4096;

export interface VoiceChoice {
  provider: string | null;
  voiceId: string;
  voices: OfferedVoice[];
}

export interface ChoiceRouteOptions {
  env?: NodeJS.ProcessEnv;
  home?: string;
  provider?: () => Promise<VoiceProvider | null>;
}

function reply(res: ServerResponse, status: number, body: unknown): true {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
  return true;
}

async function body(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error("The request is too large"), { status: 413 });
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("The request is not valid JSON"), { status: 400 });
  }
}

export function choiceRoutes(options: ChoiceRouteOptions = {}): (req: IncomingMessage, res: ServerResponse) => Promise<boolean> {
  const env = () => options.env ?? process.env;
  const home = () => options.home ?? recappHome();
  const describe = async (): Promise<VoiceChoice> => {
    const provider = options.provider ? await options.provider() : await voiceProvider(env(), home());
    return { provider: provider?.name ?? null, voiceId: await voiceId(env(), home()), voices: VOICES.map((voice) => ({ ...voice })) };
  };
  return async (req, res) => {
    if (new URL(req.url ?? "/", "http://recapp.local").pathname !== CHOICE_PATH) return false;
    if (req.method === "GET") return reply(res, 200, await describe());
    if (req.method !== "PUT") return reply(res, 405, { error: "Use GET or PUT" });
    if (!(req.headers["content-type"] ?? "").startsWith("application/json")) return reply(res, 415, { error: "Send the request as application/json" });
    let wanted: unknown;
    try {
      wanted = ((await body(req)) as { voiceId?: unknown } | null)?.voiceId;
    } catch (error) {
      return reply(res, (error as { status?: number }).status ?? 400, { error: error instanceof Error ? error.message : String(error) });
    }
    if (!offered(wanted)) return reply(res, 400, { error: `Choose one of the offered voices: ${VOICES.map((voice) => voice.name).join(", ")}` });
    await chooseVoiceId(wanted, home());
    return reply(res, 200, await describe());
  };
}
