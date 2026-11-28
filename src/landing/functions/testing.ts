import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { SseReader } from "../../ask/events.js";
import { libraryDescribe, showVisuals } from "../../ask/visual.js";
import { visualRecap } from "../../ask/testing.js";
import type { AskData, TranscribeData } from "./data.js";

export interface Received {
  method: string;
  path: string;
  headers: IncomingMessage["headers"];
  body: Buffer;
}

export interface FakeServer {
  url: string;
  received: Received[];
  close(): Promise<void>;
}

export type Reply = (request: Received, res: ServerResponse) => void | Promise<void>;

export async function fakeServer(reply: Reply): Promise<FakeServer> {
  const received: Received[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const request = { method: req.method ?? "GET", path: req.url ?? "/", headers: req.headers, body: Buffer.concat(chunks) };
      received.push(request);
      void Promise.resolve(reply(request, res)).catch((error: unknown) => {
        res.writeHead(500);
        res.end(String(error));
      });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    received,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

export type ClaudeEvent = Record<string, unknown> & { type: string };

export function claudeStream(res: ServerResponse, events: ClaudeEvent[]): void {
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  for (const event of events) res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  res.end();
}

export function turn(blocks: ClaudeEvent[][], stopReason: string, extra: Record<string, unknown> = {}): ClaudeEvent[] {
  return [
    {
      type: "message_start",
      message: { id: "msg_test", type: "message", role: "assistant", model: "claude-sonnet-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } },
    },
    ...blocks.flat(),
    { type: "message_delta", delta: { stop_reason: stopReason, stop_sequence: null, ...extra }, usage: { output_tokens: 20 } },
    { type: "message_stop" },
  ];
}

export function textBlock(index: number, ...deltas: string[]): ClaudeEvent[] {
  return [
    { type: "content_block_start", index, content_block: { type: "text", text: "" } },
    ...deltas.map((text) => ({ type: "content_block_delta", index, delta: { type: "text_delta", text } })),
    { type: "content_block_stop", index },
  ];
}

export function thinkingBlock(index: number): ClaudeEvent[] {
  return [
    { type: "content_block_start", index, content_block: { type: "thinking", thinking: "", signature: "" } },
    { type: "content_block_delta", index, delta: { type: "signature_delta", signature: "c2lnbmVk" } },
    { type: "content_block_stop", index },
  ];
}

export function toolBlock(index: number, id: string, name: string, input: unknown): ClaudeEvent[] {
  return [
    { type: "content_block_start", index, content_block: { type: "tool_use", id, name, input: {} } },
    { type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: JSON.stringify(input) } },
    { type: "content_block_stop", index },
  ];
}

export interface Frame {
  event: string;
  data: unknown;
}

export async function framesOf(response: Response): Promise<Frame[]> {
  const reader = new SseReader();
  const frames: Frame[] = [];
  const text = await response.text();
  for (const frame of reader.push(text)) frames.push({ event: frame.event, data: JSON.parse(frame.data) as unknown });
  return frames;
}

export const TEST_RECAP = "abcd1234";

export async function testAskData(): Promise<AskData> {
  const recap = visualRecap(TEST_RECAP);
  const describe = await libraryDescribe();
  if (!describe) throw new Error("The visuals library is not built");
  return {
    recapId: recap.id,
    show: { presentation: recap.presentation, timeline: recap.timeline, failures: recap.failures, snapshots: recap.snapshots },
    visuals: showVisuals(recap.presentation, describe),
    knowledge: [
      { name: "README.md", text: "# recapp\nTalk through what your coding agents built." },
      { name: "landing/tour/pages/report/index.html", text: "One night of work." },
    ],
    voice: { voiceId: "voice-test", model: "eleven_flash_v2_5", transcribeModel: "scribe_v3" },
  };
}

export function testTranscribeData(): TranscribeData {
  return { recapId: TEST_RECAP, language: "en", keyTerms: ["Idea board", "Votes API"], voice: { voiceId: "voice-test", model: "eleven_flash_v2_5", transcribeModel: "scribe_v3" } };
}

export function askBody(overrides: Record<string, unknown> = {}, question: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    recapId: TEST_RECAP,
    question: { text: "What happens to the vote?", at: { time: 1000, pointIndex: 1, beatIndex: 1, snapshotId: null, url: null, selected: null }, spoken: false, ...question },
    history: [],
    ...overrides,
  };
}

export function postJson(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://landing.test/api/ask", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
}
