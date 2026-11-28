import Anthropic from "@anthropic-ai/sdk";
import { activityOf } from "../../ask/activity.js";
import { sseMessage } from "../../ask/events.js";
import { parseQuestion, RequestError } from "../../ask/question.js";
import { AnswerTools, TOOL_SERVER, TOOLS, type ToolResult } from "../../ask/tools.js";
import type { Moment } from "../../ask/types.js";
import { currentChange, LISTED_CHANGE_CHARS, LISTED_CHANGES, type CurrentChange } from "../../changes/current.js";
import { EDIT_CHANGE, RECORD_CHANGE, REMOVE_CHANGE } from "../../changes/rule.js";
import { isSendable, isStatus } from "../../changes/shape.js";
import { ALREADY_NOTED, changeId, EDITED_RESULT, editArguments, editedText, noSuchChange, NOTED_RESULT, recordArguments, REMOVED_RESULT, SENT_CHANGE } from "../../changes/tool.js";
import { recordedText } from "../../changes/text.js";
import { changeEventOf } from "../static/protocol.js";
import { elevenLabs } from "../../voice/elevenlabs.js";
import { spokenLimit } from "../../voice/speech.js";
import type { AskData, FunctionHandler } from "./data.js";
import { elevenLabsApi, jsonResponse, limitedBody } from "./http.js";
import { questionMessage, systemPrompt } from "./prompt.js";
import { SpokenAnswer } from "./speech.js";

type MessageParam = Anthropic.Beta.BetaMessageParam;
type ContentBlock = Anthropic.Beta.BetaContentBlock;
type ContentBlockParam = Anthropic.Beta.BetaContentBlockParam;
type ToolUseBlock = Anthropic.Beta.BetaToolUseBlock;
type ToolResultBlockParam = Anthropic.Beta.BetaToolResultBlockParam;
type StreamEvent = Anthropic.Beta.BetaRawMessageStreamEvent;
type StreamParams = Parameters<Anthropic["beta"]["messages"]["stream"]>[0];
type MessageStream = ReturnType<Anthropic["beta"]["messages"]["stream"]>;

export const MODEL = "claude-sonnet-5-5";
export const MAX_TOKENS = 16000;
export const MAX_TOOL_ROUNDS = 4;
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";
export const MAX_BODY_BYTES = 256 * 1024;
export const MAX_TEXT_CHARS = 2000;
export const MAX_HISTORY = 6;
export const MAX_ANSWER_CHARS = 4000;
export const KEEP_ALIVE_MS = 10_000;
export const ANSWER_TIMEOUT_MS = 90_000;
export const SPEECH_TAIL_MS = 20_000;
const JSON_RETRIES = 2;
const BLOCK_SEPARATOR = "\n\n";
const OFFERED = new Set(["point_at_moment", "point_at_visual", RECORD_CHANGE, EDIT_CHANGE, REMOVE_CHANGE]);
const CHANGE_ID = /^[a-f0-9]{12}$/;
const BEFORE_FALLBACK = new Set(["thinking", "redacted_thinking", "tool_use"]);

export const NO_KEY = "Questions cannot be answered on this page right now.";
export const UNAVAILABLE = "The answer service is not available right now.";
export const DECLINED = "This question cannot be answered here.";
export const TOO_LONG = "The answer took too long.";
export const NO_ANSWER = "No answer came back.";
export const BROKEN = "The answer could not be finished.";

export const ANSWER_TOOLS: Anthropic.Beta.BetaTool[] = TOOLS.filter((tool) => OFFERED.has(tool.name)).map((tool) => ({
  name: tool.name,
  description: tool.description,
  input_schema: tool.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
  eager_input_streaming: true,
}));

interface Earlier {
  text: string;
  at: Moment;
  answer: string;
}

interface Asked {
  text: string;
  at: Moment;
  spoken: boolean;
  history: Earlier[];
  changes: CurrentChange[] | null;
}

interface Round {
  last: boolean;
  stream: MessageStream;
  iterator: AsyncIterator<StreamEvent>;
  pending: IteratorResult<StreamEvent> | null;
}

