const NOISE: readonly RegExp[] = [
  /```[\s\S]*?(?:```|$)/g,
  /`[^`\n]*`/g,
  /<([a-z][\w]*[-_][\w-]*)\b[^>]*>[\s\S]*?<\/\1>/gi,
  /\b[a-z][\w+.-]*:\/\/\S+/gi,
  /\S+@\S+\.\S+/g,
  /\S*[/\\]\S*/g,
  /\b[\w-]+\.[a-z][a-z0-9]{0,4}\b/gi,
];

const TOKEN = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}\p{sc=Lao}\p{sc=Khmer}\p{sc=Myanmar}]|[\p{L}\p{M}][\p{L}\p{M}'’]*/gu;

const SCRIPTS: readonly [RegExp, string][] = [
  [/^\p{sc=Latin}/u, "latin"],
  [/^\p{sc=Cyrillic}/u, "cyrillic"],
  [/^[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u, "cjk"],
  [/^\p{sc=Hangul}/u, "Korean"],
  [/^\p{sc=Arabic}/u, "arabic"],
  [/^\p{sc=Hebrew}/u, "Hebrew"],
  [/^\p{sc=Greek}/u, "Greek"],
  [/^\p{sc=Devanagari}/u, "Hindi"],
  [/^\p{sc=Bengali}/u, "Bengali"],
  [/^\p{sc=Tamil}/u, "Tamil"],
  [/^\p{sc=Thai}/u, "Thai"],
  [/^\p{sc=Georgian}/u, "Georgian"],
  [/^\p{sc=Armenian}/u, "Armenian"],
];

function words(list: string): Set<string> {
  return new Set(list.split(" "));
}

const LATIN: readonly { language: string; words: Set<string>; letters: RegExp | null }[] = [
  {
    language: "English",
    words: words(
      "the and of to that this it it's for with on are you your be not have has we our can should would what when how why but if my at were from or by please make just add does there they them i'm don't let's also need want all into out about after before then than only any some more now",
    ),
    letters: null,
  },
  {
    language: "German",
    words: words("der die das und ist nicht ich wir sie ein eine einen mit auf für den dem auch bitte wie was aber oder noch dass sich mir kann soll wenn im von bei nur jetzt schon sind wird hier zu"),
    letters: /[ßü]/,
  },
  {
    language: "French",
    words: words("le les et est une des pour pas qui dans sur avec je nous vous cette mais ou au aux plus ne faire merci c'est j'ai sont ça très aussi être"),
    letters: /[œêù]/,
  },
  {
    language: "Spanish",
    words: words("el los las y es una por para con del al lo como pero más esto está hay también muy quiero puedes gracias sí"),
    letters: /[ñ¿¡]/,
  },
  {
    language: "Portuguese",
    words: words("os um uma do da dos das em não com mais isso isto você também obrigado pode quero é são está para por como mas ao aos nas nos já muito fazer"),
    letters: /[ãõ]/,
  },
  {
    language: "Italian",
    words: words("il gli di del della che non per con su ma anche questo questa sono ho puoi grazie più come nel alla è una perché fare molto essere cosa ci"),
    letters: /[ìò]/,
  },
  {
    language: "Dutch",
    words: words("het een en is van dat niet ik je we met op voor maar ook wat als er zijn naar kan moet dit deze graag wordt nog hoe waarom bij"),
    letters: /ĳ/,
  },
  {
    language: "Polish",
    words: words("się nie że jest jak ale co czy po tak mi dla proszę ten ta tym oraz może już jestem są był żeby bo tylko też przez"),
    letters: /[ąćęłńśźż]/,
  },
  {
    language: "Czech",
    words: words("je že ne jak ale pro co jsem jsou prosím také tak by být už když nebo který která které ve za"),
    letters: /[ěřů]/,
  },
  {
    language: "Swedish",
    words: words("och att det som är på av för med inte jag vi har till om kan ska men också tack ett hur varför här nu"),
    letters: /å/,
  },
  {
    language: "Turkish",
    words: words("ve bir bu için ile ne çok ama gibi daha olarak var yok mi ben sen biz lütfen şu değil nasıl neden şimdi"),
    letters: /[ğış]/,
  },
  {
    language: "Indonesian",
    words: words("dan yang ini itu untuk dengan tidak di ke dari ada saya bisa akan juga sudah apa"),
    letters: null,
  },
  {
    language: "Vietnamese",
    words: words("và của là có không cho được này các một những với để trong"),
    letters: /[ơưăđ]/,
  },
];

const RUSSIAN = words(
  "что это как так все всё ещё еще уже только если чтобы или нужно надо можно сделай давай пожалуйста тоже где когда почему потому сейчас здесь вот был была было будет есть мне меня тебя нас его её она они мы вы он",
);
const BULGARIAN = words("е са съм че ще това като във със тя ние вие ли");

function cyrillic(tokens: readonly string[]): string | null {
  const text = tokens.join(" ");
  if (/[әғқңөұүһҗ]/.test(text)) return null;
  if (/ў/.test(text)) return "Belarusian";
  if (/[іїєґ]/.test(text) && !/[ыэё]/.test(text)) return "Ukrainian";
  if (/[ђћџљњј]/.test(text)) return "Serbian";
  const russian = tokens.filter((token) => RUSSIAN.has(token)).length;
  const bulgarian = tokens.filter((token) => BULGARIAN.has(token)).length;
  if (!/[ыэё]/.test(text) && bulgarian > russian) return "Bulgarian";
  return "Russian";
}

function arabic(tokens: readonly string[]): string {
  const text = tokens.join(" ");
  if (/[ٹڈڑںے]/.test(text)) return "Urdu";
  if (/[پچژگ]/.test(text)) return "Persian";
  return "Arabic";
}

function latin(tokens: readonly string[]): string | null {
  const scores = LATIN.map((candidate) => ({
    language: candidate.language,
    score: tokens.filter((token) => candidate.words.has(token) || (candidate.letters !== null && candidate.letters.test(token))).length,
  })).sort((a, b) => b.score - a.score);
  const [top, next] = scores;
  if (!top || top.score < 2) return null;
  return top.score >= 2 * (next?.score ?? 0) ? top.language : null;
}

function scriptOf(token: string): string | null {
  return SCRIPTS.find(([pattern]) => pattern.test(token))?.[1] ?? null;
}

function scriptLanguage(script: string, tokens: readonly string[]): string | null {
  if (script === "cyrillic") return cyrillic(tokens);
  if (script === "arabic") return arabic(tokens);
  if (script === "cjk") return tokens.some((token) => /[\p{sc=Hiragana}\p{sc=Katakana}]/u.test(token)) ? "Japanese" : "Chinese";
  return script;
}

function readable(text: string): string {
  return NOISE.reduce((rest, pattern) => rest.replace(pattern, " "), text);
}

interface Detected {
  language: string;
  words: number;
}

function detectLanguage(text: string): Detected | null {
  const tokens = (readable(text).toLowerCase().match(TOKEN) ?? []).map((token) => token.replace(/’/g, "'"));
  const groups = new Map<string, string[]>();
  for (const token of tokens) {
    const script = scriptOf(token);
    if (script === null) continue;
    const group = groups.get(script);
    if (group) group.push(token);
    else groups.set(script, [token]);
  }
  const [script, others] = [...groups.entries()].filter(([name]) => name !== "latin").sort((a, b) => b[1].length - a[1].length)[0] ?? ["", []];
  const other = script === "" ? null : scriptLanguage(script, others);
  const share = others.length / Math.max(tokens.length, 1);
  const found = other !== null && share >= 0.5 ? other : (latin(groups.get("latin") ?? []) ?? (other !== null && share >= 0.2 ? other : null));
  return found === null ? null : { language: found, words: tokens.length };
}

export function writtenLanguage(text: string): string | null {
  return detectLanguage(text)?.language ?? null;
}

export function threadLanguage(texts: readonly string[]): string | null {
  const tally = new Map<string, { messages: number; words: number; last: number }>();
  texts.forEach((text, index) => {
    const found = detectLanguage(text);
    if (!found) return;
    const counted = tally.get(found.language) ?? { messages: 0, words: 0, last: -1 };
    tally.set(found.language, { messages: counted.messages + 1, words: counted.words + found.words, last: index });
  });
  const [best] = [...tally.entries()].sort(([, a], [, b]) => b.messages - a.messages || b.words - a.words || b.last - a.last);
  return best?.[0] ?? null;
}

export const LANGUAGE_CODES: Readonly<Record<string, string>> = {
  english: "en",
  russian: "ru",
  ukrainian: "uk",
  belarusian: "be",
  bulgarian: "bg",
  serbian: "sr",
  chinese: "zh",
  japanese: "ja",
  korean: "ko",
  arabic: "ar",
  persian: "fa",
  urdu: "ur",
  hebrew: "he",
  greek: "el",
  hindi: "hi",
  bengali: "bn",
  tamil: "ta",
  thai: "th",
  georgian: "ka",
  armenian: "hy",
  german: "de",
  french: "fr",
  spanish: "es",
  portuguese: "pt",
  italian: "it",
  dutch: "nl",
  polish: "pl",
  czech: "cs",
  swedish: "sv",
  turkish: "tr",
  indonesian: "id",
  vietnamese: "vi",
};

function codeOf(name: string): string | null {
  const wanted = name.trim().toLowerCase();
  const code = /^([a-z]{2})(?:[-_][a-z0-9]+)?$/.exec(wanted)?.[1];
  return code ?? LANGUAGE_CODES[wanted] ?? LANGUAGE_CODES[wanted.split(/[\s(,]/)[0] ?? ""] ?? null;
}

export interface LanguageHolder {
  options: { language: string | null };
  language?: string | null;
}

export function askedLanguage(recap: Pick<LanguageHolder, "options">): string | null {
  return recap.options.language?.trim() || null;
}

export function languageOf(recap: LanguageHolder): string | null {
  return askedLanguage(recap) ?? recap.language ?? null;
}

export function languageNote(recap: LanguageHolder): string {
  const asked = askedLanguage(recap);
  if (asked) return `the recap is in ${asked}, as asked`;
  if (recap.language) return `the recap is in ${recap.language}, the language of their messages`;
  return "the language of their messages could not be told, so the copy goes by what it reads";
}

export const CHECKED_WORDS = 8;

export function wrongLanguage(language: string | null, texts: readonly string[]): string | null {
  const wanted = language === null ? null : codeOf(language);
  if (wanted === null) return null;
  const wrote = detectLanguage(texts.join("\n\n"));
  return wrote !== null && wrote.words >= CHECKED_WORDS && codeOf(wrote.language) !== wanted ? wrote.language : null;
}

export function answerLanguage(question: string, recap: Partial<LanguageHolder>): string {
  const asked = writtenLanguage(question);
  if (asked) return `Answer in ${asked}, the language the question is written in.`;
  const recapIn = recap.options ? languageOf({ options: recap.options, language: recap.language }) : (recap.language ?? null);
  if (recapIn) return `Answer in ${recapIn}, the language of this recap.`;
  return "Answer in the language the question is written in.";
}

export function languageRule(language: string | null): string {
  const which = language ? `in ${language}, from the first word to the last` : "in the language the person's messages in this thread are written in";
  return `Write the prose ${which}: titles, summaries, narration, captions, questions and answers. Do this even if standing instructions, such as CLAUDE.md files, tell you to answer in another language: those instructions are about how you talk with the person in this thread, while this recap is read by the people who wrote these messages. Keep everything that has to work exactly as it is in the project, whatever language it is in there: commands, addresses, paths, code, diagram syntax, and the names of elements on screen that are used to find them, such as a button's label in "query".`;
}

export function rewritePrompt(language: string, wrote: string): string {
  return `RECAPP checked the language of your last answer: its prose is in ${wrote}, but this recap is in ${language}. Give the same answer again, with the same content in the same shape, and only the prose rewritten in ${language}. ${languageRule(language)}`;
}
