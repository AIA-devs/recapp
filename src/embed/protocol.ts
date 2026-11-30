import type { Beat, Box } from "../presentation.js";

export const PROTOCOL = 1;
export const DRIVER_PATH = "/__recapp/driver.js";
export const ALIVE_PATH = "/__recapp/alive";
export const STALLED_MARK = "data-recapp-stalled";
export const OUTSIDE_MARK = "data-recapp-outside";
export const AWAY_COOKIE = "recapp_away";
export const DEFAULT_LIMIT_MS = 15_000;
export const ACT_LIMIT_MS = 60_000;

export interface EmbedAddress {
  port?: number;
  path?: string;
}

export interface PageAddress {
  protocol: string;
  hostname: string;
}

export function embedOrigin(page: PageAddress, embed: { port: number }): string {
  const host = page.hostname.includes(":") && !page.hostname.startsWith("[") ? `[${page.hostname}]` : page.hostname;
  return `${page.protocol}//${host}:${embed.port}`;
}

export function embedUrl(page: PageAddress, embed: { port: number }, path = "/"): string {
  return embedOrigin(page, embed) + (path.startsWith("/") ? path : `/${path}`);
}

export type Target = Pick<Beat, "find" | "role" | "query">;
export type Step = Pick<Beat, "text" | "action" | "find" | "role" | "query" | "value">;
export type Pace = "show" | "fast";

export interface ResultScroll {
  afterMs: number;
  durationMs: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Place {
  url: string;
  title: string;
}

export interface ListOption {
  value: string;
  label: string;
  disabled: boolean;
  selected: boolean;
}

export interface NativeList {
  box: Box;
  options: ListOption[];
  chosen: string | null;
  multiple: boolean;
  disabled: boolean;
}

export type LimitKind = "native-list" | "file-dialog" | "picker" | "hover";

export interface Limit {
  kind: LimitKind;
  text: string;
  list: NativeList | null;
}

export interface Found {
  box: Box;
  options: string[] | null;
  list?: NativeList | null;
}

export interface Acted extends Place {
  box: Box | null;
  quiet: boolean;
  navigating: boolean;
  chosen: string | null;
  list?: NativeList | null;
  limit?: Limit | null;
}

export interface Seen extends Place {
  viewport: Size;
  scroll: { x: number; y: number };
  aria: string;
  limit?: Limit | null;
}

export interface SerializedPage extends Place {
  viewport: Size;
  scroll: { x: number; y: number };
  html: string;
}

export interface Commands {
  find: { body: { target: Target; centreMs?: number }; result: Found };
  act: { body: { step: Step; pace: Pace; keyGapMs?: number; result?: ResultScroll }; result: Acted };
  look: { body: object; result: Seen };
  quiet: { body: { limitMs: number }; result: { quiet: boolean } };
  reload: { body: { url: string | null }; result: { navigating: true } };
  serialize: { body: object; result: SerializedPage };
  ping: { body: object; result: object };
  touched: { body: object; result: Touched };
}

export interface Touched {
  before: string | null;
  now: string;
}

export type CommandType = keyof Commands;
export const COMMAND_TYPES: readonly CommandType[] = ["find", "act", "look", "quiet", "reload", "serialize", "ping", "touched"];

export type Command<K extends CommandType = CommandType> = {
  [T in K]: { recapp: typeof PROTOCOL; id: number; type: T } & Commands[T]["body"];
}[K];

export type FailureCode = "not-found" | "covered" | "outside-product" | "unsupported" | "gone" | "timeout" | "failed";

export interface Done<K extends CommandType = CommandType> {
  recapp: typeof PROTOCOL;
  id: number;
  ok: true;
  result: Commands[K]["result"];
}

export interface Failed {
  recapp: typeof PROTOCOL;
  id: number;
  ok: false;
  code: FailureCode;
  error: string;
}

export type Answer<K extends CommandType = CommandType> = Done<K> | Failed;

export type ViewerInput = "pointer" | "key" | "wheel" | "space";

export interface ViewerPress {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  repeat: boolean;
}

export function viewerPressOf(raw: unknown): ViewerPress | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.key !== "string" || value.key === "" || value.key.length > 40) return null;
  const flags = ["shiftKey", "altKey", "ctrlKey", "metaKey", "repeat"] as const;
  if (flags.some((flag) => typeof value[flag] !== "boolean")) return null;
  return { key: value.key, shiftKey: value.shiftKey === true, altKey: value.altKey === true, ctrlKey: value.ctrlKey === true, metaKey: value.metaKey === true, repeat: value.repeat === true };
}

