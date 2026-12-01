import { execFile } from "node:child_process";
import { prMark, prNoun, type PullRequestLink, type RecapScope } from "./recap.js";

export { scopeLabel } from "./recap.js";

export const MAX_FOCUS_CHARACTERS = 20_000;
export const MAX_PULL_REQUESTS = 5;

const RUN_WORD = /(?:^|[^\w-])run:?\s+$/i;

const GITHUB_LINK = /https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)\S*/gi;
const GITLAB_LINK = /(https?):\/\/([\w-]+(?:\.[\w-]+)*(?::\d+)?)\/([\w.-]+(?:\/[\w.-]+)+?)(?:\/-)?\/merge_requests\/(\d+)\S*/gi;
/** Anything that looks like a link to a pull or merge request, so that one RECAPP cannot read is refused instead of read as words. */
const LINK_LIKE = /https?:\/\/\S+?\/(?:pull|pulls|merge_requests)\/\d+\S*/gi;
const KNOWN_FORMS =
  "RECAPP reads GitHub pull requests on github.com (https://github.com/<owner>/<repo>/pull/<n>) and GitLab merge requests on any host (https://<host>/<group>/<project>/-/merge_requests/<n>)";

export type { PullRequestLink as PrLink } from "./recap.js";

export type Run = (bin: string, args: string[], cwd: string, timeoutMs?: number) => Promise<string>;

export const run: Run = (bin, args, cwd, timeoutMs = 60_000) =>
  new Promise((done, failed) => {
    execFile(bin, args, { cwd, maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs, killSignal: "SIGTERM" }, (error, stdout, stderr) => {
      if (error) {
        const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
        failed(new Error(missing ? `${bin} is not installed` : (stderr || error.message).trim()));
      } else done(stdout);
    });
  });

interface Found {
  index: number;
  link: Omit<PullRequestLink, "run">;
}

function withoutGit(name: string): string {
  return name.replace(/\.git$/i, "");
}

function githubLinks(text: string): Found[] {
  return [...text.matchAll(GITHUB_LINK)].map((match) => {
    const [, owner = "", named = "", number = "0"] = match;
    const project = `${owner}/${withoutGit(named)}`;
    return { index: match.index, link: { url: `https://github.com/${project}/pull/${number}`, forge: "github", host: "github.com", project, number: Number(number) } };
  });
}

function gitlabLinks(text: string): Found[] {
  return [...text.matchAll(GITLAB_LINK)]
    .filter((match) => !/^(?:www\.)?github\.com$/i.test(match[2] ?? "") && !(match[3] ?? "").split("/").includes("-"))
    .map((match) => {
      const [, scheme = "https", host = "", path = "", number = "0"] = match;
      const parts = path.split("/");
      const project = [...parts.slice(0, -1), withoutGit(parts.at(-1) ?? "")].join("/");
      const origin = `${scheme.toLowerCase()}://${host.toLowerCase()}`;
      return { index: match.index, link: { url: `${origin}/${project}/-/merge_requests/${number}`, forge: "gitlab", host: host.toLowerCase(), project, number: Number(number) } };
    });
}

/** Refuses a link that looks like a pull or merge request RECAPP cannot read, such as GitHub Enterprise, instead of reading it as words. */
export function unreadableLinks(text: string, found: readonly { index: number }[]): string[] {
  const read = new Set(found.map((entry) => entry.index));
  return [...text.matchAll(LINK_LIKE)].filter((match) => !read.has(match.index)).map((match) => match[0]);
}

/** The pull request and merge request links in what the person wrote, in order, each once, marked when the word run stands right before it. */
export function prLinks(text: string): PullRequestLink[] {
  return linksIn(text).links;
}

function linksIn(text: string): { links: PullRequestLink[]; found: Found[] } {
  const links = new Map<string, PullRequestLink>();
  const found = [...githubLinks(text), ...gitlabLinks(text)].sort((a, b) => a.index - b.index);
  for (const { index, link } of found) {
    const run = RUN_WORD.test(text.slice(0, index));
    const key = link.url.toLowerCase();
    const known = links.get(key);
    if (known) links.set(key, { ...known, run: known.run || run });
    else links.set(key, { ...link, run });
  }
  return { links: [...links.values()], found };
}

export function prLink(text: string): PullRequestLink | null {
  return prLinks(text)[0] ?? null;
}

export interface RemoteAddress {
  host: string;
  path: string;
}

/** Reads the host and the project path of a git remote address, in its URL form or the scp-like form git@host:path. */
export function remoteAddress(url: string): RemoteAddress | null {
  const clean = (path: string) => withoutGit(path.replace(/\/+$/, "")).replace(/^\/+/, "");
  const full = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]+@)?([^/:]+)(?::\d+)?\/(.+)$/i.exec(url);
  if (full) return { host: (full[1] ?? "").toLowerCase(), path: clean(full[2] ?? "") };
  const short = /^(?:[^@/\s]+@)?([^:/\s]+):(?!\/\/)(.+)$/.exec(url);
  if (short) return { host: (short[1] ?? "").toLowerCase(), path: clean(short[2] ?? "") };
  return null;
}

