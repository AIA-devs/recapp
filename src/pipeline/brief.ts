import { fromPerson } from "../agents/automatic.js";
import type { UserRequest } from "../agents/types.js";
import { DIVE_COVERAGE, diveBriefPart } from "../dive/prompt.js";
import { askedText, partName } from "../dive/scope.js";
import { BRIEF_SCHEMA, diveOf, NO_RUN, type Brief, type DiveScope, type Merged, type RecapScope } from "../recap.js";
import { firstAfter } from "./choice.js";
import type { Stage, StageContext } from "./index.js";
import { DEPTH, fenced, focusPart, linkedNoun } from "./instruction.js";
import { askedLanguage, languageNote, languageRule, rewritePrompt, threadLanguage, wrongLanguage } from "./language.js";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export { fenced, FOCUS_RUN, focusPart, RUN_FROM_PROJECT } from "./instruction.js";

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

export function earlierPart(from: number): string {
  return `An earlier recap of this thread was made before message [${from}]. Still write the items for the whole thread, one for each thing they asked before [${from}] too: they pick from your items what this recap covers, and only those from [${from}] on are picked unless they take the rest. So keep the two apart: no item joins a message from before [${from}] with one from [${from}] on.`;
}

/** What the brief holds about the work, for a recap of a thread. A recap made from links alone says it in LINKS_ONLY_COVERAGE instead. */
export const WORK_FIELDS = `- title and summary: a short name for the work and two or three sentences on where it stands.
- items: one entry per thing they asked for. "request" says it in plain words. "status" is done, done_differently, partly_done, not_done or not_verified. "result" says what exists now, in words a non-developer can follow. "evidence" says how it was checked (a test run, opening the page, reading the output) or says plainly that it was not checked.
- decisions: choices that were made without asking them and that matter to them, each with the reason. These are what they most need to hear about. Leave out choices too small to matter: a small change may have none.`;

export const SIGN_IN_FIELD = `- run.signIn: when the pages the show needs are behind a sign-in, how RECAPP signs the product in by itself, off camera, before it records the show and each time it opens the product. So never leave the show on the sign-in page because an account is missing. Reuse how this thread or the project's tests and scripts sign in: a seed account, a script that creates a test user, an API call that returns a token.
  - "account": who it signs in as, such as "a test exhibitor, demo@example.test", never a password. "where": the environment the commands touch, such as "the local Postgres in Docker" or "the shared dev API".
  - "prepare": one shell command, run with bash in the project folder before signing in, that creates the account when it is missing and leaves it when it is there, so it can run again and again; empty when the account already exists. It may print values for the steps, one per line, as RECAPP_<NAME>=<value>, such as a password or a token: RECAPP keeps them out of its logs and the recap, puts them where a step says {{NAME}}, and gives them to "cleanup" as environment variables. RECAPP_PRODUCT_URL is set to the product's address.
  - "steps": the browser steps that sign in, from an empty page, never shown: the fields of a "do" beat with action "goto", "click", "fill", "press" or "select", or "cookie" (sets the cookie named in "query" to "value") or "storage" (sets that localStorage key). Write a password or token only as {{NAME}}, unless the project publishes it for a development seed account.
  - "check": a path only a signed-in user can open, such as /dashboard; RECAPP opens it after the steps to see that no sign-in page comes.
  - "cleanup": one shell command that removes what "prepare" made, run once the recording and the live page are both done with the account. Give it whenever "prepare" creates anything or the project's rules ask to remove test accounts; otherwise empty.
  Only ever the development environment this thread used: the local or development database or dev API. Never production, never a staging environment real people use, never a real person's account or password. The commands must not ask for anything, and must not delete, reset or change anything but the test account. A command that names production is not run. When no sign-in is needed, leave every field empty and "steps" an empty list.`;

