import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

export const WORK_TOOLS = ["Bash", "Read", "Edit", "Write", "Glob", "Grep", "NotebookEdit", "TodoWrite", "TaskOutput", "TaskStop"];
export const EDITING_MODES = new Set(["acceptEdits", "auto", "bypassPermissions"]);
export const FALLBACK_MODE = "acceptEdits";

export function managedSettingsPath(platform: NodeJS.Platform = process.platform): string {
  if (platform === "darwin") return "/Library/Application Support/ClaudeCode/managed-settings.json";
  if (platform === "win32") return "C:\\ProgramData\\ClaudeCode\\managed-settings.json";
  return "/etc/claude-code/managed-settings.json";
}

export function settingsPaths(cwd: string, configDir: string = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude")): string[] {
  return [managedSettingsPath(), join(cwd, ".claude", "settings.local.json"), join(cwd, ".claude", "settings.json"), join(configDir, "settings.json")];
}

export function defaultModeOf(raw: string | null): string | null {
  if (raw === null) return null;
  try {
    const mode = (JSON.parse(raw) as { permissions?: { defaultMode?: unknown } } | null)?.permissions?.defaultMode;
    return typeof mode === "string" && mode.trim() !== "" ? mode.trim() : null;
  } catch {
    return null;
  }
}

export function workingMode(modes: (string | null)[]): string {
  const configured = modes.find((mode) => mode !== null) ?? null;
  return configured !== null && EDITING_MODES.has(configured) ? configured : FALLBACK_MODE;
}

export async function workPermissionMode(cwd: string, paths: string[] = settingsPaths(cwd)): Promise<string> {
  const files = await Promise.all(paths.map((path) => readFile(path, "utf8").catch(() => null)));
  return workingMode(files.map(defaultModeOf));
}
