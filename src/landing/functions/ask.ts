import Anthropic from "@anthropic-ai/sdk";
import { activityOf } from "../../ask/activity.js";
import { sseMessage } from "../../ask/events.js";
import { PAGE_TOOLS } from "../../ask/page.js";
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
export const MAX_TOOL_ROUNDS = 6;
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";
export const MAX_BODY_BYTES = 256 * 1024;
export const MAX_CONTINUED_BYTES = 1024 * 1024;
export const MAX_RESULT_CHARS = 20_000;
export const MAX_TURN_BLOCKS = 64;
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
const ANSWER_BLOCKS = new Set(["text", "thinking", "redacted_thinking", "tool_use", "fallback"]);
const BAD_ANSWER_TURN = 'Each answer turn in "turns" must be the assistant turn that asked for the live page, as it came';
const BAD_RESULTS = 'Each answer turn in "turns" must be followed by the results of its tool calls, in order';

export const NO_KEY = "Questions cannot be answered on this page right now. Try one of the questions below: their answers are ready.";
export const UNAVAILABLE = "The answer service is not available right now.";
export const DECLINED = "This question cannot be answered here.";
export const TOO_LONG = "The answer took too long.";
export const NO_ANSWER = "No answer came back.";
export const BROKEN = "The answer could not be finished.";

function offered(names: ReadonlySet<string>): Anthropic.Beta.BetaTool[] {
  return TOOLS.filter((tool) => names.has(tool.name)).map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
    eager_input_streaming: true,
  }));
}

export const ANSWER_TOOLS = offered(OFFERED);
export const LIVE_TOOLS = offered(new Set([...OFFERED, ...PAGE_TOOLS]));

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
  live: boolean;
  turns: MessageParam[];
}

