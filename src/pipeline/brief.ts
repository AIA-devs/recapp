import { fromPerson } from "../agents/automatic.js";
import type { UserRequest } from "../agents/types.js";
import { BRIEF_SCHEMA, runPullRequest, type Brief, type PullRequest, type RecapScope } from "../recap.js";
import { firstAfter } from "./choice.js";
import type { Stage } from "./index.js";
import { askedLanguage, languageNote, languageRule, rewritePrompt, threadLanguage, wrongLanguage } from "./language.js";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const SHOWN_CHARACTERS = 300;
export const SUMMARIZED_CHARACTERS = 4000;
export const SUMMARIZED_BUDGET = 70_000;

export type BriefAnswer = Brief & { notWrittenByPerson: number[] };

export const BRIEF_ANSWER_SCHEMA = {
  ...BRIEF_SCHEMA,
  required: ["notWrittenByPerson", ...BRIEF_SCHEMA.required],
  properties: { notWrittenByPerson: { type: "array", items: { type: "integer" } }, ...BRIEF_SCHEMA.properties },
} as const;

export function beginning(text: string, limit = SHOWN_CHARACTERS): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= limit) return flat;
  const cut = flat.slice(0, limit);
  const space = cut.lastIndexOf(" ");
  const head = (space > limit * 0.6 ? cut.slice(0, space) : cut).trimEnd();
  return `${head} […${flat.length - head.length} more characters]`;
}

export function clipped(text: string, limit = SUMMARIZED_CHARACTERS): string {
  const whole = text.trim();
  return whole.length <= limit ? whole : `${whole.slice(0, limit).trimEnd()} […${whole.length - limit} more characters]`;
}

export function fenced(text: string): string {
  return text.replace(/<(\/?)(user_messages|focus|pull_request)/gi, "&lt;$1$2");
}

export function messageList(requests: UserRequest[], limit = SHOWN_CHARACTERS, budget = SUMMARIZED_BUDGET): string {
  const whole = new Set<UserRequest>();
  let left = budget;
  for (const request of [...requests].reverse()) {
    if (!request.summarized) continue;
    const size = clipped(request.text).length;
    if (size > left) break;
    whole.add(request);
    left -= size;
  }
  return requests.map((request) => `[${request.index}] ${fenced(whole.has(request) ? clipped(request.text) : beginning(request.text, limit))}`).join("\n\n");
}

export const CHANGES_SCOPE =
  "This recap covers only the changes they asked for while watching an earlier recap of this thread, which you carried out at the end of this thread after they confirmed the list. The rest of the thread was recapped before, so leave it out: the items are these change requests, and the demo shows only what they changed.";

export const FOCUS_RUN =
  'If nothing in what this recap covers can be seen in the product\'s pages, such as logic, a rule on the server, a data pipeline or an algorithm, set run "kind" to "none" with empty "start" and "url", even when the project has a web app: the show then explains it with diagrams and RECAPP does not start the product.';

function pullRequestBlock(pr: PullRequest): string {
  const files = pr.files.length > 0 ? pr.files.map((file) => `- ${file}`).join("\n") : "(gh listed no files)";
  const diff = pr.diff.trim() === "" ? "(empty)" : pr.diff;
  const cut = pr.diffCut ? "\n\nThe diff is cut off here because it is long. Read the files it does not show in the project to fill in what is missing, keeping in mind that the project folder may hold another branch." : "";
  return `<pull_request>
Link: ${pr.url}
Title: ${fenced(pr.title)}
Branch: ${fenced(pr.head)} into ${fenced(pr.base)}, at commit ${pr.headSha}

Description:
${fenced(pr.body.trim() || "(none)")}

Changed files:
${fenced(files)}

Diff:
${fenced(diff)}${cut}
</pull_request>`;
}

export const RUN_FROM_PROJECT =
  'RECAPP starts the product from the project folder as it is now, not from a pull request\'s own code, so a pull request\'s change can be seen there only if that folder already holds it. Show in the product only what can be seen there, and explain the rest with diagrams.';

export function runFromPullRequest(pr: PullRequest): string {
  return `To show the product, RECAPP starts it from a separate folder that holds the code of pull request #${pr.number}, with the project's installed dependencies linked in, so "start" and "url" are the same as for the project.`;
}