class Unanswered extends Error {
  constructor(
    readonly said: string,
    detail: string,
  ) {
    super(detail);
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function earlierOf(raw: unknown, data: AskData): Earlier {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new RequestError(400, 'Each entry of "history" must be an earlier question with its "text", "at" and "answer"');
  const entry = raw as Record<string, unknown>;
  const { text, at } = parseQuestion({ text: entry.text, at: entry.at }, data.show, MAX_TEXT_CHARS);
  if (typeof entry.answer !== "string") throw new RequestError(400, 'Each entry of "history" needs the "answer" it got');
  if (entry.answer.length > MAX_ANSWER_CHARS) throw new RequestError(400, `An earlier answer is longer than ${MAX_ANSWER_CHARS} characters`);
  return { text, at, answer: entry.answer.trim() };
}

export function parseAsk(body: unknown, data: AskData): Asked {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new RequestError(400, "The request must be a JSON object");
  const raw = body as Record<string, unknown>;
  if (typeof raw.recapId !== "string") throw new RequestError(400, 'The request needs the "recapId" of the show');
  if (raw.recapId !== data.recapId) throw new RequestError(404, "No such recap");
  const question = parseQuestion(raw.question, data.show, MAX_TEXT_CHARS);
  const history = raw.history ?? [];
  if (!Array.isArray(history)) throw new RequestError(400, '"history" must be a list of earlier questions');
  if (history.length > MAX_HISTORY) throw new RequestError(400, `"history" can hold at most ${MAX_HISTORY} earlier questions`);
  return {
    text: question.text,
    at: question.at,
    spoken: question.spoken === true,
    history: history.map((entry) => earlierOf(entry, data)).filter((entry) => entry.answer !== ""),
    changes: changesOf(raw.changes),
  };
}

function listedOf(raw: unknown): CurrentChange {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new RequestError(400, 'Each entry of "changes" must be a change with its "id", "request", "understood" and "status"');
  const { id, request, understood, status } = raw as Record<string, unknown>;
  if (typeof id !== "string" || !CHANGE_ID.test(id)) throw new RequestError(400, 'Each entry of "changes" needs the "id" of the change');
  if (typeof request !== "string" || typeof understood !== "string") throw new RequestError(400, 'Each entry of "changes" needs its "request" and "understood"');
  if (request.length > LISTED_CHANGE_CHARS || understood.length > LISTED_CHANGE_CHARS) throw new RequestError(400, `A change in "changes" is longer than ${LISTED_CHANGE_CHARS} characters`);
  if (!isStatus(status)) throw new RequestError(400, 'Each entry of "changes" needs its "status"');
  return currentChange({ id, request, understood, status });
}

function changesOf(raw: unknown): CurrentChange[] | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw)) throw new RequestError(400, '"changes" must be their list of changes');
  if (raw.length > LISTED_CHANGES) throw new RequestError(400, `"changes" can hold at most ${LISTED_CHANGES} changes`);
  const changes = raw.map(listedOf);
  if (new Set(changes.map((change) => change.id)).size !== changes.length) throw new RequestError(400, 'A change is listed twice in "changes"');
  return changes;
}

export function conversation(data: AskData, asked: Asked): MessageParam[] {
  const messages: MessageParam[] = [];
  for (const earlier of asked.history) {
    messages.push({ role: "user", content: questionMessage(data, earlier.text, earlier.at) }, { role: "assistant", content: earlier.answer });
  }
  messages.push({ role: "user", content: questionMessage(data, asked.text, asked.at, asked.changes) });
  return messages;
}

function echoed(content: ContentBlock[]): { content: ContentBlockParam[]; uses: ToolUseBlock[] } {
  const boundary = content.map((block) => block.type).lastIndexOf("fallback");
  return {
    content: content.filter((block, index) => index >= boundary || !BEFORE_FALLBACK.has(block.type)),
    uses: content.filter((block, index): block is ToolUseBlock => index > boundary && block.type === "tool_use"),
  };
}

async function readAsk(request: Request, data: AskData): Promise<Asked> {
  if (request.method !== "POST") throw new RequestError(405, "Use POST");
  if (!(request.headers.get("content-type") ?? "").startsWith("application/json")) throw new RequestError(415, "Send the request as application/json");
  const raw = await limitedBody(request, MAX_BODY_BYTES, "The request is too large");
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    throw new RequestError(400, "The request is not valid JSON");
  }
  return parseAsk(body, data);
}

class Answer {
  text = "";
  deltas = 0;
  private wrote = false;
  private separate = false;
  private calls = 0;
  private readonly noted = new Set<string>();
  readonly tools: AnswerTools;

