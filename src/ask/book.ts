import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Moment, Question } from "./types.js";

export const QUESTIONS_FILE = "questions.json";
export const RESTARTED = "RECAPP was restarted before this answer finished";

const STATUSES = new Set(["waiting", "answering", "done", "failed"]);

export interface Running {
  pid: number;
  copyId: string;
  owner: number | null;
}

export interface AskSession {
  copyId: string | null;
  outlined: boolean;
  running: Running | null;
}

interface Stored {
  session: AskSession;
  questions: Question[];
}

export interface Opened {
  book: QuestionBook;
  problem: string | null;
  survivor: Running | null;
}

function emptySession(): AskSession {
  return { copyId: null, outlined: false, running: null };
}

function isQuestion(value: unknown): value is Question {
  if (typeof value !== "object" || value === null) return false;
  const question = value as Partial<Question>;
  const at = question.at as Partial<Moment> | undefined;
  return (
    typeof question.id === "string" &&
    typeof question.text === "string" &&
    typeof question.askedAt === "string" &&
    typeof question.answer === "string" &&
    STATUSES.has(question.status ?? "") &&
    Array.isArray(question.actions) &&
    typeof at === "object" &&
    at !== null &&
    typeof at.time === "number" &&
    typeof at.pointIndex === "number" &&
    typeof at.beatIndex === "number"
  );
}

function runningFrom(value: unknown): Running | null {
  if (typeof value !== "object" || value === null) return null;
  const running = value as Partial<Running>;
  if (!Number.isInteger(running.pid) || typeof running.copyId !== "string") return null;
  return { pid: running.pid as number, copyId: running.copyId, owner: Number.isInteger(running.owner) ? (running.owner as number) : null };
}

export function parseStored(raw: string): { stored: Stored; complete: boolean } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const list = Array.isArray(parsed) ? parsed : typeof parsed === "object" && parsed !== null ? (parsed as { questions?: unknown }).questions : undefined;
  if (!Array.isArray(list)) return null;
  const session = !Array.isArray(parsed) && typeof (parsed as { session?: unknown }).session === "object" ? (parsed as { session: Partial<AskSession> | null }).session : null;
  const questions = list.filter(isQuestion);
  return {
    stored: {
      session: {
        copyId: typeof session?.copyId === "string" ? session.copyId : null,
        outlined: session?.outlined === true,
        running: runningFrom(session?.running),
      },
      questions,
    },
    complete: questions.length === list.length,
  };
}

export class QuestionBook {
  private chain: Promise<void> = Promise.resolve();

  private constructor(
    private readonly dir: string,
    private readonly questions: Question[],
    readonly session: AskSession,
    readonly saving: boolean,
  ) {}

  static async open(dir: string, now: Date = new Date()): Promise<Opened> {
    const path = join(dir, QUESTIONS_FILE);
    let raw: string | null = null;
    let problem: string | null = null;
    let saving = true;
    try {
      raw = await readFile(path, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        problem = `${path} could not be read (${(error as Error).message}), so questions are kept in memory only and not saved over it`;
        saving = false;
      }
    }
    let stored: Stored = { session: emptySession(), questions: [] };
    if (raw !== null) {
      const parsed = parseStored(raw);
      if (parsed) stored = parsed.stored;
      if (!parsed || !parsed.complete) {
        const aside = `${path}.unreadable-${now.toISOString().replace(/[:.]/g, "-")}`;
        try {
          await rename(path, aside);
          problem = `${path} held questions that could not be read, so it was moved to ${aside}`;
        } catch (error) {
          problem = `${path} held questions that could not be read and could not be moved aside (${(error as Error).message}), so questions are kept in memory only`;
          saving = false;
        }
      }
    }
    let changed = !saving ? false : problem !== null;
    for (const question of stored.questions) {
      if (question.status !== "answering") continue;
      question.status = "failed";
      question.error = RESTARTED;
      changed = true;
    }
    const survivor = stored.session.running;
    if (survivor) {
      stored.session.running = null;
      changed = true;
    }
    const book = new QuestionBook(dir, stored.questions, stored.session, saving);
    if (changed) await book.save();
    return { book, problem, survivor };
  }

  list(): Question[] {
    return [...this.questions];
  }

  waiting(): Question[] {
    return this.questions.filter((question) => question.status === "waiting");
  }

  get(id: string): Question | null {
    return this.questions.find((question) => question.id === id) ?? null;
  }

  add(text: string, at: Moment, now: Date = new Date()): Question {
    let id = randomBytes(6).toString("hex");
    while (this.get(id)) id = randomBytes(6).toString("hex");
    const question: Question = { id, text, at, askedAt: now.toISOString(), status: "waiting", answer: "", actions: [], error: null };
    this.questions.push(question);
    return question;
  }

  save(): Promise<void> {
    if (!this.saving) return Promise.resolve();
    const snapshot = JSON.stringify({ session: this.session, questions: this.questions } satisfies Stored, null, 2);
    const next = this.chain.then(async () => {
      await mkdir(this.dir, { recursive: true });
      const target = join(this.dir, QUESTIONS_FILE);
      const temporary = `${target}.${process.pid}.tmp`;
      await writeFile(temporary, snapshot);
      await rename(temporary, target);
    });
    this.chain = next.catch(() => {});
    return next;
  }
}