export function focusPart(scope: Extract<RecapScope, { kind: "focus" }>): string {
  const words = `<focus>\n${fenced(scope.text)}\n</focus>`;
  const [only] = scope.prs;
  if (only) {
    const several = scope.prs.length > 1;
    const which = several ? `pull requests ${scope.prs.map((pr) => `#${pr.number}`).join(", ")}` : `pull request #${only.number}`;
    const run = runPullRequest(scope);
    return `They asked for a recap of ${several ? "these pull requests" : "one pull request"}, not of the whole thread. When they started RECAPP they wrote:

${words}

It covers ${which}. Cover only what ${several ? "they change" : "it changes"}: the items are the requests from this thread that ${several ? "they carry" : "it carries"} out, the decisions and risks are those inside ${several ? "them" : "it"}, and the demo shows only what ${several ? "they" : "it"} changed. The rest of the thread is context, for why things are the way they are: leave out work that is not in ${several ? "these pull requests" : "this pull request"}, even when it was done. If ${several ? "a pull request" : "the pull request"} holds something this thread never mentions, recap it too and say that it did not come from this thread. Where their words above narrow it further, follow them. The title names ${several ? "the pull requests" : "the pull request"}.

${scope.prs.map(pullRequestBlock).join("\n\n")}

${run ? runFromPullRequest(run) : RUN_FROM_PROJECT} ${FOCUS_RUN}`;
  }
  return `They asked for a recap of only part of this thread, not of all of it. When they started RECAPP they wrote:

${words}

Cover only that part: the items, decisions, demo scenes, questions and risks are about it, and the title and summary name it. Leave the rest of the thread out, even what was done. Where their words could mean more than one thing, go by what in this thread they most likely point at. If nothing in the thread matches them, say so plainly in the summary. ${FOCUS_RUN}`;
}

export function earlierPart(from: number): string {
  return `An earlier recap of this thread was made before message [${from}]. Still write the items for the whole thread, one for each thing they asked before [${from}] too: they pick from your items what this recap covers, and only those from [${from}] on are picked unless they take the rest. So keep the two apart: no item joins a message from before [${from}] with one from [${from}] on.`;
}

export function prompt(requests: UserRequest[], language: string | null, scope: RecapScope | null = null, from: number | null = null): string {
  const focus = scope?.kind === "focus" ? scope : null;
  const changes = scope?.kind === "changes" ? scope : null;
  const opening = changes
    ? `${CHANGES_SCOPE}

Below are the change requests they confirmed, numbered. Use these numbers in "sourceMessages" and "shows" to point at what they asked.`
    : `Below are the user turns of this thread, numbered. A turn whose whole text is in this conversation above is shown only by its beginning, enough to recognise it. A turn from before this thread was last compacted is known to you only through the summary, so it is given whole, up to 4000 characters, from the newest backwards as far as 70000 characters in all allow; older turns beyond that are shown by their beginning too. Use these numbers in "sourceMessages" and "shows" to point at what they asked.`;
  const list = changes ? requests.map((request) => `[${request.index}] ${fenced(request.text)}`).join("\n\n") : messageList(requests);
  return `RECAPP is preparing a recap of this thread for the person you worked with. They started it themselves from this thread. They will go through the recap instead of reading the whole conversation, so it has to let them see what they asked for, what they got, and where the two differ.

${opening}

<user_messages>
${list}
</user_messages>${changes ? "" : `\n\nMost of these the person wrote. But a thread driven by tools also gets user turns that nobody typed: a notification that a delegated task or a background job finished, a prompt that a scheduler or a loop posts on a timer (such as "Scheduled check, every 30 minutes"), an update from CI or on a pull request, a handoff or a report from another agent, or a message RECAPP itself sent. Put the numbers of those in "notWrittenByPerson", leave them out of "sourceMessages" and "shows", and write no item for them: the recap is about what the person asked for. What such turns made happen is still work done in this thread. A message the person could have typed themselves is theirs.`}${focus ? `\n\n${focusPart(focus)}` : ""}${from !== null ? `\n\n${earlierPart(from)}` : ""}

Fill in the recap from what happened in this thread:

- title and summary: a short name for the work and two or three sentences on where it stands.
- items: one entry per thing they asked for. "request" says it in plain words. "status" is done, done_differently, partly_done, not_done or not_verified. "result" says what exists now, in words a non-developer can follow. "evidence" says how it was checked (a test run, opening the page, reading the output) or says plainly that it was not checked.
- decisions: choices that were made without asking them and that matter to them, each with the reason. These are what they most need to hear about. Leave out choices too small to matter: a small change may have none.
- run: how RECAPP starts the product to record the show. "start" is one shell command that RECAPP runs with bash in the project folder: it starts the product and stays in the foreground until it is stopped, and it must not install, reset, migrate or delete anything. "url" is the address that command serves, starting with http://localhost. "portEnv" is the name of the environment variable that sets the product's port, such as PORT, or an empty string when the port cannot be set that way. When there is one, "url" carries the port the product uses when that variable is not set, RECAPP picks a free port and sets the variable, and "start" leaves the port out. "reset" is one shell command, run in the project folder, that puts the product's data back to a known starting state, so the show starts from the same data every time. RECAPP runs it by itself, with nobody watching, each time it shows the product, and only when the person allowed that. So give it only when all of this holds: the project already has the command for exactly this purpose, for example an npm script that restores seed data; it runs without asking for anything, no prompt, no confirmation, no password; and it touches only the product's own data on this machine, such as a local file or a local development database, never a shared, staging, production or remote database and never anything outside the project. If any of that is not certain, leave "reset" an empty string. Never make a command up, never combine or adapt commands for it, and never put it into "start". "install" and "notes" are for the person only: what to install first, and anything else worth knowing. The run is about the product alone: a tool that ran beside it in this thread, such as Storybook, a test runner or a debugger, is not part of it, so leave its command out of "start" and its port out of "url" and "notes". Use kind "none" and empty strings when there is nothing to run.
- demo: the scenes worth showing, in order. Each has the steps a person would take in the product and, in "shows", the numbers of the messages it answers.
- questions: what they are likely to ask after seeing this, each with the answer you would give.
- risks: what may be broken, unfinished or surprising.

${languageRule(language)} Be exact about what was not done or not checked: a recap that hides it is useless to them. You can read files in the project to confirm details. Do not change anything.`;
}

