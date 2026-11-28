import { VIEWPORT } from "../presentation.js";

export type Button = "left" | "middle" | "right";

export interface PointerInput {
  type: "pointer";
  action: "move" | "down" | "up" | "wheel";
  x: number;
  y: number;
  button: Button;
  deltaX: number;
  deltaY: number;
}

export interface KeyInput {
  type: "key";
  action: "down" | "up";
  key: string;
  code: string;
  shift: boolean;
  control: boolean;
  alt: boolean;
  meta: boolean;
}

export interface TextInput {
  type: "text";
  text: string;
}

export type Input = PointerInput | KeyInput | TextInput;
export type ClientMessage = Input | { type: "restore"; snapshotId: number };

export const MAX_QUEUED_INPUTS = 500;
const MAX_TEXT = 10_000;
const MAX_KEY = 40;
const MAX_WHEEL = 20_000;
const BUTTONS: Button[] = ["left", "middle", "right"];
const DOUBLE_CLICK_MS = 500;
const DOUBLE_CLICK_DISTANCE = 6;

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function delta(value: unknown): number | null {
  if (value === undefined) return 0;
  return finite(value) ? clamp(value, -MAX_WHEEL, MAX_WHEEL) : null;
}

function flag(value: unknown): boolean | null {
  if (value === undefined) return false;
  return typeof value === "boolean" ? value : null;
}

export function parseMessage(raw: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const message = data as Record<string, unknown>;

  if (message.type === "restore") {
    const id = message.snapshotId;
    return typeof id === "number" && Number.isInteger(id) && id >= 0 ? { type: "restore", snapshotId: id } : null;
  }

  if (message.type === "pointer") {
    const { action, x, y } = message;
    if (action !== "move" && action !== "down" && action !== "up" && action !== "wheel") return null;
    if (!finite(x) || !finite(y)) return null;
    const button = message.button === undefined ? "left" : typeof message.button === "number" ? BUTTONS[message.button] : undefined;
    const deltaX = delta(message.deltaX);
    const deltaY = delta(message.deltaY);
    if (!button || deltaX === null || deltaY === null) return null;
    return { type: "pointer", action, x: clamp(x, 0, VIEWPORT.width), y: clamp(y, 0, VIEWPORT.height), button, deltaX, deltaY };
  }

  if (message.type === "key") {
    const { action, key } = message;
    const code = message.code ?? "";
    if (action !== "down" && action !== "up") return null;
    if (typeof key !== "string" || key === "" || key.length > MAX_KEY) return null;
    if (typeof code !== "string" || code.length > MAX_KEY) return null;
    const shift = flag(message.shift);
    const control = flag(message.control);
    const alt = flag(message.alt);
    const meta = flag(message.meta);
    if (shift === null || control === null || alt === null || meta === null) return null;
    return { type: "key", action, key, code, shift, control, alt, meta };
  }

  if (message.type === "text") {
    const text = message.text;
    return typeof text === "string" && text !== "" && text.length <= MAX_TEXT ? { type: "text", text } : null;
  }

  return null;
}

export function leavesScript(input: Input): boolean {
  if (input.type === "pointer") return input.action === "down" || input.action === "wheel";
  if (input.type === "key") return input.action === "down";
  return true;
}

export function queueInput(queue: Input[], input: Input): boolean {
  const last = queue[queue.length - 1];
  if (input.type === "pointer" && last?.type === "pointer" && input.action === last.action) {
    if (input.action === "move") {
      queue[queue.length - 1] = input;
      return true;
    }
    if (input.action === "wheel") {
      queue[queue.length - 1] = {
        ...input,
        deltaX: clamp(last.deltaX + input.deltaX, -MAX_WHEEL, MAX_WHEEL),
        deltaY: clamp(last.deltaY + input.deltaY, -MAX_WHEEL, MAX_WHEEL),
      };
      return true;
    }
  }
  if (queue.length >= MAX_QUEUED_INPUTS) return false;
  queue.push(input);
  return true;
}

export interface Press {
  at: number;
  x: number;
  y: number;
  button: Button;
  count: number;
}

export function nextPress(previous: Press | null, at: number, x: number, y: number, button: Button): Press {
  const repeats =
    previous !== null &&
    previous.button === button &&
    at - previous.at <= DOUBLE_CLICK_MS &&
    Math.hypot(x - previous.x, y - previous.y) <= DOUBLE_CLICK_DISTANCE;
  return { at, x, y, button, count: repeats ? previous.count + 1 : 1 };
}

export const MODIFIERS = ["Shift", "Control", "Alt", "Meta"] as const;
export type Modifier = (typeof MODIFIERS)[number];

export function modifierChanges(held: { has(name: string): boolean }, input: KeyInput): { press: Modifier[]; release: Modifier[] } {
  const wanted: Record<Modifier, boolean> = { Shift: input.shift, Control: input.control, Alt: input.alt, Meta: input.meta };
  const press: Modifier[] = [];
  const release: Modifier[] = [];
  for (const modifier of MODIFIERS) {
    if (input.key === modifier) continue;
    if (wanted[modifier] && !held.has(modifier)) press.push(modifier);
    if (!wanted[modifier] && held.has(modifier)) release.push(modifier);
  }
  return { press, release };
}

const UNTYPABLE = new Set(["Dead", "Unidentified", "Process", "AltGraph"]);
const PLAIN = /^[a-z0-9]$/i;

export function forPlatform(input: KeyInput, platform: NodeJS.Platform = process.platform): KeyInput {
  if (platform === "darwin") return input;
  const key = input.key === "Meta" ? "Control" : input.key;
  const code = input.code.replace(/^Meta(Left|Right)$/, "Control$1");
  if (!input.meta && key === input.key) return input;
  return { ...input, key, code, control: input.control || input.meta, meta: false };
}

export function keyPlan(input: KeyInput): { names: string[]; text: string | null } {
  if (UNTYPABLE.has(input.key)) return { names: [], text: null };
  const printable = [...input.key].length === 1;
  const composed = printable && input.control && input.alt && !input.meta && !PLAIN.test(input.key);
  if (composed) return { names: [], text: input.key };
  const shortcut = input.control || input.meta;
  if (printable && !shortcut) return { names: [input.key], text: input.key };
  return { names: [input.key, input.code].filter((name) => name !== ""), text: null };
}

export class Budget {
  private windowStart = 0;
  private used = 0;

  constructor(
    private readonly bytesPerSecond: number,
    private readonly now: () => number = Date.now,
  ) {}

  take(bytes: number): boolean {
    const at = this.now();
    if (at - this.windowStart >= 1000) {
      this.windowStart = at;
      this.used = 0;
    }
    if (this.used + bytes > this.bytesPerSecond) return false;
    this.used += bytes;
    return true;
  }
}

export function requestOf(raw: string): string {
  try {
    const type = (JSON.parse(raw) as { type?: unknown } | null)?.type;
    return typeof type === "string" && type.length <= 20 ? type : "unknown";
  } catch {
    return "unknown";
  }
}
