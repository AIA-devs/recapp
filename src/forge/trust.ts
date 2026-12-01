import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { recappHome } from "../config.js";
import { bareHost, fetchRemotes, run as defaultRun, sshHostName, type Run } from "../pr.js";

export const GITLAB_HOSTS_FILE = "gitlab-hosts";
export const GITLAB_HOSTS_VARIABLE = "RECAPP_GITLAB_HOSTS";

export function gitlabHostsFile(home: string = recappHome()): string {
  return join(home, GITLAB_HOSTS_FILE);
}

function hostList(text: string, separator: RegExp): string[] {
  return text
    .split(separator)
    .map((line) => line.replace(/#.*$/, "").trim())
    .filter((line) => line !== "")
    .map(bareHost);
}

async function remoteHosts(cwd: string, runner: Run): Promise<string[]> {
  const remotes = fetchRemotes(await runner("git", ["remote", "-v"], cwd).catch(() => ""));
  const hosts = new Set<string>();
  for (const { address } of remotes) {
    hosts.add(bareHost(address.host));
    const real = await sshHostName(address.host, cwd, runner);
    if (real) hosts.add(bareHost(real));
  }
  return [...hosts];
}

/**
 * The GitLab hosts RECAPP sends its token to: those of the project's git remotes (through ssh aliases too), those listed one per
 * line in ~/.recapp/gitlab-hosts, and those in RECAPP_GITLAB_HOSTS, separated by commas. Any other host is read without a token.
 */
export async function trustedGitlabHosts(cwd: string, env: NodeJS.ProcessEnv = process.env, home: string = recappHome(), runner: Run = defaultRun): Promise<Set<string>> {
  const listed = await readFile(gitlabHostsFile(home), "utf8").catch(() => "");
  return new Set([...(await remoteHosts(cwd, runner)), ...hostList(listed, /\r?\n/), ...hostList(env[GITLAB_HOSTS_VARIABLE] ?? "", /,/)]);
}

export function isTrusted(host: string, trusted: ReadonlySet<string>): boolean {
  return trusted.has(bareHost(host));
}

export function trustHint(host: string, home: string = recappHome()): string {
  const bare = bareHost(host);
  return `RECAPP sends its GitLab token only to hosts it trusts, and ${bare} is not one of them, so it read without a token. To trust it, add the line "${bare}" to ${gitlabHostsFile(home)} (or set ${GITLAB_HOSTS_VARIABLE}=${bare}), then start the recap again`;
}
