import type { UserRequest } from "../agents/types.js";
import { BRIEF_SCHEMA, type Brief, type RecapScope } from "../recap.js";
import type { Stage } from "./index.js";
import { languageRule } from "./language.js";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export const CHANGES_SCOPE =
  "This recap covers only the changes they asked for while watching an earlier recap of this thread, which you carried out at the end of this thread after they confirmed the list. The rest of the thread was recapped before, so leave it out: the items are these change requests, and the demo shows only what they changed.";

export function prompt(requests: UserRequest[], language: string | null, scope: RecapScope | null = null): string {
  const fenced = (text: string) => (scope ? text.replace(/<(\/?)(user_messages)/gi, "&lt;$1$2") : text);
  const messages = requests.map((request) => `[${request.index}] ${fenced(request.text)}`).join("\n\n");
  const opening = scope
    ? `${CHANGES_SCOPE}

Below are the change requests they confirmed, numbered. Use these numbers in "sourceMessages" and "shows" to point at what they asked.`
    : `Below are the messages they wrote in this thread, numbered. Use these numbers in "sourceMessages" and "shows" to point at what they asked.`;
  return `RECAPP is preparing a recap of this thread for the person you worked with. They started it themselves from this thread. They will go through the recap instead of reading the whole conversation, so it has to let them see what they asked for, what they got, and where the two differ.

${opening}

<user_messages>
${messages}
</user_messages>

Fill in the recap from what happened in this thread:

- title and summary: a short name for the work and two or three sentences on where it stands.
- items: one entry per thing they asked for. "request" says it in plain words. "status" is done, done_differently, partly_done, not_done or not_verified. "result" says what exists now, in words a non-developer can follow. "evidence" says how it was checked (a test run, opening the page, reading the output) or says plainly that it was not checked.
- decisions: choices that were made without asking them, each with the reason. These are what they most need to hear about.
- run: how RECAPP starts the product to record the show. "start" is one shell command that RECAPP runs with bash in the project folder: it starts the product and stays in the foreground until it is stopped, and it must not install, reset, migrate or delete anything. "url" is the address that command serves, starting with http://localhost. "portEnv" is the name of the environment variable that sets the product's port, such as PORT, or an empty string when the port cannot be set that way. When there is one, "url" carries the port the product uses when that variable is not set, RECAPP picks a free port and sets the variable, and "start" leaves the port out. "reset" is one shell command, run in the project folder, that puts the product's data back to a known starting state, so the show starts from the same data every time. RECAPP runs it by itself, with nobody watching, each time it shows the product, and only when the person allowed that. So give it only when all of this holds: the project already has the command for exactly this purpose, for example an npm script that restores seed data; it runs without asking for anything, no prompt, no confirmation, no password; and it touches only the product's own data on this machine, such as a local file or a local development database, never a shared, staging, production or remote database and never anything outside the project. If any of that is not certain, leave "reset" an empty string. Never make a command up, never combine or adapt commands for it, and never put it into "start". "install" and "notes" are for the person only: what to install first, and anything else worth knowing. Use kind "none" and empty strings when there is nothing to run.
- demo: the scenes worth showing, in order. Each has the steps a person would take in the product and, in "shows", the numbers of the messages it answers.
- questions: what they are likely to ask after seeing this, each with the answer you would give.
- risks: what may be broken, unfinished or surprising.

${languageRule(language)} Be exact about what was not done or not checked: a recap that hides it is useless to them. You can read files in the project to confirm details. Do not change anything.`;
}

export const brief: Stage = {
  name: "brief",

  async run(context) {
    const { recap, adapter } = context;
    await context.note("Waiting for the thread to finish its turn");
    const idle = await adapter.waitUntilIdle(recap.session, IDLE_TIMEOUT_MS);
    if (!idle) throw new Error("The thread is still working. Start RECAPP again when it has finished.");

    const scope = recap.scope ?? null;
    recap.requests = scope ? scope.requests.map((text, index) => ({ index: index + 1, text, timestamp: null })) : await adapter.userRequests(recap.session);
    if (recap.requests.length === 0) throw new Error("No requests from the user were found in this thread");

    await context.note(`Copying the thread and reading it: ${recap.requests.length} messages from the user`);
    const answer = await adapter.ask<Brief>(recap.session, prompt(recap.requests, recap.options.language, recap.scope ?? null), BRIEF_SCHEMA, {
      model: recap.options.model ?? undefined,
    });
    recap.brief = answer.data;
    recap.copyId = answer.copyId;
    await context.note(`Read in ${Math.round(answer.durationMs / 1000)} s`);
  },
};
