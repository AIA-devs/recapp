import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleRecap } from "../ask/testing.js";
import { languageCode, looksEnglish, recapLanguage } from "./language.js";

test("the name of a language becomes its code", () => {
  assert.equal(languageCode("English"), "en");
  assert.equal(languageCode(" russian "), "ru");
  assert.equal(languageCode("English (US)"), "en");
  assert.equal(languageCode("de"), "de");
  assert.equal(languageCode("Klingon"), null);
  assert.equal(languageCode(null), null);
  assert.equal(languageCode(""), null);
});

test("a recap with no language asked for is English when its show reads as English", () => {
  const recap = sampleRecap();
  assert.equal(recap.options.language, null);
  assert.equal(recapLanguage(recap), "en");
  assert.equal(recapLanguage({ ...recap, brief: null, presentation: null }), null);
  assert.equal(looksEnglish("Each visitor has three votes, one per idea, and the board is sorted by the number of votes that an idea has."), true);
  assert.equal(looksEnglish("Каждый посетитель получает три голоса, по одному на идею, и доска отсортирована."), false);
  assert.equal(looksEnglish("Jeder Besucher hat drei Stimmen, eine pro Idee, und die Liste wird nach Stimmen sortiert, wie man hier sieht."), false);
  assert.equal(looksEnglish("Yes."), false);
});

test("a language that was asked for wins, and an unknown one gives none", () => {
  const recap = sampleRecap();
  recap.options.language = "Russian";
  assert.equal(recapLanguage(recap), "ru");
  recap.options.language = "Klingon";
  assert.equal(recapLanguage(recap), null);
});

test("the language the recap was decided to be in is the one transcription and narration are told", () => {
  const recap = { ...sampleRecap(), language: "Russian" };
  assert.equal(recapLanguage(recap), "ru");
  assert.equal(recapLanguage({ ...recap, options: { ...recap.options, language: "German" } }), "de");
  assert.equal(languageCode("Vietnamese"), "vi");
});
