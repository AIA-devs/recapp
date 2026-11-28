import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { CLI, WORK } from "./paths.js";
import { childEnv, exitCode, installShutdown, runProcess, stoppingSignal } from "./processes.js";

const { values } = parseArgs({ options: { model: { type: "string", default: "sonnet" } } });

installShutdown();

const FAKE = `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$RECAPP_FAKE_CALLS"
printf 'session=%s\\n' "\${CLAUDE_CODE_SESSION_ID:-}" >> "$RECAPP_FAKE_CALLS"
echo "RECAPP is preparing a recap of this thread."
echo "Open: http://localhost:4999/r/abcd1234"
echo "It starts once this thread finishes its current turn."
`;

let ok = false;
let root: string | null = null;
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

  const env = childEnv({ PATH: `${bin}:${process.env.PATH ?? ""}`, RECAPP_FAKE_CALLS: calls });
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
    ["recapp start", `${process.execPath} ${CLI} start`].flatMap((command) => [`Bash(${command})`, `Bash(${command} *)`]).join(","),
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
  const removed = await runProcess(process.execPath, [CLI, "uninstall", "--project"], { cwd: project, env, timeoutMs: 30_000 });
  console.log(removed.stdout.trim());
  ok = removed.code === 0;
  console.log(ok ? "INSTALL CHECK PASSED" : "INSTALL CHECK FAILED: uninstall failed");
} catch (error) {
  const signal = stoppingSignal();
  console.error(`INSTALL CHECK FAILED: ${signal ? `stopped by ${signal}` : error instanceof Error ? error.message : String(error)}`);
} finally {
  if (root) await rm(root, { recursive: true, force: true });
}
process.exit(exitCode(ok));
