export const MAX_QUESTION_CHARS = 4000;

export interface FieldKeyPress {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  composing: boolean;
}

export type FieldKeyAction = "send" | "newline" | "type";

export function fieldKeyAction(press: FieldKeyPress): FieldKeyAction {
  if (press.key !== "Enter" || press.composing) return "type";
  if (press.shiftKey || press.altKey) return "newline";
  return "send";
}

export function questionProblem(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed === "") return "Type a question first.";
  if (trimmed.length > MAX_QUESTION_CHARS) return `A question can be at most ${MAX_QUESTION_CHARS} characters long. This one has ${trimmed.length}.`;
  return null;
}
