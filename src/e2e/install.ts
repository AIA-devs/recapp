import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { findTranscript } from "../agents/claude-code.js";
import { CLI, WORK } from "./paths.js";
import { childEnv, exitCode, freePort, installShutdown, runProcess, stoppingSignal } from "./processes.js";

const { values } = parseArgs({ options: { model: { type: "string", default: "sonnet" } } });

installShutdown();

const FAKE = `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$RECAPP_FAKE_CALLS"
printf 'session=%s\\n' "\${CLAUDE_CODE_SESSION_ID:-}" >> "$RECAPP_FAKE_CALLS"
echo "RECAPP is preparing a recap of this thread."
echo "Open: http://localhost:4999/r/abcd1234"
echo "It starts once this thread finishes its current turn."
`;

async function contents(dir: string): Promise<string> {
  const recaps = await readdir(join(dir, "recaps")).catch(() => []);
  return recaps.sort().join(" ");
}

let ok = false;
let root: string | null = null;
let isolated: NodeJS.ProcessEnv | null = null;
try {
  await mkdir(WORK, { recursive: true });
  root = await mkdtemp(join(WORK, "install-check-"));
  const project = join(root, "project");
  const bin = join(root, "bin");
  const calls = join(root, "calls.txt");
  await mkdir(project, { recursive: true });
  await mkdir(bin, { recursive: true });
  await writeFile(join(bin, "recapp"), FAKE);
  await chmod(join(bin, "recapp"), 0o755);
  await writeFile(calls, "");

  const personal = join(homedir(), ".recapp");
  const before = await contents(personal);
  const env = childEnv({
    PATH: `${bin}:${process.env.PATH ?? ""}`,
    RECAPP_FAKE_CALLS: calls,
    RECAPP_HOME: join(root, "home"),
    RECAPP_PORT: String(await freePort()),
    RECAPP_HOST: "127.0.0.1",
  });
  isolated = env;
  const installed = await runProcess(process.execPath, [CLI, "install", "--project"], { cwd: project, env, timeoutMs: 30_000 });
  if (installed.code !== 0) throw new Error(`recapp install --project failed: ${installed.stderr || installed.stdout}`);
  console.log(installed.stdout.trim());

  const args = [
    "-p",
    "/recapp",
    "--output-format",
    "json",
    "--model",
    values.model,
    "--setting-sources",
    "project",
    "--tools",
    "Bash,Skill,Read",
    "--allowedTools",
    ["recapp start", `${process.execPath} ${CLI} start`, "npx recapp start"].flatMap((command) => [`Bash(${command})`, `Bash(${command} *)`]).join(","),
    "--permission-mode",
    "dontAsk",
    "--strict-mcp-config",
    "--mcp-config",
    JSON.stringify({ mcpServers: {} }),
  ];
  console.log(`claude ${args.slice(0, 2).join(" ")} in ${project}`);
  const run = await runProcess(process.env.RECAPP_CLAUDE_BIN ?? "claude", args, { cwd: project, env, timeoutMs: 5 * 60 * 1000 });
  const seen = (await readFile(calls, "utf8")).trim();
  const result = (() => {
    try {
      return JSON.parse(run.stdout.trim().split("\n").pop() ?? "{}") as { result?: unknown; permission_denials?: { tool_input?: { command?: unknown } }[] };
    } catch {
      return { result: run.stdout.slice(-400) };
    }
  })();
  console.log(`Claude Code answered: ${String(result.result ?? "").replace(/\s+/g, " ").slice(0, 300)}`);
  for (const denial of result.permission_denials ?? []) console.log(`  denied: ${String(denial.tool_input?.command ?? JSON.stringify(denial.tool_input))}`);
  if (!/^start\b/m.test(seen)) throw new Error(`The skill did not make Claude Code run recapp start. It ran: ${seen || "nothing"}\n${run.stderr.slice(-600)}`);
  const session = /^session=(.+)$/m.exec(seen)?.[1] ?? "";
  console.log(`The skill made Claude Code run: recapp ${seen.split("\n")[0]}${session ? `, from session ${session}` : ""}`);
  if (!session) throw new Error("recapp start ran without CLAUDE_CODE_SESSION_ID, so it could not tell which thread called it");
  const transcript = await readFile(await findTranscript(session), "utf8").catch(() => "");
  if (!transcript.includes("RECAPP reads this thread only after you finish")) throw new Error(`The session ${session} does not hold the installed skill's text, so the skill may not be what made it run recapp start`);
  const after = await contents(personal);
  if (after !== before) throw new Error(`The check made a recap in ${personal}, the person's own RECAPP home`);
  const removed = await runProcess(process.execPath, [CLI, "uninstall", "--project"], { cwd: project, env, timeoutMs: 30_000 });
  console.log(removed.stdout.trim());
  const left = await stat(join(project, ".claude", "skills", "recapp", "SKILL.md")).then(
    () => true,
    () => false,
  );
  ok = removed.code === 0 && !left;
  console.log(ok ? "INSTALL CHECK PASSED" : `INSTALL CHECK FAILED: ${left ? "recapp uninstall left the skill in place" : "recapp uninstall failed"}`);
} catch (error) {
  const signal = stoppingSignal();
  console.error(`INSTALL CHECK FAILED: ${signal ? `stopped by ${signal}` : error instanceof Error ? error.message : String(error)}`);
} finally {
  if (isolated) await runProcess(process.execPath, [CLI, "stop"], { cwd: WORK, env: isolated, timeoutMs: 30_000 }).catch(() => null);
  if (root) await rm(root, { recursive: true, force: true });
}
process.exit(exitCode(ok));