export type DriverEvent =
  | ({ recapp: typeof PROTOCOL; event: "ready" } & Place)
  | ({ recapp: typeof PROTOCOL; event: "moved" } & Place)
  | { recapp: typeof PROTOCOL; event: "leaving" }
  | { recapp: typeof PROTOCOL; event: "outside"; url: string }
  | { recapp: typeof PROTOCOL; event: "stalled"; url: string; reason: string }
  | { recapp: typeof PROTOCOL; event: "typed"; id: number; key: string }
  | { recapp: typeof PROTOCOL; event: "viewer"; input: ViewerInput; press?: ViewerPress };

export type DriverEventName = DriverEvent["event"];
export type DriverMessage = Answer | DriverEvent;

export class DriverFailure extends Error {
  constructor(
    readonly code: FailureCode,
    message: string,
  ) {
    super(message);
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text = (value: unknown): value is string => typeof value === "string";
const FAILURE_CODES: readonly string[] = ["not-found", "covered", "outside-product", "unsupported", "gone", "timeout", "failed"];
const VIEWER_INPUTS: readonly string[] = ["pointer", "key", "wheel", "space"];

export function isCommand(value: unknown): value is Command {
  return record(value) && value.recapp === PROTOCOL && Number.isInteger(value.id) && text(value.type) && (COMMAND_TYPES as readonly string[]).includes(value.type);
}

export function isAnswer(value: unknown): value is Answer {
  if (!record(value) || value.recapp !== PROTOCOL || !Number.isInteger(value.id)) return false;
  if (value.ok === true) return record(value.result);
  return value.ok === false && text(value.error) && text(value.code) && FAILURE_CODES.includes(value.code);
}

export function isDriverEvent(value: unknown): value is DriverEvent {
  if (!record(value) || value.recapp !== PROTOCOL) return false;
  switch (value.event) {
    case "ready":
    case "moved":
      return text(value.url) && text(value.title);
    case "leaving":
      return true;
    case "outside":
      return text(value.url);
    case "stalled":
      return text(value.url) && text(value.reason);
    case "typed":
      return Number.isInteger(value.id) && text(value.key);
    case "viewer":
      return text(value.input) && VIEWER_INPUTS.includes(value.input);
    default:
      return false;
  }
}

export interface Sender {
  origin: string;
  source: unknown;
}

export function fromFrame(event: Sender, origin: string, frameWindow: unknown): boolean {
  return event.origin === origin && frameWindow !== null && frameWindow !== undefined && event.source === frameWindow;
}

interface Waiting {
  type: CommandType;
  resolve(result: unknown): void;
  reject(error: DriverFailure): void;
  timer: ReturnType<typeof setTimeout>;
}

const GONE: Acted = Object.freeze({ box: null, quiet: false, navigating: true, chosen: null, url: "", title: "" });

export class DriverLink {
  private nextId = 1;
  private readonly waiting = new Map<number, Waiting>();

  constructor(private readonly post: (command: Command) => void) {}

  get pending(): number {
    return this.waiting.size;
  }

  send<K extends CommandType>(type: K, body: Commands[K]["body"], limitMs: number = type === "act" ? ACT_LIMIT_MS : DEFAULT_LIMIT_MS): Promise<Commands[K]["result"]> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.waiting.delete(id)) reject(new DriverFailure("timeout", `The page did not answer "${type}" in ${Math.round(limitMs / 1000)} s`));
      }, limitMs);
      this.waiting.set(id, { type, resolve: resolve as (result: unknown) => void, reject, timer });
      try {
        this.post({ ...body, recapp: PROTOCOL, id, type } as Command);
      } catch (error) {
        this.settle(id)?.reject(new DriverFailure("gone", error instanceof Error ? error.message : String(error)));
      }
    });
  }

  receive(data: unknown): DriverEvent | null {
    if (isAnswer(data)) {
      const waiting = this.settle(data.id);
      if (!waiting) return null;
      if (data.ok) waiting.resolve(data.result);
      else waiting.reject(new DriverFailure(data.code, data.error));
      return null;
    }
    if (!isDriverEvent(data)) return null;
    if (data.event === "leaving") this.left();
    return data;
  }

  drop(reason = "The page is gone"): void {
    for (const id of [...this.waiting.keys()]) this.settle(id)?.reject(new DriverFailure("gone", reason));
  }

  private left(): void {
    for (const [id, waiting] of [...this.waiting]) {
      this.settle(id);
      if (waiting.type === "act") waiting.resolve({ ...GONE });
      else if (waiting.type === "reload") waiting.resolve({ navigating: true });
      else waiting.reject(new DriverFailure("gone", "The page went to another address before it answered"));
    }
  }

  private settle(id: number): Waiting | null {
    const waiting = this.waiting.get(id);
    if (!waiting) return null;
    this.waiting.delete(id);
    clearTimeout(waiting.timer);
    return waiting;
  }
}
