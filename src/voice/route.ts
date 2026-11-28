import type { Question } from "../ask/types.js";
import type { Recap } from "../recap.js";
import type { AudioFormat } from "./types.js";

export const RECORDING_PATH = /^\/api\/recaps\/([a-f0-9]{8})\/voice\/([a-f0-9]{64}\.(?:mp3|wav))$/;

export const CONTENT_TYPES: Record<AudioFormat, string> = { mp3: "audio/mpeg", wav: "audio/wav" };

export function refersTo(recap: Pick<Recap, "narration" | "bridge" | "guide">, questions: readonly Pick<Question, "speech">[], file: string): boolean {
  if (recap.narration?.clips.some((clip) => clip.file === file)) return true;
  if (recap.bridge?.lines.some((line) => line.file === file)) return true;
  if (recap.guide?.lines.some((line) => line.file === file)) return true;
  return questions.some((question) => question.speech?.some((part) => part.file === file) ?? false);
}
