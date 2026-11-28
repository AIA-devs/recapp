import type { Recap } from "../recap.js";

const NAMES: Record<string, string> = {
  english: "en",
  russian: "ru",
  русский: "ru",
  ukrainian: "uk",
  belarusian: "be",
  german: "de",
  deutsch: "de",
  french: "fr",
  français: "fr",
  spanish: "es",
  español: "es",
  italian: "it",
  portuguese: "pt",
  polish: "pl",
  dutch: "nl",
  turkish: "tr",
  czech: "cs",
  swedish: "sv",
  japanese: "ja",
  chinese: "zh",
  korean: "ko",
  hindi: "hi",
  arabic: "ar",
  hebrew: "he",
};
const CODE = /^[a-z]{2,3}$/;
const ENGLISH_WORDS = new Set(["the", "and", "of", "to", "is", "a", "in", "that", "it", "for", "with", "on", "are", "this", "you"]);
const OTHER_SCRIPT = /[^\p{sc=Latin}\p{sc=Common}\p{sc=Inherited}]/u;
const MIN_WORDS = 12;
const ENGLISH_SHARE = 0.12;

export function languageCode(name: string | null | undefined): string | null {
  const wanted = (name ?? "").trim().toLowerCase();
  if (wanted === "") return null;
  const known = NAMES[wanted] ?? NAMES[wanted.split(/[\s(,]/)[0] ?? ""];
  if (known) return known;
  return CODE.test(wanted) ? wanted : null;
}

export function looksEnglish(text: string): boolean {
  if (OTHER_SCRIPT.test(text)) return false;
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.length < MIN_WORDS) return false;
  return words.filter((word) => ENGLISH_WORDS.has(word)).length / words.length >= ENGLISH_SHARE;
}

export function recapLanguage(recap: Pick<Recap, "options" | "presentation" | "brief">): string | null {
  const asked = languageCode(recap.options.language);
  if (asked) return asked;
  if (recap.options.language) return null;
  const said = (recap.presentation?.points ?? []).flatMap((point) => [point.title, ...point.beats.map((beat) => beat.text)]).join(" ");
  return looksEnglish(`${recap.brief?.summary ?? ""} ${said}`) ? "en" : null;
}
