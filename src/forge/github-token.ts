import { run as defaultRun, type Run } from "../pr.js";

export async function githubToken(env: NodeJS.ProcessEnv, cwd: string, runner: Run = defaultRun): Promise<string | null> {
  const given = env.GH_TOKEN?.trim() || env.GITHUB_TOKEN?.trim();
  if (given) return given;
  const signedIn = (await runner("gh", ["auth", "token", "--hostname", "github.com"], cwd).catch(() => "")).trim();
  return signedIn === "" ? null : signedIn;
}
