import { diveReminder } from "../dive/prompt.js";
import { FILE_AT, FILE_DIFF, LIST_FILES, PR_TOOL_SERVER } from "../forge/names.js";
import { normalPullRequest, prMark, prNoun, type Merged, type PullRequest, type RecapScope } from "../recap.js";

function linkName(pr: Pick<PullRequest, "forge" | "number">): string {
  return `${prNoun(pr)} ${prMark(pr)}`;
}

type Focus = Extract<RecapScope, { kind: "focus" }>;

/** Keeps text from the person or a forge from closing or opening the blocks RECAPP puts it in. */
export function fenced(text: string): string {
  return text.replace(/<(\/?)(user_messages|focus|instruction|pull_request)/gi, "&lt;$1$2");
}

export function instructionBlock(text: string): string {
  return `<instruction>\n${fenced(text)}\n</instruction>`;
}

export function focusOf(scope: RecapScope | null | undefined): Focus | null {
  return scope?.kind === "focus" ? scope : null;
}

export const INSTRUCTION_RULE =
  "It comes first: where it differs from how RECAPP asks you to make the recap, follow it, and make sure the recap does what it asks. It may say what to cover: then cover only that, and leave the rest of the thread out, even what was done. It may say how to tell it: for example only with diagrams and without running the product, only the back end, or one part in detail and another short because they know it. It may say both. Where it could mean more than one thing, go by what in this thread, or in the changes it links, it most likely points at. If it asks for something that neither this thread nor the changes it links have anything about, say so plainly in the summary.";

export function instructionPart(text: string): string {
  return `When they started RECAPP they wrote this after /recapp. It is their instruction for this recap, word for word:

${instructionBlock(text)}

${INSTRUCTION_RULE}`;
}

/** The instruction again, for a later step that writes for the person: the show's visuals, an answer. */
export function instructionReminder(scope: RecapScope | null | undefined): string {
  if (scope?.kind === "dive") return diveReminder(scope);
  const focus = focusOf(scope);
  if (!focus) return "";
  return `Their instruction for this recap, word for word, as they wrote it after /recapp, still comes before RECAPP's defaults here:\n\n${instructionBlock(focus.text)}`;
}

export const DEPTH = `How deep to go into each part. What their instruction says about the depth of a part decides it, before anything else. Where it says nothing about a part:
- Back end, infrastructure, and how a graph, an algorithm or a flow of data works: a normal explanation, half what it does and half how it works. Say what it does, how it works and why it changed, with diagrams: not a skim, and not line by line.
- Front end: shown live in the running product with all its details and corner cases: every screen it changed and each state of it, and what happens with empty, wrong, too long or odd input and at its limits.
The overall length, short or full when they set one, still sets how long the whole recap is: within it, give each part the depth above.`;

export const VOICE = `How you talk: like a tired senior developer telling a colleague what changed, who wants it said and done. Say what it was and what it is now, such as "The menu used to cover the headings. Now it sits in a bar at the top." For something new, say what it does. Say why only when it is not obvious and it matters to them. Keep only what matters to them: what they will see or use differently, a decision they need to know about, and what is broken, unfinished or unchecked, which you never leave out. Drop the rest, even when it is true and new: detail beyond what they need to follow the change, numbers that change nothing for them, setup (which account, server or branch the show runs on, unless it changes what they see) and the story of how the work went. Leave out greetings and introductions, saying what you are about to show, "let's look at", "as you can see" and "here we have", praise of the work or of the result, describing what they already see on the screen instead of what changed in it, anything said already, and any summary, wrap-up or invitation at the end. How something was checked takes a few words, and what was not checked one plain sentence. Short plain sentences, no slogans, no figures of speech.`;

export const FOCUS_RUN =
  'If nothing in what this recap covers can be seen in the product\'s pages, such as logic, a rule on the server, a data pipeline or an algorithm, or if their instruction says not to run the product or to explain only with diagrams or visuals, set run "kind" to "none" with empty "start" and "url", even when the project has a web app: the show then explains it with diagrams and RECAPP does not start the product.';