export function bareHost(host: string): string {
  return host.toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");
}

export interface Remote {
  name: string;
  address: RemoteAddress;
}

export function fetchRemotes(remotes: string): Remote[] {
  const found: Remote[] = [];
  for (const line of remotes.split("\n")) {
    const [name, url, kind] = line.trim().split(/\s+/);
    if (!name || !url || kind !== "(fetch)") continue;
    const address = remoteAddress(url);
    if (address) found.push({ name, address });
  }
  return found;
}

function samePath(remote: Remote, link: Pick<PullRequestLink, "project">): boolean {
  return remote.address.path.toLowerCase() === link.project.toLowerCase();
}

export function remoteFor(remotes: string, link: Pick<PullRequestLink, "host" | "project">): string | null {
  const found = fetchRemotes(remotes).find((remote) => samePath(remote, link) && bareHost(remote.address.host) === bareHost(link.host));
  return found?.name ?? null;
}

/** The host an ssh alias such as git@work-gitlab:group/app.git really connects to, as ssh -G resolves it from ~/.ssh/config. */
export async function sshHostName(alias: string, cwd: string, runner: Run = run): Promise<string | null> {
  if (!/^[\w.-]+$/.test(alias)) return null;
  const config = await runner("ssh", ["-G", alias], cwd, 10_000).catch(() => "");
  const line = config.split("\n").find((entry) => entry.toLowerCase().startsWith("hostname "));
  return line ? line.slice("hostname ".length).trim().toLowerCase() : null;
}

type Located = Pick<PullRequestLink, "host" | "project" | "url" | "forge">;

/** A link as a recap saved before GitLab support holds it names its GitHub repository by owner and repo only. */
function located(link: Located): Located {
  if (typeof link.project === "string" && typeof link.host === "string") return link;
  const old = link as Partial<Located> & { owner?: unknown; repo?: unknown };
  return { url: String(old.url ?? ""), forge: "github", host: "github.com", project: `${String(old.owner ?? "")}/${String(old.repo ?? "")}` };
}

export async function projectRemote(given: Located, cwd: string, runner: Run = run): Promise<string> {
  const link = located(given);
  const remotes = await runner("git", ["remote", "-v"], cwd).catch(() => "");
  const direct = remoteFor(remotes, link);
  if (direct !== null) return direct;
  for (const remote of fetchRemotes(remotes).filter((candidate) => samePath(candidate, link))) {
    const host = await sshHostName(remote.address.host, cwd, runner);
    if (host !== null && bareHost(host) === bareHost(link.host)) return remote.name;
  }
  throw new Error(
    `The ${prNoun(link)} ${link.url} is not of this project: none of its git remotes is ${link.host}/${link.project}. Start the recap from that project's folder, or add the repository as a remote (git remote add upstream https://${link.host}/${link.project}.git).`,
  );
}

/** Checks what the person wrote after /recapp, without reading anything over the network: RECAPP reads the links once the recap has started. */
export function focusScope(text: string): RecapScope | null {
  const focus = text.trim();
  if (focus === "") return null;
  if (focus.length > MAX_FOCUS_CHARACTERS) {
    throw new Error(`What you wrote after /recapp is ${focus.length.toLocaleString("en-US")} characters long, and RECAPP takes at most ${MAX_FOCUS_CHARACTERS.toLocaleString("en-US")}. Shorten it and start the recap again.`);
  }
  const { links, found } = linksIn(focus);
  const [unread] = unreadableLinks(focus, found);
  if (unread !== undefined) throw new Error(`RECAPP cannot read this link: ${unread}. ${KNOWN_FORMS}.`);
  if (links.length > MAX_PULL_REQUESTS) {
    throw new Error(`RECAPP reads at most ${MAX_PULL_REQUESTS} pull or merge requests for one recap, and the text holds ${links.length}. Leave out the ones the recap does not need.`);
  }
  const runs = links.filter((link) => link.run);
  if (runs.length > 1) {
    throw new Error(
      `RECAPP starts the product from the code of one pull or merge request, and the text says "run" before ${runs.length}: ${runs.map((link) => link.url).join(", ")}. Keep "run" in front of one of them only.`,
    );
  }
  return { kind: "focus", text: focus, links, prs: [], run: runs[0]?.url ?? null };
}

/** The RECAPP process takes only the person's text and finds the links in it again, so what it reads is always what they wrote. */
export function focusScopeFrom(value: unknown): RecapScope | null {
  if (value === undefined || value === null) return null;
  const scope = value as { kind?: unknown; text?: unknown };
  if (scope.kind !== "focus" || typeof scope.text !== "string" || scope.text.trim() === "") throw new Error("The scope must be a focus with its text");
  return focusScope(scope.text);
}

export function linkName(link: Pick<PullRequestLink, "forge" | "number">): string {
  return `${prNoun(link)} ${prMark(link)}`;
}
