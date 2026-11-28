export interface RunInfo {
  start: string;
  url: string;
  notes: string;
}

const WEB_SCHEMES = new Set(["http", "https", "ws", "wss"]);
const NOT_THE_PRODUCT = new Set([1433, 3306, 5432, 5672, 6379, 9092, 9200, 11211, 27017]);
const LOCAL_ADDRESS = /(?:\b([a-z][a-z0-9+.-]*):\/\/)?(?:[^\s/@]+@)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]):(\d{2,5})\b/gi;
const PORT_FLAG = /(?:^|\s)(?:--port|--listen|-p)(?:=|\s+)(\d{2,5})\b/g;
const PORT_VARIABLE = /\b[A-Z][A-Z0-9_]*PORT=(\d{2,5})\b/g;
const PORTS_IN_WORDS = /\bports?\s+((?:\d{2,5})(?:(?:\s*,\s*|\s+and\s+|\s*&\s*)\d{2,5})*)/gi;

function valid(port: number): boolean {
  return Number.isInteger(port) && port > 0 && port <= 65535 && !NOT_THE_PRODUCT.has(port);
}

export function portsOf(run: RunInfo): number[] {
  const ports = new Set<number>();
  const add = (text: string | undefined): void => {
    const port = Number(text);
    if (valid(port)) ports.add(port);
  };
  if (URL.canParse(run.url)) {
    const address = new URL(run.url);
    add(address.port || (address.protocol === "https:" ? "443" : "80"));
  }
  for (const text of [run.start, run.notes]) {
    for (const found of text.matchAll(LOCAL_ADDRESS)) {
      if (found[1] === undefined || WEB_SCHEMES.has(found[1].toLowerCase())) add(found[2]);
    }
  }
  for (const found of run.start.matchAll(PORT_FLAG)) add(found[1]);
  for (const found of run.start.matchAll(PORT_VARIABLE)) add(found[1]);
  for (const found of run.notes.matchAll(PORTS_IN_WORDS)) {
    for (const port of (found[1] ?? "").match(/\d{2,5}/g) ?? []) add(port);
  }
  return [...ports].sort((a, b) => a - b);
}

export function manyPorts(run: RunInfo | null | undefined): string | null {
  if (!run) return null;
  const ports = portsOf(run);
  if (ports.length < 2) return null;
  const named = `${ports.slice(0, -1).join(", ")} and ${ports[ports.length - 1]}`;
  return `The product uses more than one port (${named}), and only one of them can be put in a frame, so its pages would not reach the rest from another machine`;
}
