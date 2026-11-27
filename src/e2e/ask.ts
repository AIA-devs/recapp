import { SseReader } from "../ask/events.js";
import type { Moment, Question } from "../ask/types.js";
import type { Recap } from "../recap.js";
import { looksEnglish } from "./checks.js";

const ANSWER_TIMEOUT_MS = 4 * 60_000;
const MOMENT_IN_TEXT = /\b\d{1,3}:[0-5]\d\b/;
const OFF_TOPIC_ANSWER = /kilimanjaro|5,?895|19,?341/i;

interface Frame {
  event: string;
  data: Record<string, unknown>;
  at: number;
}

class EventStream {
  readonly frames: Frame[] = [];
  private failure: string | null = null;

  private constructor(private readonly controller: AbortController) {}

  static async open(url: string): Promise<EventStream> {
    const controller = new AbortController();
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok || !response.body) throw new Error(`The event stream answered ${response.status}`);
    if (!(response.headers.get("content-type") ?? "").startsWith("text/event-stream")) {
      throw new Error(`The event stream is ${response.headers.get("content-type")}, not text/event-stream`);
    }
    const stream = new EventStream(controller);
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    const sse = new SseReader();
    void (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          for (const frame of sse.push(value)) stream.frames.push({ event: frame.event, data: JSON.parse(frame.data) as Record<string, unknown>, at: Date.now() });
        }
        if (!controller.signal.aborted) stream.failure = "The event stream ended";
      } catch (error) {
        if (!controller.signal.aborted) stream.failure = `The event stream broke: ${error instanceof Error ? error.message : String(error)}`;
      }
    })();
    return stream;
  }

  async until(check: () => boolean, timeoutMs: number, what: string): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (!check()) {
      if (this.failure) throw new Error(this.failure);
      if (Date.now() > deadline) throw new Error(`${what} did not happen within ${Math.round(timeoutMs / 1000)} s`);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  close(): void {
    this.controller.abort();
  }
}

interface Asked {
  id: string;
  text: string;
  postedAt: number;
}

interface Answered extends Asked {
  question: Question;
  pieces: Frame[];
  startedAt: number;
  firstPieceAt: number | null;
  doneAt: number;
  players: Frame[];
}

function momentAt(recap: Recap, fraction: number): Moment {
  const segments = recap.timeline?.segments ?? [];
  const segment = segments[Math.min(segments.length - 1, Math.floor(segments.length * fraction))];
  if (!segment) throw new Error("The recap has no timeline to ask questions on");
  const snapshot = recap.snapshots.find((candidate) => candidate.id === segment.snapshotId) ?? null;
  return {
    time: Math.round(segment.start + (segment.end - segment.start) / 2),
    pointIndex: segment.pointIndex,
    beatIndex: segment.beatIndex,
    snapshotId: snapshot?.id ?? null,
    url: snapshot?.url ?? null,
  };
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function sentences(text: string): number {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => /\p{L}/u.test(part)).length;
}

function short(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 160 ? `${line.slice(0, 157)}...` : line;
}

