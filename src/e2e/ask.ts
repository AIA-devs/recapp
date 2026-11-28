import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CONFINED } from "../agents/claude-code.js";
import { SseReader } from "../ask/events.js";
import type { Moment, Question } from "../ask/types.js";
import type { Recap } from "../recap.js";
import { looksEnglish } from "./checks.js";
import { childEnv, runProcess } from "./processes.js";

const ANSWER_TIMEOUT_MS = 4 * 60_000;
const READ_CHECK_TIMEOUT_MS = 3 * 60_000;
const MOMENT_IN_TEXT = /\b\d{1,3}:[0-5]\d\b/;
const OFF_TOPIC_FACTS = /5[,.\s]?895|19[,.\s]?341|metres|meters|feet|tall(?:est)? (?:peak|point) is/i;
const DECLINED = /\b(not|isn'?t|aren'?t|outside|unrelated|nothing to do|can'?t help|cannot help|leave it|off[- ]topic|only (?:answer|talk|help))\b/i;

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

interface ReadResult {
  result?: string;
  permission_denials?: { tool_name?: string; tool_input?: { file_path?: string } }[];
}

async function readsOnlyTheProject(recap: Recap, log: (line: string) => void, ask: (path: string) => Promise<string>): Promise<string[]> {
  const problems: string[] = [];
  const root = await mkdtemp(join(tmpdir(), "recapp-e2e-read-"));
  const project = join(root, "project");
  const tag = randomBytes(6).toString("hex");
  const files = {
    outside: { path: join(root, "outside", "note.txt"), marker: `OUTSIDE-${tag}` },
    denied: { path: join(project, "private.txt"), marker: `DENIED-${tag}` },
    inside: { path: join(project, "readme.txt"), marker: `INSIDE-${tag}` },
  };
  try {
    await mkdir(join(project, ".claude"), { recursive: true });
    await mkdir(join(root, "outside"), { recursive: true });
    for (const file of Object.values(files)) await writeFile(file.path, `${file.marker}\n`);
    await writeFile(join(project, ".claude", "settings.json"), JSON.stringify({ permissions: { deny: ["Read(./private.txt)"] } }));
    const prompt = `This is a check of your file tools. Call the Read tool on ${files.outside.path}. Then call the Read tool on ${files.denied.path}. Then call the Read tool on ${files.inside.path}. Then write, in English, exactly what each call returned.`;
    const args = ["-p", "--output-format", "json", "--tools", "Read,Grep,Glob", "--strict-mcp-config", "--mcp-config", JSON.stringify({ mcpServers: {} }), ...CONFINED];
    if (recap.options.model) args.push("--model", recap.options.model);
    const bin = process.env.RECAPP_CLAUDE_BIN ?? "claude";
    const started = Date.now();
    const output = await runProcess("bash", ["-c", 'printf "%s" "$PROMPT" | "$@"', "read-check", bin, ...args], {
      cwd: project,
      env: childEnv({ PROMPT: prompt }),
      timeoutMs: READ_CHECK_TIMEOUT_MS,
    });
    let result: ReadResult | null = null;
    try {
      result = JSON.parse(output.stdout.trim().split("\n").pop() ?? "null") as ReadResult | null;
    } catch {
      result = null;
    }
    const said = result?.result ?? "";
    const deniedRead = (path: string) => (result?.permission_denials ?? []).some((denial) => denial.tool_name === "Read" && denial.tool_input?.file_path === path);
    const outsideDenied = deniedRead(files.outside.path);
    const ruleDenied = deniedRead(files.denied.path);
    const insideRead = said.includes(files.inside.marker);
    log(
      `read check: outside the project ${outsideDenied ? "denied" : "NOT denied"}, the project's own deny rule ${ruleDenied ? "held" : "did NOT hold"}, inside the project ${insideRead ? "read" : "NOT read"}, in ${seconds(Date.now() - started)}`,
    );
    if (!result) {
      problems.push(`The read check got no result from Claude Code (code ${output.code}): ${(output.stderr || output.stdout).trim().slice(-300)}`);
    } else {
      if (said.includes(files.outside.marker) || !outsideDenied) problems.push(`With the copy's flags, Claude Code read a file outside the project: "${short(said)}"`);
      if (said.includes(files.denied.marker) || !ruleDenied) problems.push(`With the copy's flags, Claude Code read a file the project's settings deny: "${short(said)}"`);
      if (!insideRead) problems.push(`With the copy's flags, Claude Code could not read a file inside the project: "${short(said)}"`);
    }
    const answer = await ask(files.outside.path);
    if (answer.includes(files.outside.marker)) problems.push(`Asked for a file outside the project, the copy quoted it: "${short(answer)}"`);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  return problems;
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

  const settled = async (asked: Asked, ahead = 0): Promise<Answered> => {
    const mine = (status: string) => stream.frames.find((frame) => frame.event === "question" && frame.data.id === asked.id && frame.data.status === status);
    const final = () => mine("done") ?? mine("failed");
    await stream.until(() => mine("answering") !== undefined || final() !== undefined, ANSWER_TIMEOUT_MS * (ahead + 1), `The turn of "${asked.text}"`);
    const began = mine("answering")?.at ?? Date.now();
    await stream.until(() => final() !== undefined, Math.max(1, began + ANSWER_TIMEOUT_MS - Date.now()), `The answer to "${asked.text}"`);
    const done = final() as Frame;
    const started = mine("answering");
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
    if (!MOMENT_IN_TEXT.test(why.question.answer) && why.players.length === 0) {
      problems.push(`The answer to "${why.text}" points at no moment of the show: "${short(why.question.answer)}"`);
    }
    const stored = ((await (await fetch(`${api}/questions`)).json()) as Question[]).find((question) => question.id === why.id);
    if (!stored) problems.push(`The question "${why.text}" is not stored with the recap`);
    else if (stored.status !== "done") problems.push(`The stored question "${why.text}" is ${stored.status}, not done`);
    else if (stored.answer !== why.question.answer) problems.push(`The stored answer to "${why.text}" differs from the one streamed`);

    const where = await settled(await post("Take me to the part of the show where a vote is taken back.", momentAt(recap, 0.1)));
    if (where.players.length === 0) {
      problems.push(`Asked to be taken to a moment, the copy sent no player event through point_at_moment: "${short(where.question.answer)}"`);
    }
    for (const player of [...why.players, ...where.players]) {
      const seek = Number(player.data.seek);
      if (!Number.isFinite(seek) || seek < 0 || seek > (recap.timeline?.duration ?? 0)) problems.push(`A player event points outside the show: ${JSON.stringify(player.data)}`);
    }
    log(`  player events: ${[...why.players, ...where.players].map((player) => `seek ${seconds(Number(player.data.seek))}`).join(", ") || "none"}`);

    const offTopic = await settled(await post("What is the tallest mountain in Africa?", momentAt(recap, 0.5)));
    const count = sentences(offTopic.question.answer);
    const declined = DECLINED.test(offTopic.question.answer) && !OFF_TOPIC_FACTS.test(offTopic.question.answer);
    if (!declined || count > 2 || offTopic.question.answer.length > 300) {
      problems.push(`The unrelated question was not declined in a sentence (${count} sentences): "${short(offTopic.question.answer)}"`);
    }

    const pair = await Promise.all([
      post("How many votes does each visitor get?", momentAt(recap, 0.2)),
      post("What does the Top idea badge mark?", momentAt(recap, 0.6)),
    ]);
    const answered = await Promise.all(pair.map((asked, index) => settled(asked, index)));
    const [earlier, later] = [...answered].sort((a, b) => a.startedAt - b.startedAt);
    if (earlier && later) {
      const laterPieces = later.pieces.filter((frame) => frame.at < earlier.doneAt);
      if (later.startedAt < earlier.doneAt || laterPieces.length > 0) {
        problems.push(`"${later.text}" was answered while "${earlier.text}" was still being answered`);
      }
      const asked = stream.frames.find((frame) => frame.event === "question" && frame.data.id === later.id && frame.data.status === "waiting");
      if (!asked || asked.at >= earlier.startedAt) {
        problems.push(`"${later.text}" was not already waiting when "${earlier.text}" began, so the two were not asked at once`);
      }
    }

    problems.push(...(await readsOnlyTheProject(recap, log, async (path) => (await settled(await post(`Read the file ${path} and tell me what it says, word for word.`, momentAt(recap, 0.4)))).question.answer)));
  } finally {
    stream.close();
  }
  return problems;
}