  constructor(
    data: AskData,
    at: Moment,
    private changes: CurrentChange[] | null,
    private readonly send: (event: string, body: unknown) => void,
    private readonly speech: SpokenAnswer | null,
  ) {
    this.tools = new AnswerTools({
      live: null,
      at,
      duration: data.show.timeline?.duration ?? 0,
      productUrl: null,
      onAction: () => {},
      onSeek: (ms) => this.send("player", { seek: ms }),
      visuals: data.visuals,
      timeline: data.show.timeline,
      onPointVisual: async (pointing) => {
        const call = ++this.calls;
        this.send("visual", { call, ...pointing });
        return { call, state: "pointed", applied: pointing.ids, skipped: [] };
      },
      onRecordChange: async (args) => this.record(args),
      onEditChange: async (args) => this.edit(args),
      onRemoveChange: async (args) => this.remove(args),
    });
  }

  event(event: StreamEvent): void {
    if (event.type === "content_block_start") {
      if (event.content_block.type === "text") this.separate = this.wrote;
      if (event.content_block.type === "tool_use") this.send("activity", { kind: activityOf(`mcp__${TOOL_SERVER}__${event.content_block.name}`) });
      return;
    }
    if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") return;
    let delta = event.delta.text;
    if (delta === "") return;
    if (this.separate) {
      delta = BLOCK_SEPARATOR + delta.trimStart();
      this.separate = false;
    }
    this.wrote = true;
    this.text += delta;
    this.deltas += 1;
    this.send("answer", { delta });
    this.speech?.push(delta);
  }

  async use(block: ToolUseBlock): Promise<ToolResultBlockParam> {
    if (!OFFERED.has(block.name)) return { type: "tool_result", tool_use_id: block.id, is_error: true, content: `There is no tool named ${block.name}.` };
    const input = block.input;
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return { type: "tool_result", tool_use_id: block.id, is_error: true, content: JSON.stringify({ INVALID_JSON: JSON.stringify(input) }) };
    }
    const result = await this.tools.call(block.name, input as Record<string, unknown>);
    return { type: "tool_result", tool_use_id: block.id, content: result.text, ...(result.isError ? { is_error: true } : {}) };
  }

  private record(args: Record<string, unknown>): ToolResult {
    let text: string;
    try {
      text = recordArguments(args);
    } catch (error) {
      return { text: message(error), isError: true };
    }
    if (this.noted.has(text)) return { text: ALREADY_NOTED, isError: false };
    this.noted.add(text);
    this.send("change", changeEventOf({ kind: "record", request: args.request as string, understood: typeof args.understood === "string" ? args.understood : "" }));
    return { text: NOTED_RESULT, isError: false };
  }

  private listed(id: string): CurrentChange {
    const change = this.changes?.find((candidate) => candidate.id === id);
    if (!change) throw new Error(noSuchChange(id));
    if (!isSendable(change)) throw new Error(SENT_CHANGE);
    return change;
  }

  private edit(args: Record<string, unknown>): ToolResult {
    try {
      const edit = editArguments(args);
      const change = this.listed(edit.id);
      editedText(recordedText(change.request, change.understood), edit);
      this.send("change", changeEventOf({ kind: "edit", ...edit }));
      Object.assign(change, edit.request === null ? {} : { request: edit.request }, edit.understood === null ? {} : { understood: edit.understood });
    } catch (error) {
      return { text: message(error), isError: true };
    }
    return { text: EDITED_RESULT, isError: false };
  }

  private remove(args: Record<string, unknown>): ToolResult {
    try {
      const change = this.listed(changeId(args));
      this.send("change", changeEventOf({ kind: "remove", id: change.id }));
      this.changes = (this.changes ?? []).filter((candidate) => candidate !== change);
    } catch (error) {
      return { text: message(error), isError: true };
    }
    return { text: REMOVED_RESULT, isError: false };
  }
}

async function within(work: Promise<void>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([work, new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)))]);
  clearTimeout(timer);
}