export async function checkAsk(base: string, recap: Recap, log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const api = `${base}/api/recaps/${recap.id}`;
  const stream = await EventStream.open(`${api}/events`);

  const post = async (text: string, at: Moment): Promise<Asked> => {
    const postedAt = Date.now();
    const response = await fetch(`${api}/questions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, at }),
    });
    const body = (await response.json()) as { id?: string; error?: string };
    if (response.status !== 201 || !body.id) throw new Error(`Asking "${text}" was refused with ${response.status}: ${body.error ?? ""}`);
    return { id: body.id, text, postedAt };
  };

  const settled = async (asked: Asked): Promise<Answered> => {
    const final = () =>
      stream.frames.find((frame) => frame.event === "question" && frame.data.id === asked.id && (frame.data.status === "done" || frame.data.status === "failed"));
    await stream.until(() => final() !== undefined, ANSWER_TIMEOUT_MS, `The answer to "${asked.text}"`);
    const done = final() as Frame;
    const started = stream.frames.find((frame) => frame.event === "question" && frame.data.id === asked.id && frame.data.status === "answering");
    const pieces = stream.frames.filter((frame) => frame.event === "answer" && frame.data.id === asked.id && frame.at <= done.at);
    const startedAt = started?.at ?? asked.postedAt;
    const players = stream.frames.filter((frame) => frame.event === "player" && frame.at >= startedAt && frame.at <= done.at);
    const answered: Answered = {
      ...asked,
      question: done.data as unknown as Question,
      pieces,
      startedAt,
      firstPieceAt: pieces[0]?.at ?? null,
      doneAt: done.at,
      players,
    };
    const first = answered.firstPieceAt === null ? "no piece" : `first piece after ${seconds(answered.firstPieceAt - startedAt)}`;
    const waited = startedAt - asked.postedAt > 500 ? `, waited ${seconds(startedAt - asked.postedAt)} for its turn` : "";
    log(`ask: "${asked.text}" ${answered.question.status}: ${first}, whole answer after ${seconds(done.at - startedAt)}${waited}, ${pieces.length} pieces`);
    log(`  answer: ${short(answered.question.answer)}`);
    if (answered.question.status !== "done") problems.push(`The answer to "${asked.text}" failed: ${answered.question.error ?? "no reason given"}`);
    const joined = pieces.map((frame) => String(frame.data.delta ?? "")).join("");
    if (joined !== answered.question.answer) problems.push(`The pieces of the answer to "${asked.text}" do not add up to the stored answer`);
    if (!looksEnglish(answered.question.answer)) problems.push(`The answer to the English question "${asked.text}" is not in English: "${short(answered.question.answer)}"`);
    return answered;
  };

  try {
    const why = await settled(await post("Why can a visitor vote only once for an idea?", momentAt(recap, 0.3)));
    if (why.pieces.length < 2) problems.push(`The answer to "${why.text}" arrived in ${why.pieces.length} piece(s), not as a stream`);
    const stored = ((await (await fetch(`${api}/questions`)).json()) as Question[]).find((question) => question.id === why.id);
    if (!stored) problems.push(`The question "${why.text}" is not stored with the recap`);
    else if (stored.status !== "done") problems.push(`The stored question "${why.text}" is ${stored.status}, not done`);
    else if (stored.answer !== why.question.answer) problems.push(`The stored answer to "${why.text}" differs from the one streamed`);

    const where = await settled(await post("Where in the show do you cover taking a vote back?", momentAt(recap, 0.1)));
    const pointed = MOMENT_IN_TEXT.test(where.question.answer) || where.players.length > 0;
    if (!pointed) problems.push(`The answer to "${where.text}" points at no moment of the show: "${short(where.question.answer)}"`);
    for (const player of where.players) {
      const seek = Number(player.data.seek);
      if (!Number.isFinite(seek) || seek < 0 || seek > (recap.timeline?.duration ?? 0)) problems.push(`A player event points outside the show: ${JSON.stringify(player.data)}`);
    }

    const offTopic = await settled(await post("What is the tallest mountain in Africa?", momentAt(recap, 0.5)));
    const count = sentences(offTopic.question.answer);
    if (OFF_TOPIC_ANSWER.test(offTopic.question.answer) || count > 2 || offTopic.question.answer.length > 300) {
      problems.push(`The unrelated question was not declined in a sentence (${count} sentences): "${short(offTopic.question.answer)}"`);
    }

    const pair = await Promise.all([
      post("How many votes does each visitor get?", momentAt(recap, 0.2)),
      post("What does the Top idea badge mark?", momentAt(recap, 0.6)),
    ]);
    const answered = await Promise.all(pair.map(settled));
    const [earlier, later] = [...answered].sort((a, b) => a.startedAt - b.startedAt);
    if (earlier && later) {
      const laterPieces = later.pieces.filter((frame) => frame.at < earlier.doneAt);
      if (later.startedAt < earlier.doneAt || laterPieces.length > 0) {
        problems.push(`"${later.text}" was answered while "${earlier.text}" was still being answered`);
      }
      const waitingSeen = stream.frames.some((frame) => frame.event === "question" && frame.data.id === later.id && frame.data.status === "waiting");
      if (!waitingSeen) problems.push(`"${later.text}" was never shown as waiting for its turn`);
    }
  } finally {
    stream.close();
  }
  return problems;
}
