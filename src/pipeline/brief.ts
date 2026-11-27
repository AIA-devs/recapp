import type { UserRequest } from "../agents/types.js";
import { BRIEF_SCHEMA, type Brief } from "../recap.js";
import type { Stage } from "./index.js";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

function prompt(requests: UserRequest[], language: string | null): string {
  const messages = requests.map((request) => `[${request.index}] ${request.text}`).join("\n\n");
  const written = language ? `Write in ${language}.` : "Write in the language the person wrote in.";
  return `RECAPP is preparing a recap of this thread for the person you worked with. They started it themselves from this thread. They will go through the recap instead of reading the whole conversation, so it has to let them see what they asked for, what they got, and where the two differ.

Below are the messages they wrote in this thread, numbered. Use these numbers in "sourceMessages" and "shows" to point at what they asked.

<user_messages>
${messages}
</user_messages>

Fill in the recap from what happened in this thread:

- title and summary: a short name for the work and two or three sentences on where it stands.
- items: one entry per thing they asked for. "request" says it in plain words. "status" is done, done_differently, partly_done, not_done or not_verified. "result" says what exists now, in words a non-developer can follow. "evidence" says how it was checked (a test run, opening the page, reading the output) or says plainly that it was not checked.
- decisions: choices that were made without asking them, each with the reason. These are what they most need to hear about.
- run: how to start what was built so it can be shown, with the commands and the address. Give the address as it is reached on this machine, starting with http://localhost. Use kind "none" and empty strings when there is nothing to run.
- demo: the scenes worth showing, in order. Each has the steps a person would take in the product and, in "shows", the numbers of the messages it answers.
- questions: what they are likely to ask after seeing this, each with the answer you would give.
- risks: what may be broken, unfinished or surprising.

${written} Be exact about what was not done or not checked: a recap that hides it is useless to them. You can read files in the project to confirm details. Do not change anything.`;
}

export const brief: Stage = {
  name: "brief",

  async run(context) {
    const { recap, adapter } = context;
    await context.note("Waiting for the thread to finish its turn");
    const idle = await adapter.waitUntilIdle(recap.session, IDLE_TIMEOUT_MS);
    if (!idle) throw new Error("The thread is still working. Start RECAPP again when it has finished.");

    recap.requests = await adapter.userRequests(recap.session);
    if (recap.requests.length === 0) throw new Error("No requests from the user were found in this thread");

    await context.note(`Copying the thread and reading it: ${recap.requests.length} messages from the user`);
    const answer = await adapter.ask<Brief>(recap.session, prompt(recap.requests, recap.options.language), BRIEF_SCHEMA, {
      model: recap.options.model ?? undefined,
    });
    recap.brief = answer.data;
    recap.copyId = answer.copyId;
    await context.note(`Read in ${Math.round(answer.durationMs / 1000)} s`);
  },
};