export const RUN_FROM_PROJECT =
  "RECAPP starts the product from the thread's folder as it is now, uncommitted changes included, not from a pull request's own code, so a pull request's change can be seen there only if that folder already holds it. Show in the product only what can be seen there, and explain the rest with diagrams.";

export function prToolsPart(): string {
  const name = (tool: string) => `mcp__${PR_TOOL_SERVER}__${tool}`;
  return `You get only these details here, not the diff. Explore the changes yourself with RECAPP's read-only tools: ${name(LIST_FILES)} lists the changed files with the lines added and removed, ${name(FILE_DIFF)} gives the diff of one file, and ${name(FILE_AT)} gives a whole file at the base or at the head. Read as much as you need to explain the change truly: start from the list, then read the diffs of the files that carry it, and whole files where a diff alone does not show what the code does.`;
}

export const MAX_DESCRIPTION_CHARACTERS = 4000;

export function description(body: string): string {
  const whole = body.trim();
  if (whole === "") return "(none)";
  if (whole.length <= MAX_DESCRIPTION_CHARACTERS) return whole;
  return `${whole.slice(0, MAX_DESCRIPTION_CHARACTERS).trimEnd()}\n[…the description goes on for ${whole.length - MAX_DESCRIPTION_CHARACTERS} more characters, which RECAPP leaves out here: read the change itself with the tools below]`;
}

export function pullRequestBlock(pr: PullRequest): string {
  const merged = pr.merged ? `, merged${pr.mergeCommitSha ? ` as ${pr.mergeCommitSha}` : ""}` : "";
  return `<pull_request>
Link: ${pr.url}
Title: ${fenced(pr.title)}
State: ${fenced(pr.state)}
Branch: ${fenced(pr.head)} into ${fenced(pr.base)}
Commits: base ${pr.baseSha}, head ${pr.headSha}${merged}
Changed files: ${pr.changedFiles ?? "unknown"}

Description:
${fenced(description(pr.body))}
</pull_request>`;
}

export function mergedPart(pr: PullRequest, merge: Merged): string {
  const what = merge.alreadyMerged
    ? `it is merged already, so that folder holds its merge commit ${merge.commit}`
    : `that folder holds a fresh copy of its target branch ${merge.base} with the ${linkName(pr)} merged into it, commit ${merge.commit}`;
  const inside = merge.dir === merge.top ? "" : `, in ${merge.dir} for the part of the project this thread works in`;
  return `RECAPP put the code the ${linkName(pr)} makes into ${merge.top}: ${what}. That folder is the code of this recap: read the code there${inside}, not in the thread's folder, which may hold another branch. If the show needs the product in a browser, RECAPP starts it from there, with the project's installed dependencies linked in, so "start" and "url" are the same as for the project.`;
}

/** "one merge request", "2 pull requests": the links of a focus, named the way their forges name them. */
export function linkedNoun(prs: readonly Pick<PullRequest, "forge">[]): string {
  const several = prs.length > 1;
  const noun = prs.every((pr) => pr.forge === "gitlab") ? prNoun({ forge: "gitlab" }, several) : prNoun({ forge: "github" }, several);
  return several ? `${prs.length} ${noun}` : `one ${noun}`;
}

function coverageFromThread(scope: Focus): string {
  const several = scope.prs.length > 1;
  const noun = linkedNoun(scope.prs).replace(/^one /, "");
  return `Unless it says otherwise, the recap covers what ${several ? "they change" : "it changes"}: the items are the requests from this thread that ${several ? "they carry" : "it carries"} out, the decisions and risks are those inside ${several ? "them" : "it"}, and the demo shows only what ${several ? "they" : "it"} changed. The rest of the thread is context, for why things are the way they are: leave out work that is not in ${several ? "them" : "it"}, even when it was done. If ${several ? `a ${prNoun(scope.prs[0] ?? {})}` : `the ${noun}`} holds something this thread never mentions, recap it too and say that it did not come from this thread. The title names ${several ? "them" : "it"}.`;
}

