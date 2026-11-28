export function refusalOf(status: number, error: unknown): string {
  const said = typeof error === "string" && error.trim() !== "" ? error : null;
  if (status === 403) return said ?? "RECAPP did not allow this from here.";
  if (status === 404) return said ?? "This is no longer kept by RECAPP.";
  if (status === 409) return said ?? "This cannot be done right now.";
  if (status === 429) return said ?? "There are too many change requests. Send or remove some first.";
  if (status >= 500) return `RECAPP could not do it${said ? `: ${said}` : "."}`;
  return said ?? `RECAPP refused it (${status}).`;
}
