export function noPage(url: string): boolean {
  return URL.canParse(url) && !/^https?:$/.test(new URL(url).protocol);
}

export function shownAddress(url: string): string {
  if (url === "" || noPage(url)) return "";
  if (!URL.canParse(url)) return url;
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}
