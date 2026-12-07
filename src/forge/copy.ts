import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { recappHome } from "../config.js";
import type { AgentAdapter, AskOptions, StreamOptions, ToolServer } from "../agents/types.js";
import type { Recap } from "../recap.js";
import { bareHost } from "../pr.js";
import { CACHE_VARIABLE, LINKS_VARIABLE, TRUSTED_VARIABLE } from "./mcp.js";
import { PR_CACHE_DIR, PR_TOOL_SERVER, prToolNames } from "./tools.js";
import type { PullRequestRef } from "./types.js";

export interface CopyAccess {
  toolServers: Record<string, ToolServer>;
  allowedTools: string[];
  addDirs: string[];
}

const CLI = fileURLToPath(new URL("../cli.js", import.meta.url));

type Served = PullRequestRef & { trusted?: boolean };

export function prToolServer(prs: readonly Served[], cli: string = CLI, home: string = recappHome()): ToolServer {
  const refs = prs.map(({ url, forge, host, project, number, baseSha, headSha }) => ({ url, forge, host, project, number, baseSha, headSha }));
  const trusted = [...new Set(prs.filter((pr) => pr.forge === "gitlab" && pr.trusted === true).map((pr) => bareHost(pr.host)))];
  return {
    command: process.execPath,
    args: [cli, "pr-tools"],
    env: { [LINKS_VARIABLE]: JSON.stringify(refs), [CACHE_VARIABLE]: join(home, PR_CACHE_DIR), [TRUSTED_VARIABLE]: trusted.join(",") },
  };
}

/** A recap saved before RECAPP read links itself holds pull requests without their forge or base commit: the tools cannot read those. */
function readable(pr: PullRequestRef): boolean {
  return (pr.forge === "github" || pr.forge === "gitlab") && typeof pr.baseSha === "string" && typeof pr.headSha === "string";
}

/** What the copy gets on top of its own tools in this recap: RECAPP's read-only pull request tools, and the folder of the merged pull request. */
export function copyAccess(recap: Pick<Recap, "scope" | "merge">, cli: string = CLI): CopyAccess | null {
  const scope = recap.scope;
  const prs = (scope?.kind === "focus" ? scope.prs : scope?.kind === "dive" ? (scope.prs ?? []) : []).filter(readable);
  const merged = recap.merge?.top ?? null;
  if (prs.length === 0 && merged === null) return null;
  return {
    toolServers: prs.length > 0 ? { [PR_TOOL_SERVER]: prToolServer(prs, cli) } : {},
    allowedTools: prs.length > 0 ? prToolNames() : [],
    addDirs: merged === null ? [] : [merged],
  };
}

function joined<T extends AskOptions | StreamOptions>(options: T, access: CopyAccess | null): T {
  if (!access) return options;
  return {
    ...options,
    toolServers: { ...(options.toolServers ?? {}), ...access.toolServers },
    allowedTools: [...(options.allowedTools ?? []), ...access.allowedTools],
    addDirs: [...(options.addDirs ?? []), ...access.addDirs],
  };
}

/** The adapter, with every question to the copy given what copyAccess allows for the recap as it is at the time of the question. */
export function withCopyAccess(adapter: AgentAdapter, recap: Pick<Recap, "scope" | "merge">): AgentAdapter {
  return {
    ...adapter,
    ask: (session, prompt, schema, options = {}) => adapter.ask(session, prompt, schema, joined(options, copyAccess(recap))),
    stream: (session, prompt, options) => adapter.stream(session, prompt, joined(options, copyAccess(recap))),
  };
}
