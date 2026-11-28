import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { WorkPermissions } from "./types.js";

export const WORK_TOOLS = ["Bash", "Read", "Edit", "Write", "Glob", "Grep", "NotebookEdit", "TodoWrite", "TaskOutput", "TaskStop"];
export const WORK_MODES = new Set(["acceptEdits", "auto"]);
export const FALLBACK_MODE = "acceptEdits";
const KNOWN_MODES = new Set(["acceptEdits", "auto", "bypassPermissions", "default", "dontAsk", "plan", "manual"]);
const RULE_LISTS = ["allow", "deny", "ask", "additionalDirectories"];

const DOES: Record<string, string> = {
  auto: "It can edit files in the project and run commands. Claude Code checks each action before it runs and refuses the ones it finds risky, and your allow and deny rules apply.",
  acceptEdits: "It can create and edit files in the project. It can run a command, such as the tests or the product, only where your Claude Code settings allow that command, so it may not be able to check its work.",
};

export function managedSettingsPath(platform: NodeJS.Platform = process.platform): string {
  if (platform === "darwin") return "/Library/Application Support/ClaudeCode/managed-settings.json";
  if (platform === "win32") return "C:\\ProgramData\\ClaudeCode\\managed-settings.json";
  return "/etc/claude-code/managed-settings.json";
}

export function settingsPaths(cwd: string, configDir: string = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude")): string[] {
  return [managedSettingsPath(), join(cwd, ".claude", "settings.local.json"), join(cwd, ".claude", "settings.json"), join(configDir, "settings.json")];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validSettings(raw: string | null): Record<string, unknown> | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(parsed)) return null;
  const permissions = parsed.permissions;
  if (permissions === undefined) return parsed;
  if (!isObject(permissions)) return null;
  if (permissions.defaultMode !== undefined && (typeof permissions.defaultMode !== "string" || !KNOWN_MODES.has(permissions.defaultMode))) return null;
  for (const list of RULE_LISTS) {
    const value = permissions[list];
    if (value !== undefined && !(Array.isArray(value) && value.every((item) => typeof item === "string"))) return null;
  }
  return parsed;
}

export function defaultModeOf(raw: string | null): string | null {
  const permissions = validSettings(raw)?.permissions;
  return isObject(permissions) && typeof permissions.defaultMode === "string" ? permissions.defaultMode : null;
}

export function workingMode(modes: (string | null)[]): WorkPermissions {
  const configured = modes.find((mode) => mode !== null) ?? null;
  const mode = configured !== null && WORK_MODES.has(configured) ? configured : FALLBACK_MODE;
  const why =
    configured === null
      ? "Your Claude Code settings name no default permission mode, so an agent RECAPP starts or continues works in acceptEdits mode."
      : configured === mode
        ? `An agent RECAPP starts or continues works in ${mode} mode, your default in Claude Code.`
        : configured === "bypassPermissions"
          ? "Your default in Claude Code is bypassPermissions, which RECAPP never uses for changes, so an agent RECAPP starts or continues works in acceptEdits mode."
          : `Your default in Claude Code is ${configured}, which does not let it change files, so an agent RECAPP starts or continues works in acceptEdits mode.`;
  return { mode, summary: `${why} ${DOES[mode]} Nothing waits for an approval: whatever would ask for one is refused at once.` };
}

export async function workPermissions(cwd: string, paths: string[] = settingsPaths(cwd)): Promise<WorkPermissions> {
  const files = await Promise.all(paths.map((path) => readFile(path, "utf8").catch(() => null)));
  return workingMode(files.map(defaultModeOf));
}
