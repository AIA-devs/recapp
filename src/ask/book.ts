import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Moment, Question } from "./types.js";

export const QUESTIONS_FILE = "questions.json";
export const RESTARTED = "RECAPP was restarted before this answer finished";

export interface Running {
  pid: number;
  copyId: string;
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
  movedAside: string | null;
  survivor: Running | null;
}

function emptySession(): AskSession {
  return { copyId: null, outlined: false, running: null };
}

function parse(raw: string): Stored | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (Array.isArray(parsed)) return { session: emptySession(), questions: parsed as Question[] };
  if (typeof parsed !== "object" || parsed === null) return null;
  const stored = parsed as Partial<Stored>;
  if (!Array.isArray(stored.questions)) return null;
  const session = typeof stored.session === "object" && stored.session !== null ? stored.session : emptySession();
  return {
    session: {
      copyId: typeof session.copyId === "string" ? session.copyId : null,
      outlined: session.outlined === true,
      running: session.running && Number.isInteger(session.running.pid) && typeof session.running.copyId === "string" ? session.running : null,
    },
    questions: stored.questions,
  };
}

export class QuestionBook {
  private chain: Promise<void> = Promise.resolve();

  private constructor(
    private readonly dir: string,
    private readonly questions: Question[],
    readonly session: AskSession,
  ) {}

  static async open(dir: string, now: Date = new Date()): Promise<Opened> {
    const path = join(dir, QUESTIONS_FILE);
    const raw = await readFile(path, "utf8").catch(() => null);
    let stored = raw === null ? { session: emptySession(), questions: [] } : parse(raw);
    let movedAside: string | null = null;
    if (!stored) {
      movedAside = `${path}.unreadable-${now.toISOString().replace(/[:.]/g, "-")}`;
      await rename(path, movedAside);
      stored = { session: emptySession(), questions: [] };
    }
    let changed = false;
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
    const book = new QuestionBook(dir, stored.questions, stored.session);
    if (changed) await book.save();
    return { book, movedAside, survivor };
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