export function briefProse(brief: Partial<Brief>): string[] {
  return [
    brief.title ?? "",
    brief.summary ?? "",
    ...(brief.items ?? []).flatMap((item) => [item.request, item.result, item.evidence]),
    ...(brief.decisions ?? []).flatMap((decision) => [decision.decision, decision.reason]),
    ...(brief.demo ?? []).flatMap((scene) => [scene.title, ...scene.steps]),
    ...(brief.questions ?? []).flatMap((question) => [question.question, question.answer]),
    ...(brief.risks ?? []),
  ];
}

export function onlyPerson(brief: Brief, dropped: readonly number[]): Brief {
  const gone = new Set(dropped);
  return {
    ...brief,
    items: brief.items
      .map((item) => ({ ...item, sourceMessages: item.sourceMessages.filter((index) => !gone.has(index)) }))
      .filter((item, index) => item.sourceMessages.length > 0 || brief.items[index]?.sourceMessages.length === 0),
    demo: brief.demo.map((scene) => ({ ...scene, shows: scene.shows.filter((index) => !gone.has(index)) })),
  };
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export const brief: Stage = {
  name: "brief",

  async run(context) {
    const { recap, adapter } = context;
    await context.note("Waiting for the thread to finish its turn");
    const idle = await adapter.waitUntilIdle(recap.session, IDLE_TIMEOUT_MS);
    if (!idle) throw new Error("The thread is still working. Start RECAPP again when it has finished.");

    const scope = recap.scope ?? null;
    const changes = scope?.kind === "changes" ? scope : null;
    const turns = changes ? changes.requests.map((text, index) => ({ index: index + 1, text, timestamp: null })) : await adapter.userRequests(recap.session);
    if (turns.length === 0) throw new Error("No requests from the user were found in this thread");

    recap.language = askedLanguage(recap) ?? threadLanguage(turns.map((turn) => turn.text)) ?? changes?.language ?? null;
    const language = recap.language;
    await context.note(`Copying the thread and reading it: ${plural(turns.length, "message", "messages")} from the user, ${languageNote(recap)}. A long thread takes ten minutes or more.`);
    const from = !scope && recap.earlier ? firstAfter(turns, recap.earlier.createdAt) : null;
    const schema = changes ? BRIEF_SCHEMA : BRIEF_ANSWER_SCHEMA;
    const model = recap.options.model ?? undefined;
    let answer = await adapter.ask<BriefAnswer>(recap.session, prompt(turns, language, scope, from), schema, { model, signal: context.signal });
    let took = answer.durationMs;
    const wrote = wrongLanguage(language, briefProse(answer.data));
    if (language && wrote) {
      await context.note(`The copy wrote the brief in ${wrote}, so it is asked to write it again in ${language}`);
      answer = await adapter.ask<BriefAnswer>(recap.session, rewritePrompt(language, wrote), schema, { copyId: answer.copyId, model, signal: context.signal });
      took += answer.durationMs;
    }
    const { notWrittenByPerson, ...written } = answer.data;
    const person = fromPerson(turns, !changes && Array.isArray(notWrittenByPerson) ? notWrittenByPerson : []);
    recap.requests = person.kept;
    recap.brief = onlyPerson(written, person.dropped);
    recap.copyId = answer.copyId;
    const left = person.dropped.length > 0 ? `, ${plural(person.dropped.length, "message", "messages")} that the person did not write left out` : "";
    const ignored = person.ignored ? ", the copy said no message was the person's, so all are kept" : "";
    await context.note(`Read in ${Math.round(took / 1000)} s: ${plural(person.kept.length, "message", "messages")} from the person${left}${ignored}; ${languageNote(recap)}`);
  },
};