interface SoFar {
  text: string;
  calls: number;
  noted: string[];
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

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function answerTurn(raw: unknown): { content: ContentBlockParam[]; ids: string[] } {
  if (!isObject(raw) || raw.role !== "assistant" || !Array.isArray(raw.content) || raw.content.length === 0 || raw.content.length > MAX_TURN_BLOCKS) throw new RequestError(400, BAD_ANSWER_TURN);
  const ids: string[] = [];
  let onPage = false;
  for (const block of raw.content as unknown[]) {
    if (!isObject(block) || typeof block.type !== "string" || !ANSWER_BLOCKS.has(block.type)) throw new RequestError(400, BAD_ANSWER_TURN);
    if (block.type === "text" && typeof block.text !== "string") throw new RequestError(400, BAD_ANSWER_TURN);
    if (block.type === "thinking" && (typeof block.thinking !== "string" || typeof block.signature !== "string")) throw new RequestError(400, BAD_ANSWER_TURN);
    if (block.type === "redacted_thinking" && typeof block.data !== "string") throw new RequestError(400, BAD_ANSWER_TURN);
    if (block.type !== "tool_use") continue;
    if (typeof block.id !== "string" || block.id === "" || ids.includes(block.id) || typeof block.name !== "string" || !isObject(block.input)) throw new RequestError(400, BAD_ANSWER_TURN);
    ids.push(block.id);
    if (PAGE_TOOLS.has(block.name)) onPage = true;
  }
  if (!onPage) throw new RequestError(400, BAD_ANSWER_TURN);
  return { content: raw.content as ContentBlockParam[], ids };
}

function resultsTurn(raw: unknown, ids: string[]): ToolResultBlockParam[] {
  if (!isObject(raw) || raw.role !== "user" || !Array.isArray(raw.content) || raw.content.length !== ids.length) throw new RequestError(400, BAD_RESULTS);
  return (raw.content as unknown[]).map((block, index) => {
    if (!isObject(block) || block.type !== "tool_result" || block.tool_use_id !== ids[index] || typeof block.content !== "string") throw new RequestError(400, BAD_RESULTS);
    if (block.is_error !== undefined && typeof block.is_error !== "boolean") throw new RequestError(400, BAD_RESULTS);
    if (block.content.length > MAX_RESULT_CHARS) throw new RequestError(400, `A tool result in "turns" is longer than ${MAX_RESULT_CHARS} characters`);
    return { type: "tool_result", tool_use_id: ids[index] as string, content: block.content, ...(block.is_error === true ? { is_error: true } : {}) };
  });
}

function turnsOf(raw: unknown): MessageParam[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new RequestError(400, '"turns" must be a list of the turns of the answer so far');
  if (raw.length % 2 !== 0) throw new RequestError(400, BAD_RESULTS);
  if (raw.length > MAX_TOOL_ROUNDS * 2) throw new RequestError(400, `An answer can take at most ${MAX_TOOL_ROUNDS} rounds of tools`);
  const turns: MessageParam[] = [];
  for (let index = 0; index < raw.length; index += 2) {
    const { content, ids } = answerTurn(raw[index]);
    turns.push({ role: "assistant", content }, { role: "user", content: resultsTurn(raw[index + 1], ids) });
  }
  return turns;
}

export function parseAsk(body: unknown, data: AskData, size = 0): Asked {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new RequestError(400, "The request must be a JSON object");
  const raw = body as Record<string, unknown>;
  if (size > MAX_BODY_BYTES && (!Array.isArray(raw.turns) || raw.turns.length === 0)) throw new RequestError(413, "The request is too large");
  if (typeof raw.recapId !== "string") throw new RequestError(400, 'The request needs the "recapId" of the show');
  if (raw.recapId !== data.recapId) throw new RequestError(404, "No such recap");
  const question = parseQuestion(raw.question, data.show, MAX_TEXT_CHARS);
  const history = raw.history ?? [];
  if (!Array.isArray(history)) throw new RequestError(400, '"history" must be a list of earlier questions');
  if (history.length > MAX_HISTORY) throw new RequestError(400, `"history" can hold at most ${MAX_HISTORY} earlier questions`);
  if (raw.live !== undefined && typeof raw.live !== "boolean") throw new RequestError(400, '"live" must be true or false');
  const live = raw.live === true;
  const turns = turnsOf(raw.turns);
  if (turns.length > 0 && !live) throw new RequestError(400, 'Turns that used the live page need "live": true');
  return {
    text: question.text,
    at: question.at,
    spoken: question.spoken === true,
    history: history.map((entry) => earlierOf(entry, data)).filter((entry) => entry.answer !== ""),
    changes: changesOf(raw.changes),
    live,
    turns,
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
    messages.push({ role: "user", content: questionMessage(data, earlier.text, earlier.at, asked.live) }, { role: "assistant", content: earlier.answer });
  }
  messages.push({ role: "user", content: questionMessage(data, asked.text, asked.at, asked.live, asked.changes) }, ...asked.turns);
  return messages;
}

function soFar(turns: MessageParam[]): SoFar {
  const said: SoFar = { text: "", calls: 0, noted: [] };
  for (const turn of turns) {
    if (turn.role !== "assistant" || !Array.isArray(turn.content)) continue;
    for (const block of turn.content) {
      if (block.type === "text" && block.text !== "") said.text = said.text === "" ? block.text : said.text + BLOCK_SEPARATOR + block.text.trimStart();
      if (block.type !== "tool_use") continue;
      if (block.name === "point_at_visual") said.calls += 1;
      if (block.name !== RECORD_CHANGE) continue;
      try {
        said.noted.push(recordArguments(block.input as Record<string, unknown>));
      } catch {}
    }
  }
  return said;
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
  const raw = await limitedBody(request, MAX_CONTINUED_BYTES, "The request is too large");
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    throw new RequestError(400, "The request is not valid JSON");
  }
  return parseAsk(body, data, raw.byteLength);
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
    earlier: SoFar = { text: "", calls: 0, noted: [] },
  ) {
    this.text = earlier.text;
    this.wrote = earlier.text !== "";
    this.calls = earlier.calls;
    for (const noted of earlier.noted) this.noted.add(noted);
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
  const system = systemPrompt(data, env.RECAPP_TOUR_BRIEF ?? null, asked.live);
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
    tools: asked.live ? LIVE_TOOLS : ANSWER_TOOLS,
    ...(last ? { tool_choice: { type: "none" } } : {}),
    messages: [...messages],
  });
  const open = (last: boolean): Round => {
    const stream = client.beta.messages.stream(params(last), { signal: abort.signal });
    return { last, stream, iterator: stream[Symbol.asyncIterator](), pending: null };
  };

  let round = open(asked.turns.length / 2 >= MAX_TOOL_ROUNDS);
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
  const state = new Answer(data, asked.at, asked.changes, send, speech, soFar(asked.turns));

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
      for (let toolRounds = asked.turns.length / 2; ; ) {
        const reply = await consume();
        if (reply.stop_reason === "refusal") throw new Unanswered(DECLINED, `declined: ${reply.stop_details?.category ?? "no category"}`);
        const { content, uses } = echoed(reply.content);
        if (reply.stop_reason !== "tool_use" || uses.length === 0 || toolRounds >= MAX_TOOL_ROUNDS) break;
        const onPage = asked.live ? uses.filter((use) => PAGE_TOOLS.has(use.name)) : [];
        const results: ToolResultBlockParam[] = [];
        for (const use of uses) if (!onPage.includes(use)) results.push(await state.use(use));
        if (onPage.length > 0) {
          if (speech) await within(speech.end(), SPEECH_TAIL_MS);
          speechStop.abort();
          send("page", { content, calls: onPage.map(({ id, name, input }) => ({ id, name, input })), results });
          return;
        }
        messages.push({ role: "assistant", content });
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
