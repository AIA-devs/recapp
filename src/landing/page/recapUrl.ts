export function recapUrl(origin: string, id: string | undefined, params: Record<string, string>, viewerKey?: string): string {
  const query = new URLSearchParams(params);
  if (viewerKey) query.set("k", viewerKey);
  const search = query.toString();
  return origin + "/r/" + encodeURIComponent(String(id)) + (search ? "?" + search : "");
}