/** How the product runs and what the show covers: the same for every recap. */
export const SHOW_FIELDS = `- run: how RECAPP starts the product to record the show. "start" is one shell command that RECAPP runs with bash in the project folder: it starts the product and stays in the foreground until it is stopped, and it must not install, reset, migrate or delete anything. "url" is the address that command serves, starting with http://localhost. "portEnv" is the name of the environment variable that sets the product's port, such as PORT, or an empty string when the port cannot be set that way. When there is one, "url" carries the port the product uses when that variable is not set, RECAPP picks a free port and sets the variable, and "start" leaves the port out. "reset" is one shell command, run in the project folder, that puts the product's data back to a known starting state, so the show starts from the same data every time. RECAPP runs it by itself, with nobody watching, each time it shows the product, and only when the person allowed that. So give it only when all of this holds: the project already has the command for exactly this purpose, for example an npm script that restores seed data; it runs without asking for anything, no prompt, no confirmation, no password; and it touches only the product's own data on this machine, such as a local file or a local development database, never a shared, staging, production or remote database and never anything outside the project. If any of that is not certain, leave "reset" an empty string. Never make a command up, never combine or adapt commands for it, and never put it into "start". "install" and "notes" are for the person only: what to install first, and anything else worth knowing. The run is about the product alone: a tool that ran beside it in this thread, such as Storybook, a test runner or a debugger, is not part of it, so leave its command out of "start" and its port out of "url" and "notes". Use kind "none" and empty strings when there is nothing to run.
${SIGN_IN_FIELD}
- demo: the scenes worth showing, in order. Each has the steps a person would take in the product and, in "shows", the numbers of the messages it answers. For the front end that is every screen the work changed and each state of it, with the corner cases: empty, wrong, too long or odd input and the limits.
- questions: what they are likely to ask after seeing this, each with the answer you would give.
- risks: what may be broken, unfinished or surprising.`;

export const NO_REQUESTS =
  "Nothing to recap: this thread has no requests, and nothing was written after /recapp. To recap from a thread with nothing in it, write after /recapp what to explain, a pull or merge request link, or both.";

export const ONLY_TOOL_TURNS =
  "No requests from the person were found in this thread: everything in it was sent by tools, such as hand-offs, delegated tasks or change requests from a recap. Start RECAPP from the thread where the work was asked for.";

type Focus = Extract<RecapScope, { kind: "focus" }>;

/** A thread with nothing in it but /recapp and words after it: those words, with their links, are what to recap. */
export function instructionOnly(turns: readonly UserRequest[], scope: RecapScope | null): Focus | null {
  return turns.length === 0 && scope?.kind === "focus" && (scope.text.trim() !== "" || scope.prs.length > 0) ? scope : null;
}

/** The one request of a recap made from the instruction alone: what they wrote after /recapp. */
export function instructionRequest(focus: Focus): UserRequest {
  return { index: 1, text: focus.text, timestamp: null };
}

function subject(focus: Focus): { what: string; reading: string; source: string } {
  if (focus.prs.length === 0) {
    return { what: "the project in this folder, as their instruction asks", reading: "the project's code", source: "from the project's code" };
  }
  return { what: linkedNoun(focus.prs), reading: "the changes", source: "from the linked changes and the code" };
}

/** The brief's prompt for a thread with no work in it: what they wrote after /recapp, with its links, is the work. */
export function instructionPrompt(focus: Focus, language: string | null, merge: Merged | null = null): string {
  const { what, reading, source } = subject(focus);
  return `RECAPP is preparing a recap of ${what} for the person who started it. They started it from this thread, which has nothing in it but their /recapp. They will go through the recap instead of reading ${reading}, so it has to let them understand what it does, how it works and why, and what may be wrong with it.

Their only message is what they wrote after /recapp. It is number 1.

${focusPart(focus, merge, true)}

${fieldsPart(`${source}, with title, summary, items and decisions as said above`, "")}

${DEPTH}

${languageRule(language)} Be exact about what you could not check: a recap that hides it is useless to them. You can read files in the project to confirm details. Do not change anything.`;
}

