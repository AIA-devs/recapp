import { serveStdio } from "../ask/mcp.js";
import { readers } from "./index.js";
import { diskCache, PR_TOOL_SERVER, PR_TOOLS, prRefsFrom, prTools } from "./tools.js";

export const LINKS_VARIABLE = "RECAPP_PR_LINKS";
export const CACHE_VARIABLE = "RECAPP_PR_CACHE";
export const TRUSTED_VARIABLE = "RECAPP_PR_TRUSTED_HOSTS";

/** The GitLab hosts the RECAPP process that started this server trusts with the token. The server never decides that itself. */
export function trustedFrom(value: string | undefined): Set<string> {
  return new Set((value ?? "").split(",").map((host) => host.trim().toLowerCase()).filter((host) => /^[\w.-]+$/.test(host)));
}

/** The stdio MCP server RECAPP gives the copy in a recap with pull or merge request links. It reads the tokens itself. */
export async function serveForgeTools(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const prs = prRefsFrom(env[LINKS_VARIABLE]);
  const cacheDir = env[CACHE_VARIABLE];
  const forward = prTools({ prs, readerFor: readers({ cwd: process.cwd(), env, trusted: trustedFrom(env[TRUSTED_VARIABLE]) }), cache: cacheDir ? diskCache(cacheDir) : null });
  await serveStdio(forward, { name: PR_TOOL_SERVER, tools: PR_TOOLS });
}
