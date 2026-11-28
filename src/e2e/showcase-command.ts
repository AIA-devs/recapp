import type { Recap } from "../recap.js";

export const SHOWCASE_DEFAULT_PORT = 4890;

function quoted(value: string): string {
  return /^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replace(/'/g, `'\\''`)}'`;
}

export function showcaseCommand(home: string, cli: string, node = process.execPath): string {
  return `env -u RECAPP_PUBLIC_URL -u RECAPP_MODEL RECAPP_HOME=${quoted(home)} RECAPP_HOST=127.0.0.1 RECAPP_PORT="\${PORT:-${SHOWCASE_DEFAULT_PORT}}" ${quoted(node)} ${quoted(cli)} serve`;
}

export function finishedRecap(recaps: Recap[], exists: (path: string) => boolean): Recap | null {
  const ready = recaps.filter((recap) => recap.stages.length > 0 && recap.stages.every((stage) => stage.status === "done") && exists(recap.session.cwd));
  return ready.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}
