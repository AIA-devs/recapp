import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Moment, Question } from "./types.js";

export const QUESTIONS_FILE = "questions.json";
export const RESTARTED = "RECAPP was restarted before this answer finished";

export class QuestionBook {
  private chain: Promise<void> = Promise.resolve();

  private constructor(
    private readonly dir: string,
    private readonly questions: Question[],
  ) {}

  static async open(dir: string): Promise<{ book: QuestionBook; recovered: boolean }> {
    const raw = await readFile(join(dir, QUESTIONS_FILE), "utf8").catch(() => null);
    let questions: Question[] = [];
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) questions = parsed as Question[];
      } catch {
        questions = [];
      }
    }
    let recovered = false;
    for (const question of questions) {
      if (question.status !== "answering") continue;
      question.status = "failed";
      question.error = RESTARTED;
      recovered = true;
    }
    const book = new QuestionBook(dir, questions);
    if (recovered) await book.save();
    return { book, recovered };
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
    const snapshot = JSON.stringify(this.questions, null, 2);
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
