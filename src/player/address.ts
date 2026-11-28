export function shownAddress(url: string): string {
  if (url === "" || !URL.canParse(url)) return url;
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}
