import type { Question } from "../ask/types.js";
import { isOpen } from "./conversation.js";

export class ActingFollower {
  private seen = new Map<string, number>();
  private readonly pulled = new Set<string>();
  private readonly declined = new Set<string>();

  update(questions: readonly Question[], asked: ReadonlySet<string>): boolean {
    let pull = false;
    for (const question of questions) {
      const count = question.actions.length;
      const before = this.seen.get(question.id);
      if (before !== undefined && count > before && asked.has(question.id) && !this.declined.has(question.id)) {
        pull = true;
        this.pulled.add(question.id);
      }
      this.seen.set(question.id, count);
    }
    return pull;
  }

  left(questions: readonly Question[]): void {
    for (const question of questions) {
      if (this.pulled.has(question.id) && isOpen(question)) this.declined.add(question.id);
    }
  }
}
