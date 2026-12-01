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
  "It comes first: where it differs from how RECAPP asks you to make the recap, follow it, and make sure the recap does what it asks. It may say what to cover: then cover only that, and leave the rest of the thread out, even what was done. It may say how to tell it: for example only with diagrams and without running the product, only the back end, or one part in detail and another short because they know it. It may say both. Where it could mean more than one thing, go by what in this thread it most likely points at. If it asks for something this thread has nothing about, say so plainly in the summary.";

export function instructionPart(text: string): string {
  return `When they started RECAPP they wrote this after /recapp. It is their instruction for this recap, word for word:

${instructionBlock(text)}

${INSTRUCTION_RULE}`;
}

/** The instruction again, for a later step that writes for the person: the show's visuals, an answer. */
export function instructionReminder(scope: RecapScope | null | undefined): string {
  const focus = focusOf(scope);
  if (!focus) return "";
  return `Their instruction for this recap, word for word, as they wrote it after /recapp, still comes before RECAPP's defaults here:\n\n${instructionBlock(focus.text)}`;
}

export const DEPTH = `How deep to go into each part. What their instruction says about the depth of a part decides it, before anything else. Where it says nothing about a part:
- Back end, infrastructure, and how a graph, an algorithm or a flow of data works: a normal explanation, half what it does and half how it works. Say what it does, how it works and why it changed, with diagrams: not a skim, and not line by line.
- Front end: shown live in the running product with all its details and corner cases: every screen it changed and each state of it, and what happens with empty, wrong, too long or odd input and at its limits.
The overall length, short or full when they set one, still sets how long the whole recap is: within it, give each part the depth above.`;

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

export function pullRequestsPart(scope: Focus, merge: Merged | null): string {
  const several = scope.prs.length > 1;
  const noun = scope.prs.every((pr) => pr.forge === "gitlab") ? prNoun({ forge: "gitlab" }, several) : prNoun({ forge: "github" }, several);
  const run = scope.prs.find((pr) => pr.url === scope.run) ?? null;
  const code = run && merge ? mergedPart(run, merge) : RUN_FROM_PROJECT;
  return `Their instruction links ${several ? `${scope.prs.length} ${noun}` : `one ${noun}`}. Unless it says otherwise, the recap covers what ${several ? "they change" : "it changes"}: the items are the requests from this thread that ${several ? "they carry" : "it carries"} out, the decisions and risks are those inside ${several ? "them" : "it"}, and the demo shows only what ${several ? "they" : "it"} changed. The rest of the thread is context, for why things are the way they are: leave out work that is not in ${several ? "them" : "it"}, even when it was done. If ${several ? `a ${prNoun(scope.prs[0] ?? {})}` : `the ${noun}`} holds something this thread never mentions, recap it too and say that it did not come from this thread. The title names ${several ? "them" : "it"}.

${scope.prs.map((pr) => pullRequestBlock(normalPullRequest(pr))).join("\n\n")}

${prToolsPart()}

${code}`;
}

/** The part of the brief's prompt that carries their instruction and, with links, the pull requests and where their code is. */
export function focusPart(scope: Focus, merge: Merged | null = null): string {
  const prs = scope.prs.length > 0 ? `\n\n${pullRequestsPart(scope, merge)}` : "";
  return `${instructionPart(scope.text)}${prs}\n\n${FOCUS_RUN}`;
}
