import { join } from "node:path";
import { readers, readLink } from "../forge/index.js";
import { isTrusted, trustedGitlabHosts } from "../forge/trust.js";
import { linkName, projectRemote } from "../pr.js";
import { prMark, runPullRequest, scopeLinks, type PullRequest, type Recap } from "../recap.js";
import type { Checkout } from "../worktree.js";
import { checkoutPullRequest } from "../worktree.js";
import type { Stage, StageContext } from "./index.js";

export const LINKS_STAGE = "links";

export function mergeNote(pr: PullRequest, checkout: Checkout): string {
  const what = checkout.alreadyMerged
    ? `The ${linkName(pr)} is merged already, so its merge commit ${checkout.commit.slice(0, 10)} is in`
    : `Merged the ${linkName(pr)} into the latest ${pr.base}, commit ${checkout.commit.slice(0, 10)}, in`;
  const where = `${checkout.reused ? `${what} the folder that already held it` : `${what} a folder of its own`}: ${checkout.top}`;
  const linked = checkout.linked.length > 0 ? `, with ${checkout.linked.join(", ")} linked in from the project folder` : "";
  return `${where}${linked}${checkout.warning ? `. ${checkout.warning}` : ""}`;
}

/** Puts the pull request after run, merged, into the recap's folder, and keeps where it is: the copy reads it and the product starts from it. */
export async function mergedFolder(context: StageContext, pr: PullRequest): Promise<Checkout> {
  const { recap, runtime } = context;
  const checkout = await (context.checkout ?? checkoutPullRequest)(pr, recap.session.cwd, join(runtime.dir, `pr-${pr.number}`));
  recap.workdir = checkout.dir;
  recap.merge = { url: pr.url, top: checkout.top, dir: checkout.dir, base: pr.base, commit: checkout.commit, alreadyMerged: checkout.alreadyMerged };
  return checkout;
}

function readList(prs: readonly PullRequest[]): string {
  return prs.map((pr) => `${prMark(pr)} "${pr.title}" (${pr.state}${pr.changedFiles ? `, ${pr.changedFiles} files` : ""})`).join(", ");
}

export function needsLinks(recap: Pick<Recap, "scope">): boolean {
  return scopeLinks(recap.scope).length > 0;
}

/**
 * The first step of a recap with pull or merge request links: every link must be readable before anything else runs, and the one
 * after run is merged into a folder of its own. A link RECAPP cannot read stops the recap with what to do about it.
 */
export const links: Stage = {
  name: LINKS_STAGE,

  async run(context) {
    const { recap } = context;
    const scope = recap.scope;
    const listed = scopeLinks(scope);
    if (scope?.kind !== "focus" || listed.length === 0) {
      await context.note("There are no pull or merge request links to read");
      return;
    }
    const toRun = listed.find((link) => link.run);
    if (toRun) await projectRemote(toRun, recap.session.cwd);
    await context.note(`Checking that RECAPP can read ${listed.map((link) => link.url).join(", ")}`);
    const trusted = await trustedGitlabHosts(recap.session.cwd);
    const readerFor = context.readerFor ?? readers({ cwd: recap.session.cwd, trusted });
    const prs: PullRequest[] = [];
    for (const link of listed) prs.push({ ...(await readLink(link, readerFor)), trusted: link.forge === "github" || isTrusted(link.host, trusted) });
    scope.prs = prs;
    await context.note(`Read ${readList(prs)}`);
    const pr = runPullRequest(scope);
    if (!pr) return;
    await context.note(`${pr.merged ? "Checking out" : "Merging"} the ${linkName(pr)} ${pr.merged ? "as it was merged" : `into the latest ${pr.base}`}, to read and run the code it makes`);
    const checkout = await mergedFolder(context, pr);
    await context.note(`Read ${readList(prs)}. ${mergeNote(pr, checkout)}`);
  },
};
