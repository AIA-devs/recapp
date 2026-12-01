import { githubToken } from "./github-token.js";
import { githubReader } from "./github.js";
import { gitlabReader, gitlabToken } from "./gitlab.js";
import { networkFetcher } from "./http.js";
import { isTrusted, trustHint } from "./trust.js";
import { ForgeError, type Fetcher, type PrReader, type ReaderFor, type Token } from "./types.js";
import type { PullRequest, PullRequestLink } from "../recap.js";
import { linkName } from "../pr.js";

export { ForgeError } from "./types.js";
export type { ChangedFile, PrReader, ReaderFor, Side } from "./types.js";

export interface ReaderOptions {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  fetcher?: Fetcher;
  /** The GitLab hosts RECAPP sends its token to. The caller decides: a reader never finds them itself, and has none by default. */
  trusted?: ReadonlySet<string>;
  home?: string;
}

/** The reader for a link's forge, with the token RECAPP finds for it: the copy never sees it. */
export function readers(options: ReaderOptions): ReaderFor {
  const env = options.env ?? process.env;
  const fetcher = options.fetcher ?? networkFetcher;
  const github = async (): Promise<Token | null> => {
    const value = await githubToken(env, options.cwd);
    if (value === null) return null;
    return { value, from: env.GH_TOKEN?.trim() ? "GH_TOKEN" : env.GITHUB_TOKEN?.trim() ? "GITHUB_TOKEN" : "gh auth token" };
  };
  const trusted = options.trusted ?? new Set<string>();
  const gitlab = (link: Parameters<ReaderFor>[0]): PrReader =>
    isTrusted(link.host, trusted)
      ? gitlabReader(link, { fetcher, token: () => gitlabToken(env) })
      : gitlabReader(link, { fetcher, token: async () => null, untrusted: trustHint(link.host, options.home) });
  return (link): PrReader => (link.forge === "gitlab" ? gitlab(link) : githubReader(link, { fetcher, token: github }));
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Reads a link's details, or fails with a message that names the link and says what to do. */
export async function readLink(link: PullRequestLink, readerFor: ReaderFor): Promise<PullRequest> {
  try {
    return await readerFor(link).pullRequest();
  } catch (error) {
    const reason = messageOf(error).replace(/\.$/, "");
    throw new ForgeError(`RECAPP cannot read the ${linkName(link)} ${link.url}: ${reason}.`);
  }
}
