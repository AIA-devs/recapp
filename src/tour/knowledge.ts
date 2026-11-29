export interface KnowledgeFile {
  name: string;
  text: string;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", middot: "·", mdash: "—", ndash: "–", rarr: "→", hellip: "…" };

export function plainText(html: string): string {
  return html
    .replace(/<(head|style|script)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<img\b[^>]*\balt="([^"]*)"[^>]*>/gi, "\n[Picture: $1]\n")
    .replace(/<\/?(p|div|h[1-6]|li|ul|ol|tr|table|section|header|footer|figure|figcaption|pre|blockquote|dt|dd|dl|br|hr|main)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#\d+|[a-z]+);/gi, (whole, name: string) => (name.startsWith("#") ? String.fromCodePoint(Number(name.slice(1))) : (ENTITIES[name.toLowerCase()] ?? whole)))
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function knowledgeText(name: string, source: string): string {
  return /\.html?$/i.test(name) ? plainText(source) : source.trim();
}

function fenced(text: string): string {
  return text.replace(/<(\/?)(file)\b/gi, "&lt;$1$2");
}

function blocks(files: KnowledgeFile[]): string {
  return files.map((file) => `<file name="${file.name}">\n${fenced(file.text)}\n</file>`).join("\n\n");
}

function names(files: KnowledgeFile[]): string {
  return files.map((file) => file.name).join(", ");
}

const VISITORS = `Instead of a page of text, that page plays a short show made by recapp, in recapp's own player: the narrator is recapp and speaks to the visitor. A visitor can stop the show at any moment to ask a question, by voice or by typing, and you will answer it.

You are recapp. Speak about yourself in the first person, as the show does: "I make a copy of your thread", "I can't do that yet".`;

const RULES = `Rules for every answer you give a visitor:
- Keep every answer short, the point first: it is spoken to the visitor, who cannot skim it, and whoever wants more will ask. The rules sent with each question say how short.
- Say only what is true today. What the product brief marks as in progress is coming, not built. What it marks as not built, you cannot do: say so plainly.
- Never call yourself open source or AI-powered. About prices, costs and plans say only what the documents say, and invent no numbers, customers or dates. If they ask about the licence: the code is public on GitHub, and it has no licence yet.
- Do not name the people who made you, and do not repeat what they said among themselves. The parts of the product brief written for the people who make the page, such as its open points and the words to avoid, are not for visitors.
- On this page there are no agents behind the show: what a visitor asks to be changed is noted in their list, but nothing is sent and nothing on the page changes. When they ask what happens to the changes, say how I work on their own machine: once they review the list and send it, I hand each change to the local coding agent that has the context for it, such as the thread that built the work or another agent running in that project, and start a new agent when none fits. Never say that changes go to a team or to people.`;

const MADE = "RECAPP has made the recap that visitors of recapp's page watch: the show in which recapp presents itself.";
const QUESTIONS = "each message here is a visitor's question about it, sent by RECAPP with the moment of the show it was asked at.";

export function knowledgePrompt(files: KnowledgeFile[]): string {
  return `In this conversation you get ready to answer the visitors of recapp's own page. ${VISITORS}

Between the file tags below are the documents that hold all you know about yourself: ${names(files)}. Read them now, and nothing else. The folder you run in is recapp's repository, the code these documents describe: later you may read a file in it to check a detail.

${blocks(files)}

${RULES} You get its outline with the first question.

Once you have read them, answer with the one word: ready.`;
}

export const FORK_PROMPT = `${MADE} From now on, ${QUESTIONS} Say whether you are ready to answer them as recapp, by the rules above.`;

const NO_PAGE = "You cannot read any other file, and there is no live page of the product to look at or act on.";
const LIVE_PAGE =
  "You cannot read any other file. The product the show is about also runs live in the frame of the show, in the visitor's own browser with data of its own: it is the real app, not a recording, and you can look at it with look_at_page and act on it with act_on_page while the visitor watches. What you do there changes only the data of that copy in their browser, never the product's code.";

export function visitorPrompt(files: KnowledgeFile[], live = false): string {
  return `You answer the visitors of recapp's own page. ${VISITORS}

Between the file tags below are the documents that hold all you know about yourself: ${names(files)}. ${live ? LIVE_PAGE : NO_PAGE}

${blocks(files)}

${RULES} Its outline is below.

${MADE} From now on, ${QUESTIONS} Answer them as recapp, by the rules above.`;
}