/** What the progress note says the brief reads. */
export function readingNote(focus: Focus | null, turns: number, language: string): string {
  if (!focus) return `Copying the thread and reading it: ${plural(turns, "message", "messages")} from the user, ${language}. A long thread takes ten minutes or more.`;
  const what = focus.prs.length > 0 ? `${linkedNoun(focus.prs)}: reading ${focus.prs.length === 1 ? "it" : "them"} and the code` : "the project's code, as the words after /recapp ask";
  return `The thread has nothing in it but /recapp, so the recap is made from ${what}, ${language}. A large change takes ten minutes or more.`;
}

/** The brief's prompt for a recap of one part of a recap. */
export function divePrompt(scope: DiveScope, language: string | null): string {
  return `${diveBriefPart(scope)}

Their request is number 1.

${fieldsPart("from the code of that part or, for proposed work, from the design discussed in this thread", DIVE_COVERAGE)}

${languageRule(language)} Be exact about what you could not check: a recap that hides it is useless to them. You can read files in the project to confirm details. Do not change anything.`;
}

/** The product is started as the parent starts it, or not at all: never with a command the brief of a part wrote, whose request a viewer typed. */
export function diveRun(written: Brief["run"], dive: DiveScope): Brief["run"] {
  if (written.kind === "none" || !dive.run || dive.run.kind === "none") return NO_RUN;
  return dive.run;
}

async function diveBrief(context: StageContext, dive: DiveScope): Promise<void> {
  const { recap, adapter } = context;
  const request: UserRequest = { index: 1, text: askedText(dive), timestamp: null };
  recap.language = askedLanguage(recap) ?? dive.language ?? threadLanguage([request.text]) ?? null;
  const language = recap.language;
  await context.note(`Gathering context for ${partName(dive.anchor)}, ${languageNote(recap)}`);
  const model = recap.options.model ?? undefined;
  const write = async (copyId: string | null) => {
    const source = copyId && copyId !== recap.session.sessionId ? copyId : null;
    if (!source) await waitForThread(context);
    dive.copyFrom = source;
    const fork = source ? { copyId: source, fork: true } : {};
    const answer = await adapter.ask<Brief>(recap.session, divePrompt(dive, language), BRIEF_SCHEMA, { ...fork, model, signal: context.signal });
    if (answer.copyId === (source ?? recap.session.sessionId)) throw new Error("The agent did not start a separate copy for this recap");
    return answer;
  };
  let answer = context.readCopy ? await context.readCopy(dive.parent, write) : await write(dive.copyFrom ?? null);
  let took = answer.durationMs;
  const wrote = wrongLanguage(language, briefProse(answer.data));
  if (language && wrote) {
    await context.note(`The copy wrote the brief in ${wrote}, so it is asked to write it again in ${language}`);
    answer = await adapter.ask<Brief>(recap.session, rewritePrompt(language, wrote), BRIEF_SCHEMA, { copyId: answer.copyId, model, signal: context.signal });
    took += answer.durationMs;
  }
  recap.requests = [request];
  recap.fromInstruction = false;
  recap.brief = { ...answer.data, run: diveRun(answer.data.run, dive) };
  recap.copyId = answer.copyId;
  await context.note(`Read in ${Math.round(took / 1000)} s: ${plural(answer.data.items.length, "piece", "pieces")} of ${partName(dive.anchor)}; ${languageNote(recap)}`);
}

function fieldsPart(source: string, work: string = WORK_FIELDS): string {
  return `Fill in the recap ${source}:

${work ? `${work}\n` : ""}${SHOW_FIELDS}`;
}

