export const RECORD_CHANGE = "record_change";
export const EDIT_CHANGE = "edit_change";
export const REMOVE_CHANGE = "remove_change";

const NOTE_RULE = `- When they ask for something in the product or in the work to be different, such as a change, a fix, or something added or taken away, do not do it and do not say it is done. Call ${RECORD_CHANGE} once for each change they ask for: in "request", what they asked for, in their own words; in "understood", exactly what you understood should change, in a sentence that names the screen or the element. Then say in your answer that you noted it, in a few words, adding what you understood only when it differs from what they said. Do not record a plain question, or something they only wonder about.`;

const EDIT_RULE = `- When they ask to change something they already have in their list of changes, call ${EDIT_CHANGE} with the id of that change and the new "request" or "understood", or both; when they ask to take a change back, call ${REMOVE_CHANGE} with its id. Then say in your answer that you changed or removed it, in a few words. Take the id only from their list of changes as it was last given to you, and ask which one they mean when it is not clear. A change that was already sent can no longer be changed or removed: say so.`;

const SENT_RULE = `- Do not explain what happens to the changes they noted unless they ask. When they ask, say it in one or two sentences: once they review their list and send it, each change goes to the coding agent on their machine that has the context for it, such as this thread or another agent working in this project, and a new agent is started for a change that none of them fits; before anything is sent, the review shows which agent gets which change and lets them change that. Changes never go to a team or to other people.`;

const DEMO_RULE = `- This recap is a public demo with no agents behind it: nothing they note is carried out, and nothing on the page changes. Do not explain this unless they ask. When they ask what happens to the changes they noted, say in one or two sentences that on their own machine each change they send goes to the coding agent that has the context for it, such as the thread that built the work, or to a new agent when none fits, and that on this demo nothing is sent. Changes never go to a team or to other people.`;

export function changeRule(demo: boolean): string {
  return `${NOTE_RULE}\n${EDIT_RULE}\n${demo ? DEMO_RULE : SENT_RULE}`;
}
