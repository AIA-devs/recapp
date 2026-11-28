import type { Question } from "../ask/types.js";

export interface ActionsSeen {
  seen: Map<string, number>;
  acted: boolean;
}

export function actionsSeen(previous: ReadonlyMap<string, number>, questions: readonly Question[], asked: ReadonlySet<string>): ActionsSeen {
  const seen = new Map(previous);
  let acted = false;
  for (const question of questions) {
    const count = question.actions.length;
    const before = previous.get(question.id);
    if (before !== undefined && count > before && asked.has(question.id)) acted = true;
    seen.set(question.id, count);
  }
  return { seen, acted };
}
