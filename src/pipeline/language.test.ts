import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgentAdapter, AskOptions, AskResult } from "../agents/types.js";
import { sampleRecap } from "../ask/testing.js";
import type { Presentation, ShowAnswer } from "../presentation.js";
import type { Brief, Recap } from "../recap.js";
import { brief } from "./brief.js";
import { runtimeFor } from "./index.js";
import { answerLanguage, languageOf, languageRule, threadLanguage, writtenLanguage, wrongLanguage } from "./language.js";
import { script } from "./script.js";

const ENGLISH_THREAD = [
  "Hi! This is our team's idea board: people post ideas for the product and see them in a list. I'd like to add voting before we show it to the team.",
  "Looks good, thanks. Two more things. Put a \"Top idea\" badge on the idea with the most votes so it stands out.",
  "Last thing before the demo: make sure a new idea shows up with zero votes and can win the badge like any other.",
];

const RUSSIAN_BRIEF: Brief = {
  title: "Доска идей: голосование и бейдж",
  summary: "Теперь у каждого посетителя три голоса, по одному на идею, и список отсортирован по голосам. Страницу в браузере никто не открывал.",
  items: [{ request: "Голосование", sourceMessages: [1], status: "done", result: "Посетители голосуют, и это видно в списке.", evidence: "Проверено запросами к серверу." }],
  decisions: [],
  run: { kind: "none", install: "", start: "", url: "", portEnv: "", reset: "", notes: "" },
  demo: [],
  questions: [],
  risks: ["Страницу в браузере никто не открывал."],
};

test("names the language a message is written in, leaving out code, links and paths", () => {
  assert.equal(writtenLanguage(ENGLISH_THREAD[0] ?? ""), "English");
  assert.equal(writtenLanguage("Сделай кнопку Post idea зелёной вместо фиолетовой"), "Russian");
  assert.equal(writtenLanguage("поправь handleSubmit в src/components/Form.tsx и useEffect"), "Russian");
  assert.equal(writtenLanguage("Зроби кнопку зеленою замість фіолетової, будь ласка"), "Ukrainian");
  assert.equal(writtenLanguage("Mach den Knopf grün statt lila, bitte"), "German");
  assert.equal(writtenLanguage("Peux-tu rendre le bouton vert au lieu de violet, s'il te plaît ?"), "French");
  assert.equal(writtenLanguage("¿Puedes hacer el botón verde en lugar de morado? Gracias"), "Spanish");
  assert.equal(writtenLanguage("Você pode deixar o botão verde em vez de roxo? Obrigado"), "Portuguese");
  assert.equal(writtenLanguage("ボタンを紫ではなく緑にしてください"), "Japanese");
  assert.equal(writtenLanguage("请把按钮改成绿色而不是紫色"), "Chinese");
  assert.equal(writtenLanguage('Translate "Сохранить" and "Отмена" to English'), "English");
  assert.equal(writtenLanguage("Посмотри https://github.com/acme/shop/pull/31 и сделай так же"), "Russian");
  assert.equal(writtenLanguage("```js\nconst votes = new Map();\nexport default votes;\n```\nСделай так же"), "Russian");
  assert.equal(writtenLanguage("Looks good"), null);
  assert.equal(writtenLanguage("npm run reset"), null);
});

test("a thread is in the language most of the person's messages are in", () => {
  assert.equal(threadLanguage(ENGLISH_THREAD), "English");
  assert.equal(threadLanguage(["Привет, сделай голосование", "Looks good, thanks. Two more things, please", "Ещё одно: добавь бейдж", "ok"]), "Russian");
  assert.equal(threadLanguage(["ok", "Looks good", "npm test"]), null);
});

