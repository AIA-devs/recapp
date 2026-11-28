export const PROMPT_MARK = "[RECAPP] This message was sent by RECAPP, not typed by the person.";

export function markPrompt(prompt: string): string {
  return isMarked(prompt) ? prompt : `${PROMPT_MARK}\n\n${prompt}`;
}

export function isMarked(text: string): boolean {
  return text.trimStart().startsWith(PROMPT_MARK);
}
