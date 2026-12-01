export interface RunInfo {
  start: string;
  url: string;
  notes: string;
}

export type Listens = (port: number) => boolean | null;

const WEB_SCHEMES = new Set(["http", "https", "ws", "wss"]);
const NOT_THE_PRODUCT = new Set([1433, 3306, 5432, 5672, 6006, 6379, 9092, 9200, 9229, 11211, 27017]);
const LOCAL_ADDRESS = /(?:\b([a-z][a-z0-9+.-]*):\/\/)?(?:[^\s/@]+@)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]):(\d{2,5})\b/gi;
const PORT_FLAG = /(?:^|\s)(?:--port|--listen|-p)(?:=|\s+)(\d{2,5})\b/g;
const PORT_VARIABLE = /\b[A-Z][A-Z0-9_]*PORT=(\d{2,5})\b/g;
const PORTS_IN_WORDS = /\bports?\s+((?:\d{2,5})(?:(?:\s*,\s*|\s+and\s+|\s*&\s*)\d{2,5})*)/gi;

function valid(port: number): boolean {
  return Number.isInteger(port) && port > 0 && port <= 65535 && !NOT_THE_PRODUCT.has(port);
}

function adder(into: Set<number>): (text: string | undefined) => void {
  return (text) => {
    const port = Number(text);
    if (valid(port)) into.add(port);
  };
}

function addresses(text: string, add: (port: string | undefined) => void): void {
  for (const found of text.matchAll(LOCAL_ADDRESS)) {
    if (found[1] === undefined || WEB_SCHEMES.has(found[1].toLowerCase())) add(found[2]);
  }
}

export function portsOf(run: RunInfo, listens: Listens = () => null): number[] {
  const ports = new Set<number>();
  const mentioned = new Set<number>();
  const named = adder(ports);
  const noted = adder(mentioned);
  if (URL.canParse(run.url)) {
    const address = new URL(run.url);
    named(address.port || (address.protocol === "https:" ? "443" : "80"));
  }
  addresses(run.start, named);
  for (const found of run.start.matchAll(PORT_FLAG)) named(found[1]);
  for (const found of run.start.matchAll(PORT_VARIABLE)) named(found[1]);
  addresses(run.notes, noted);
  for (const found of run.notes.matchAll(PORTS_IN_WORDS)) {
    for (const port of (found[1] ?? "").match(/\d{2,5}/g) ?? []) noted(port);
  }
  for (const port of mentioned) {
    if (!ports.has(port) && listens(port) === true) ports.add(port);
  }
  return [...ports].sort((a, b) => a - b);
}

export function manyPorts(run: RunInfo | null | undefined, listens?: Listens): string | null {
  if (!run) return null;
  const ports = portsOf(run, listens);
  if (ports.length < 2) return null;
  const named = `${ports.slice(0, -1).join(", ")} and ${ports[ports.length - 1]}`;
  return `The product uses more than one port (${named}), and only one of them can be put in a frame, so its pages would not reach the rest from another machine`;
}