test("the recap's language is the one asked for, and otherwise the one decided from the thread", () => {
  assert.equal(languageOf({ options: { language: null }, language: "English" }), "English");
  assert.equal(languageOf({ options: { language: " Russian " }, language: "English" }), "Russian");
  assert.equal(languageOf({ options: { language: null } }), null);
  assert.match(languageRule("English"), /^Write the prose in English, from the first word to the last: titles, summaries/);
  assert.match(languageRule(null), /^Write the prose in the language the person's messages in this thread are written in:/);
});

test("finds prose written in another language than the recap's, and only then", () => {
  assert.equal(wrongLanguage("English", [RUSSIAN_BRIEF.title, RUSSIAN_BRIEF.summary]), "Russian");
  assert.equal(wrongLanguage("en", [RUSSIAN_BRIEF.summary]), "Russian");
  assert.equal(wrongLanguage("English", ["Each visitor now has three votes, one per idea, and the list is sorted by votes."]), null);
  assert.equal(wrongLanguage("Russian", [RUSSIAN_BRIEF.summary]), null);
  assert.equal(wrongLanguage("English", ["Голосование"]), null);
  assert.equal(wrongLanguage(null, [RUSSIAN_BRIEF.summary]), null);
  assert.equal(wrongLanguage("Klingon", [RUSSIAN_BRIEF.summary]), null);
});

test("an answer is in the question's language, and in the recap's when the question does not tell", () => {
  assert.equal(answerLanguage("Почему бейдж общий?", { options: { language: null }, language: "English" }), "Answer in Russian, the language the question is written in.");
  assert.equal(answerLanguage("Why is the badge shared between the tied ideas?", { options: { language: null }, language: "Russian" }), "Answer in English, the language the question is written in.");
  assert.equal(answerLanguage("Why?", { options: { language: null }, language: "English" }), "Answer in English, the language of this recap.");
  assert.equal(answerLanguage("Why?", {}), "Answer in the language the question is written in.");
});

interface Asked {
  text: string;
  options: AskOptions | undefined;
}

function copyAdapter(asked: Asked[], answers: unknown[], requests: string[] = ENGLISH_THREAD): AgentAdapter {
  return {
    name: "claude-code",
    detect: () => null,
    userRequests: async () => requests.map((text, index) => ({ index: index + 1, text, timestamp: null })),
    waitUntilIdle: async () => true,
    ask: async <T>(_session: unknown, text: string, _schema: object, options?: AskOptions): Promise<AskResult<T>> => {
      asked.push({ text, options });
      return { data: answers[Math.min(asked.length - 1, answers.length - 1)] as T, copyId: "fork-1", durationMs: 1000 };
    },
    stream: async () => {
      throw new Error("not used");
    },
  };
}

function fresh(): Recap {
  const recap = sampleRecap();
  recap.brief = null;
  recap.presentation = null;
  recap.copyId = null;
  return recap;
}

test("the brief stage decides the language from the person's messages and names it to the copy", async () => {
  const recap = fresh();
  const asked: Asked[] = [];
  const notes: string[] = [];
  const english = { ...sampleRecap().brief, notWrittenByPerson: [] };
  await brief.run({ recap, adapter: copyAdapter(asked, [english]), runtime: runtimeFor(recap, "/tmp"), note: async (text) => void notes.push(text) });
  assert.equal(recap.language, "English");
  assert.equal(asked.length, 1);
  assert.match(asked[0]?.text ?? "", /Write the prose in English, from the first word to the last: titles, summaries/);
  assert.doesNotMatch(asked[0]?.text ?? "", /in the language the person's messages in this thread are written in/);
  assert.match(notes[1] ?? "", /from the user, the recap is in English, the language of their messages\./);
  assert.match(notes.at(-1) ?? "", /; the recap is in English, the language of their messages$/);
});

test("the brief stage keeps the language asked for with --language", async () => {
  const recap = fresh();
  recap.options.language = "Russian";
  const asked: Asked[] = [];
  await brief.run({ recap, adapter: copyAdapter(asked, [{ ...RUSSIAN_BRIEF, notWrittenByPerson: [] }]), runtime: runtimeFor(recap, "/tmp"), note: async () => {} });
  assert.equal(recap.language, "Russian");
  assert.equal(asked.length, 1);
  assert.match(asked[0]?.text ?? "", /Write the prose in Russian, from the first word to the last/);
});

test("a brief written in another language than the thread's is asked for again in the thread's language", async () => {
  const recap = fresh();
  const asked: Asked[] = [];
  const notes: string[] = [];
  const english = { ...sampleRecap().brief, notWrittenByPerson: [] };
  await brief.run({ recap, adapter: copyAdapter(asked, [{ ...RUSSIAN_BRIEF, notWrittenByPerson: [] }, english]), runtime: runtimeFor(recap, "/tmp"), note: async (text) => void notes.push(text) });
  assert.equal(asked.length, 2);
  assert.match(asked[1]?.text ?? "", /^RECAPP checked the language of your last answer: its prose is in Russian, but this recap is in English\. Give the same answer again/);
  assert.equal(asked[1]?.options?.copyId, "fork-1");
  assert.equal(recap.brief?.title, "Voting on the idea board");
  assert.ok(notes.includes("The copy wrote the brief in Russian, so it is asked to write it again in English"));
  assert.match(notes.at(-1) ?? "", /^Read in 2 s:/);
});

function show(title: string, text: string): ShowAnswer {
  return { points: [{ title, relatesTo: [1], beats: [{ kind: "say", text, action: "", find: "", role: "", query: "", value: "" }], visual: { kind: "none", source: "", caption: "" } }], visuals: [] };
}

test("the show is written in the recap's language, and asked for again when it comes in another", async () => {
  const recap = sampleRecap();
  recap.presentation = null;
  recap.language = "English";
  const asked: Asked[] = [];
  const russian = show("Где всё сейчас", "У каждого посетителя три голоса, и список отсортирован по голосам. Страницу в браузере я не открывал.");
  const english = show("Where things stand", "Each visitor has three votes, and the list is sorted by votes. I did not open the page in a browser.");
  await script.run({ recap, adapter: copyAdapter(asked, [russian, english]), runtime: runtimeFor(recap, "/tmp"), note: async () => {} });
  assert.equal(asked.length, 2);
  assert.match(asked[0]?.text ?? "", /Write the prose in English, from the first word to the last/);
  assert.match(asked[1]?.text ?? "", /^RECAPP checked the language of your last answer: its prose is in Russian, but this recap is in English\./);
  assert.equal(asked[1]?.options?.copyId, "copy-session");
  assert.equal((recap.presentation as Presentation | null)?.points[0]?.title, "Where things stand");
});

test("a show in the recap's language is taken as it is", async () => {
  const recap = sampleRecap();
  recap.presentation = null;
  recap.language = "Russian";
  const asked: Asked[] = [];
  await script.run({ recap, adapter: copyAdapter(asked, [show("Где всё сейчас", "У каждого посетителя три голоса, и список отсортирован по голосам.")]), runtime: runtimeFor(recap, "/tmp"), note: async () => {} });
  assert.equal(asked.length, 1);
  assert.match(asked[0]?.text ?? "", /Write the prose in Russian/);
  assert.equal((recap.presentation as Presentation | null)?.points[0]?.title, "Где всё сейчас");
});

test("a recap of changes takes the language of their requests, and the earlier recap's when the requests do not tell", async () => {
  const recap = fresh();
  recap.scope = { kind: "changes", from: "abcd1234", requests: ["Bigger", "Green"], language: "Russian" };
  await brief.run({ recap, adapter: copyAdapter([], [RUSSIAN_BRIEF]), runtime: runtimeFor(recap, "/tmp"), note: async () => {} });
  assert.equal(recap.language, "Russian");
  const english = fresh();
  english.scope = { kind: "changes", from: "abcd1234", requests: ["Could the Post idea button be green instead of purple?"], language: "Russian" };
  await brief.run({ recap: english, adapter: copyAdapter([], [sampleRecap().brief]), runtime: runtimeFor(english, "/tmp"), note: async () => {} });
  assert.equal(english.language, "English");
});