/** Several links: what belongs together is told together, the rest apart, each part marked with its link. */
export const SEVERAL_LINKS = `More than one change is linked. First work out from their titles, descriptions and code which of them make the same feature or fix: one piece of work split into parts, a fix or a follow-up of another, the two halves of one change in two repositories. Recap those together: one item per thing that work does, whichever change holds it, its "request" beginning with the marks of every change it comes from, such as "!53, #12:". Keep the others apart: each item belongs to one change and begins with its mark, such as "#12:", and the demo goes through them one after another. A set may hold both: join what belongs together and keep the rest apart. In the summary say which you joined, which you kept apart and why, and how they relate: whether one builds on another and in which order they go.`;

/** For a thread with nothing in it but /recapp: the links are the work, read from the changes and the code. */
export const LINKS_ONLY_COVERAGE = `This thread has no work in it: they opened it only to start RECAPP, so nothing here tells you why the changes were made. Make the recap from the linked changes themselves: their titles and descriptions, their diffs, and the code around them. Unless their instruction says otherwise, the recap covers every linked change, all of it, and none is left out:
- title and summary: name them and say in plain words what they change and where each stands, open or merged.
- items: one per thing the changes do, as a reader would name it, the way their titles, descriptions and code split them, not one per file. "request" says what that part sets out to do, from its description or, where that says nothing, from the code. "status" says whether the code does it: done when it does, done_differently, partly_done or not_done when the code falls short of what the description promises, not_verified when you could not tell from the code. "result" says what the code does now, in words a non-developer can follow. "evidence" says what in the code or in its tests shows it, and says plainly that it was not run unless you ran it.
- decisions: the choices inside the changes that a reader needs to know about, each with the reason the description or the code gives.
Put 1, their instruction, in every "sourceMessages" and "shows".`;

/** For a thread with nothing in it but /recapp and words without a link: the project's code, as the words ask. */
export const CODE_ONLY_COVERAGE = `This thread has no work in it and links no change: they opened it only to start RECAPP. So the recap is about the project in this folder as it is now, uncommitted changes included, and their instruction says which part of it and how to tell it. Read the code it points at and explain it:
- title and summary: name what it covers and say in plain words what that part of the project does and how it stands.
- items: one per thing their instruction asks about, or, where it names one area, one per part of that area a reader would name. "request" says it in plain words. "status" says how it stands in the code: done when the code does it as you explain it, partly_done or not_done when it is unfinished or missing, not_verified when you could not tell. "result" says what it does, in words a non-developer can follow. "evidence" says what in the code or in its tests shows it, and says plainly that it was not run unless you ran it.
- decisions: the choices in that code that a reader needs to know about, each with the reason the code, its comments or its history give.
Put 1, their instruction, in every "sourceMessages" and "shows".`;

export function pullRequestsPart(scope: Focus, merge: Merged | null, linksOnly = false): string {
  const run = scope.prs.find((pr) => pr.url === scope.run) ?? null;
  const code = run && merge ? mergedPart(run, merge) : RUN_FROM_PROJECT;
  const several = scope.prs.length > 1 ? `\n\n${SEVERAL_LINKS}` : "";
  return `Their instruction links ${linkedNoun(scope.prs)}. ${linksOnly ? LINKS_ONLY_COVERAGE : coverageFromThread(scope)}${several}

${scope.prs.map((pr) => pullRequestBlock(normalPullRequest(pr))).join("\n\n")}

${prToolsPart()}

${code}`;
}

/** The part of the brief's prompt that carries their instruction and, with links, the pull requests and where their code is. */
export function focusPart(scope: Focus, merge: Merged | null = null, linksOnly = false): string {
  const prs = scope.prs.length > 0 ? `\n\n${pullRequestsPart(scope, merge, linksOnly)}` : linksOnly ? `\n\n${CODE_ONLY_COVERAGE}` : "";
  return `${instructionPart(scope.text)}${prs}\n\n${FOCUS_RUN}`;
}