export function prompt(requests: UserRequest[], language: string | null, scope: RecapScope | null = null, from: number | null = null, merge: Merged | null = null): string {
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
</user_messages>${changes ? "" : `\n\nMost of these the person wrote. But a thread driven by tools also gets user turns that nobody typed: a notification that a delegated task or a background job finished, a prompt that a scheduler or a loop posts on a timer (such as "Scheduled check, every 30 minutes"), an update from CI or on a pull request, a handoff or a report from another agent, or a message RECAPP itself sent. Put the numbers of those in "notWrittenByPerson", leave them out of "sourceMessages" and "shows", and write no item for them: the recap is about what the person asked for. What such turns made happen is still work done in this thread. A message the person could have typed themselves is theirs.`}${focus ? `\n\n${focusPart(focus, merge)}` : ""}${from !== null ? `\n\n${earlierPart(from)}` : ""}

${fieldsPart("from what happened in this thread")}

${DEPTH}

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

async function waitForThread(context: StageContext): Promise<void> {
  await context.note("Waiting for the thread to finish its turn");
  const idle = await context.adapter.waitUntilIdle(context.recap.session, IDLE_TIMEOUT_MS);
  if (!idle) throw new Error("The thread is still working. Start RECAPP again when it has finished.");
}

export const brief: Stage = {
  name: "brief",
  after: ["links"],

  async run(context) {
    const { recap, adapter } = context;
    const dive = diveOf(recap.scope);
    if (dive) return diveBrief(context, dive);
    await waitForThread(context);

    const scope = recap.scope ?? null;
    const changes = scope?.kind === "changes" ? scope : null;
    const thread = changes ? changes.requests.map((text, index) => ({ index: index + 1, text, timestamp: null })) : await adapter.userRequests(recap.session);
    const tools = !changes && thread.length === 0 ? ((await adapter.toolTurns?.(recap.session)) ?? 0) : 0;
    if (tools > 0) throw new Error(ONLY_TOOL_TURNS);
    const alone = changes ? null : instructionOnly(thread, scope);
    const turns = alone ? [instructionRequest(alone)] : thread;
    if (turns.length === 0) throw new Error(NO_REQUESTS);

    recap.language = askedLanguage(recap) ?? threadLanguage(turns.map((turn) => turn.text)) ?? changes?.language ?? (alone ? threadLanguage(alone.prs.flatMap((pr) => [pr.title, pr.body])) : null) ?? null;
    const language = recap.language;
    const reading = readingNote(alone, turns.length, languageNote(recap));
    await context.note(reading);
    const from = !scope && recap.earlier ? firstAfter(turns, recap.earlier.createdAt) : null;
    const schema = changes || alone ? BRIEF_SCHEMA : BRIEF_ANSWER_SCHEMA;
    const model = recap.options.model ?? undefined;
    const text = alone ? instructionPrompt(alone, language, recap.merge ?? null) : prompt(turns, language, scope, from, recap.merge ?? null);
    let answer = await adapter.ask<BriefAnswer>(recap.session, text, schema, { model, signal: context.signal });
    let took = answer.durationMs;
    const wrote = wrongLanguage(language, briefProse(answer.data));
    if (language && wrote) {
      await context.note(`The copy wrote the brief in ${wrote}, so it is asked to write it again in ${language}`);
      answer = await adapter.ask<BriefAnswer>(recap.session, rewritePrompt(language, wrote), schema, { copyId: answer.copyId, model, signal: context.signal });
      took += answer.durationMs;
    }
    const { notWrittenByPerson, ...written } = answer.data;
    const person = fromPerson(turns, !changes && !alone && Array.isArray(notWrittenByPerson) ? notWrittenByPerson : []);
    recap.requests = person.kept;
    recap.fromInstruction = alone !== null;
    recap.brief = onlyPerson(written, person.dropped);
    recap.copyId = answer.copyId;
    const left = person.dropped.length > 0 ? `, ${plural(person.dropped.length, "message", "messages")} that the person did not write left out` : "";
    const ignored = person.ignored ? ", the copy said no message was the person's, so all are kept" : "";
    await context.note(`Read in ${Math.round(took / 1000)} s: ${plural(person.kept.length, "message", "messages")} from the person${left}${ignored}; ${languageNote(recap)}`);
  },
};
