import { HELPER_NAME } from "./agent-names.js";
import { DeliveryError } from "./delivery.js";
import type { PeerTurn } from "./types.js";

export const PEER_MODEL = "sonnet";
export const PEER_TOOL = "SendMessage";
export const PEER_SUMMARY = "Change requests from RECAPP";
const MAX_REASON_CHARS = 300;
const FINISHED_STOP_REASONS = new Set(["end_turn", "stop_sequence", "max_tokens", "refusal"]);
const INTERRUPTED = /^\[Request interrupted by user/;

export function peerArgs(model: string, noMcp: string, confined: readonly string[]): string[] {
  return ["-p", "--tools", PEER_TOOL, "-n", HELPER_NAME, "--no-session-persistence", "--max-turns", "1", "--strict-mcp-config", "--mcp-config", noMcp, ...confined, "--model", model, "--output-format", "stream-json", "--verbose"];
}

export function messageTag(text: string): string {
  let tag = "recapp-message";
  for (let index = 2; text.includes(tag); index++) tag = `recapp-message-${index}`;
  return tag;
}

export function peerPrompt(to: string, text: string): string {
  const tag = messageTag(text);
  return `Send one message to the Claude session named ${JSON.stringify(to)} with the ${PEER_TOOL} tool, and do nothing else.

Call ${PEER_TOOL} exactly once, with these inputs:
- "to": exactly ${JSON.stringify(to)}
- "summary": ${JSON.stringify(PEER_SUMMARY)}
- "message": exactly the text between the <${tag}> and </${tag}> lines below, every character as it is, without those two lines. Do not add, remove, translate, shorten or reword anything.

This is the only message to send: never call ${PEER_TOOL} a second time, not to confirm, test, correct or follow up, and not when the call fails. Call no other tool. After the one call, answer with the single word "Sent" and stop.

<${tag}>
${text}
</${tag}>`;
}

interface Call {
  id: string;
  to: unknown;
  message: unknown;
}

interface Answer {
  success: boolean;
  message: string;
  msgId: string | null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resultText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((block) => isObject(block) && block.type === "text")
    .map((block) => String((block as { text?: unknown }).text ?? ""))
    .join("\n");
}

function answerOf(content: unknown): Answer {
  const text = resultText(content);
  try {
    const parsed = JSON.parse(text) as unknown;
    if (isObject(parsed)) {
      return {
        success: parsed.success === true,
        message: typeof parsed.message === "string" ? parsed.message : text,
        msgId: typeof parsed.msg_id === "string" && parsed.msg_id !== "" ? parsed.msg_id : null,
      };
    }
  } catch {}
  return { success: false, message: text, msgId: null };
}

function clip(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > MAX_REASON_CHARS ? `${line.slice(0, MAX_REASON_CHARS - 1)}…` : line;
}

export function readDelivery(stdout: string, to: string, text: string): { msgId: string } {
  const calls: Call[] = [];
  const answers = new Map<string, Answer>();
  for (const raw of stdout.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("{")) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      continue;
    }
    if (!isObject(parsed) || (parsed.parent_tool_use_id !== null && parsed.parent_tool_use_id !== undefined)) continue;
    const content = isObject(parsed.message) ? parsed.message.content : undefined;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (!isObject(block)) continue;
      if (parsed.type === "assistant" && block.type === "tool_use" && typeof block.id === "string") {
        const input = isObject(block.input) ? block.input : {};
        if (block.name === PEER_TOOL) calls.push({ id: block.id, to: input.to, message: input.message });
        else throw new DeliveryError(`The helper that delivers the message used another tool, ${String(block.name)}, so RECAPP did not count it as delivered.`, false);
      }
      if (parsed.type === "user" && block.type === "tool_result" && typeof block.tool_use_id === "string") answers.set(block.tool_use_id, answerOf(block.content));
    }
  }
  const reached = calls.some((call) => answers.get(call.id)?.success === true);
  if (calls.length === 0) throw new DeliveryError("The helper that delivers the message did not send it.", false);
  if (calls.length > 1) throw new DeliveryError(`The helper that delivers the message called ${PEER_TOOL} ${calls.length} times instead of once.`, reached);
  const call = calls[0] as Call;
  if (call.to !== to) throw new DeliveryError(`The helper addressed the message to ${JSON.stringify(call.to)} instead of ${JSON.stringify(to)}.`, reached);
  if (call.message !== text) throw new DeliveryError("The helper changed the text of the message, so it was not the text you reviewed.", reached);
  const answer = answers.get(call.id);
  if (!answer) throw new DeliveryError(`${PEER_TOOL} gave no answer, so RECAPP does not know whether the message arrived.`, false);
  if (!answer.success) throw new DeliveryError(`${PEER_TOOL} did not deliver it: ${clip(answer.message)}`, false);
  if (!answer.msgId) throw new DeliveryError(`${PEER_TOOL} delivered it without a message id, so RECAPP cannot follow the reply.`, true);
  return { msgId: answer.msgId };
}

export interface TurnEntry {
  type?: string;
  isMeta?: boolean;
  isSidechain?: boolean;
  isCompactSummary?: boolean;
  toolUseResult?: unknown;
  origin?: { kind?: unknown; msg_id?: unknown };
  message?: { content?: unknown; stop_reason?: string | null };
}

function plain(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((block) => isObject(block) && block.type === "text")
    .map((block) => String((block as { text?: unknown }).text ?? ""))
    .join("\n");
}

function isToolResult(entry: TurnEntry): boolean {
  if (entry.toolUseResult !== undefined) return true;
  const content = entry.message?.content;
  return Array.isArray(content) && content.some((block) => isObject(block) && block.type === "tool_result");
}

export function isPeerEntry(entry: TurnEntry, msgId: string): boolean {
  return entry.type === "user" && entry.origin?.kind === "peer" && entry.origin.msg_id === msgId;
}

export function peerTurnOf(entries: Iterable<TurnEntry>, msgId: string): PeerTurn {
  let seen = false;
  let finished = false;
  let texts: string[] = [];
  for (const entry of entries) {
    if (entry.isSidechain || (entry.type !== "user" && entry.type !== "assistant")) continue;
    if (!seen) {
      seen = isPeerEntry(entry, msgId);
      continue;
    }
    if (entry.type === "assistant") {
      const text = plain(entry.message?.content).trim();
      if (text !== "") texts.push(text);
      finished = FINISHED_STOP_REASONS.has(entry.message?.stop_reason ?? "");
      continue;
    }
    if (isToolResult(entry)) {
      texts = [];
      finished = false;
      continue;
    }
    if (entry.origin?.kind === "peer") {
      if (finished) break;
      continue;
    }
    if (entry.isMeta || entry.isCompactSummary) continue;
    finished = true;
    if (!INTERRUPTED.test(plain(entry.message?.content).trim())) break;
  }
  return { seen, finished: seen && finished, reply: texts.length > 0 ? texts.join("\n\n") : null };
}
