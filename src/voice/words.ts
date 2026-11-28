import type { SpokenWord } from "./types.js";

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export function wordsFromAlignment(alignment: Alignment | null | undefined): SpokenWord[] {
  if (!alignment || !Array.isArray(alignment.characters)) return [];
  const words: SpokenWord[] = [];
  let text = "";
  let startMs = 0;
  let endMs = 0;
  const close = () => {
    if (text !== "") words.push({ text, startMs, endMs });
    text = "";
  };
  alignment.characters.forEach((character, index) => {
    if (/^\s$/u.test(character) || character === "") {
      close();
      return;
    }
    const start = Math.round((alignment.character_start_times_seconds[index] ?? 0) * 1000);
    const end = Math.round((alignment.character_end_times_seconds[index] ?? 0) * 1000);
    if (text === "") startMs = start;
    text += character;
    endMs = Math.max(endMs, end, start);
  });
  close();
  return words;
}

export function evenWords(text: string, durationMs: number): SpokenWord[] {
  const parts = text.split(/\s+/u).filter((part) => part !== "");
  if (parts.length === 0) return [];
  const each = durationMs / parts.length;
  return parts.map((part, index) => ({ text: part, startMs: Math.round(index * each), endMs: Math.round((index + 1) * each) }));
}