async function answer(request: Request, data: AskData, env: NodeJS.ProcessEnv): Promise<Response> {
  let asked: Asked;
  try {
    asked = await readAsk(request, data);
  } catch (error) {
    if (error instanceof RequestError) return jsonResponse(error.status, { error: error.message });
    throw error;
  }
  const key = env.ANTHROPIC_API_KEY?.trim();
  if (!key) return jsonResponse(503, { error: NO_KEY });

  const client = new Anthropic({ apiKey: key, baseURL: env.ANTHROPIC_BASE_URL?.trim() || undefined });
  const system = systemPrompt(data, env.RECAPP_TOUR_BRIEF ?? null);
  const messages = conversation(data, asked);
  const abort = new AbortController();
  let timedOut = false;
  const deadline = setTimeout(() => {
    timedOut = true;
    abort.abort();
  }, ANSWER_TIMEOUT_MS);

  const params = (last: boolean): StreamParams => ({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort: "high" },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    tools: ANSWER_TOOLS,
    ...(last ? { tool_choice: { type: "none" } } : {}),
    messages: [...messages],
  });
  const open = (last: boolean): Round => {
    const stream = client.beta.messages.stream(params(last), { signal: abort.signal });
    return { last, stream, iterator: stream[Symbol.asyncIterator](), pending: null };
  };

  let round = open(false);
  try {
    round.pending = await round.iterator.next();
  } catch (error) {
    clearTimeout(deadline);
    abort.abort();
    console.error("The question could not be sent to the answer service:", message(error));
    return jsonResponse(502, { error: UNAVAILABLE });
  }

  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let closed = false;
  const body = new ReadableStream<Uint8Array>({
    start(started) {
      controller = started;
    },
    cancel() {
      closed = true;
      abort.abort();
    },
  });
  const write = (text: string): void => {
    if (closed) return;
    try {
      controller.enqueue(encoder.encode(text));
    } catch {
      closed = true;
    }
  };
  const send = (event: string, payload: unknown): void => write(sseMessage({ event, data: payload }));
  const keepAlive = setInterval(() => write(": keep-alive\n\n"), KEEP_ALIVE_MS);

  const speechStop = new AbortController();
  const voiceKey = asked.spoken ? env.ELEVENLABS_API_KEY?.trim() : undefined;
  const speech = voiceKey
    ? new SpokenAnswer({
        provider: elevenLabs(voiceKey, { ...data.voice, voiceId: env.RECAPP_VOICE_ID?.trim() || data.voice.voiceId }, elevenLabsApi(env)),
        signal: AbortSignal.any([abort.signal, speechStop.signal]),
        limit: spokenLimit(env),
        duration: data.show.timeline?.duration ?? 0,
        onPart: (part) => send("speech", part),
        onFailure: (error) => console.error("Speaking a part of the answer failed:", message(error)),
      })
    : null;
  const state = new Answer(data, asked.at, asked.changes, send, speech);

  const consume = async (): Promise<Anthropic.Beta.BetaMessage> => {
    for (let attempt = 0; ; attempt++) {
      const before = state.deltas;
      try {
        let next = round.pending ?? (await round.iterator.next());
        round.pending = null;
        while (!next.done) {
          state.event(next.value);
          next = await round.iterator.next();
        }
        return await round.stream.finalMessage();
      } catch (error) {
        if (error instanceof Anthropic.APIError || abort.signal.aborted || attempt >= JSON_RETRIES || state.deltas !== before) throw error;
        console.error("A tool call of the answer could not be read, asking again:", message(error));
        round = open(round.last);
      }
    }
  };

  const run = async (): Promise<void> => {
    try {
      for (let toolRounds = 0; ; ) {
        const reply = await consume();
        if (reply.stop_reason === "refusal") throw new Unanswered(DECLINED, `declined: ${reply.stop_details?.category ?? "no category"}`);
        const { content, uses } = echoed(reply.content);
        if (reply.stop_reason !== "tool_use" || uses.length === 0 || toolRounds >= MAX_TOOL_ROUNDS) break;
        messages.push({ role: "assistant", content });
        const results: ToolResultBlockParam[] = [];
        for (const use of uses) results.push(await state.use(use));
        messages.push({ role: "user", content: results });
        toolRounds += 1;
        round = open(toolRounds >= MAX_TOOL_ROUNDS);
      }
      if (state.text.trim() === "") throw new Unanswered(NO_ANSWER, "the answer has no text");
      if (speech) await within(speech.end(), SPEECH_TAIL_MS);
      speechStop.abort();
      send("done", { answer: state.text });
    } catch (error) {
      speechStop.abort();
      console.error("Answering a question failed:", message(error));
      send("error", { error: error instanceof Unanswered ? error.said : timedOut ? TOO_LONG : BROKEN });
    } finally {
      clearTimeout(deadline);
      clearInterval(keepAlive);
      abort.abort();
      if (!closed) {
        closed = true;
        controller.close();
      }
    }
  };

  void run();
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}

export function askHandler(data: AskData, env: NodeJS.ProcessEnv = process.env): FunctionHandler {
  return { fetch: (request) => answer(request, data, env) };
}
