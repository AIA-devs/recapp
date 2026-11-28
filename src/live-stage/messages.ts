import type { LiveStatus } from "../live/status.js";
import type { PagePoint, Size } from "./point.js";

export type PointerAction = "move" | "down" | "up" | "wheel";

export interface PointerMessage {
  type: "pointer";
  action: PointerAction;
  x: number;
  y: number;
  button: number;
  deltaX: number;
  deltaY: number;
}

export interface KeyMessage {
  type: "key";
  action: "down" | "up";
  key: string;
  code: string;
  shift: boolean;
  control: boolean;
  alt: boolean;
  meta: boolean;
}

export interface TextMessage {
  type: "text";
  text: string;
}

export interface RestoreMessage {
  type: "restore";
  snapshotId: number;
}

export type InputMessage = PointerMessage | KeyMessage | TextMessage;
export type ClientMessage = InputMessage | RestoreMessage;

export interface WheelLike {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
}

export interface KeyPressLike {
  key: string;
  code: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  isComposing?: boolean;
}

export interface TypedInput {
  inputType: string;
  data: string | null;
}

export type PressPlan = { kind: "send"; message: KeyMessage } | { kind: "paste" } | { kind: "browser" } | { kind: "ignore" };

export const MAX_TEXT = 10_000;
export const LINE_PX = 40;
export const TAP_SLOP_PX = 8;
export const ESCAPE_TWICE_MS = 600;
const MAX_KEY = 40;
const MAX_WHEEL = 20_000;
const UNSENT_KEYS = new Set(["Unidentified", "Process", "Dead"]);
const BROWSER_KEYS = new Set(["F5", "F6", "F11", "F12"]);
const BROWSER_CODES = new Set(["KeyR", "KeyF", "KeyG", "KeyP", "KeyS", "KeyL", "KeyT", "KeyN", "KeyW", "KeyH", "KeyJ", "KeyD", "KeyO", "KeyU", "KeyQ"]);
const BROWSER_SHIFT_CODES = new Set(["KeyR", "KeyG", "KeyT", "KeyN", "KeyW", "KeyI", "KeyJ", "KeyC", "KeyB", "Delete"]);
const BROWSER_SYMBOLS = new Set(["+", "=", "-", "_", "0", "[", "]", ",", "Tab", "PageUp", "PageDown", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function buttonOf(button: number): number {
  return button === 1 || button === 2 ? button : 0;
}

export function pointerMessage(action: "move" | "down" | "up", at: PagePoint, button = 0): PointerMessage {
  return { type: "pointer", action, x: at.x, y: at.y, button: buttonOf(button), deltaX: 0, deltaY: 0 };
}

export function clickMessages(at: PagePoint): PointerMessage[] {
  return [pointerMessage("move", at), pointerMessage("down", at), pointerMessage("up", at)];
}

function wheelAt(at: PagePoint, deltaX: number, deltaY: number): PointerMessage | null {
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY) || (deltaX === 0 && deltaY === 0)) return null;
  return {
    type: "pointer",
    action: "wheel",
    x: at.x,
    y: at.y,
    button: 0,
    deltaX: clamp(deltaX, -MAX_WHEEL, MAX_WHEEL),
    deltaY: clamp(deltaY, -MAX_WHEEL, MAX_WHEEL),
  };
}

export function wheelMessage(at: PagePoint, wheel: WheelLike, page: Size): PointerMessage | null {
  const unit = wheel.deltaMode === 1 ? LINE_PX : wheel.deltaMode === 2 ? page.height : 1;
  return wheelAt(at, wheel.deltaX * unit, wheel.deltaY * unit);
}

export function isPaste(press: KeyPressLike): boolean {
  const key = press.key.toLowerCase();
  if ((press.ctrlKey || press.metaKey) && !press.altKey && key === "v") return true;
  return press.shiftKey && !press.ctrlKey && !press.metaKey && press.key === "Insert";
}

export function isBrowserShortcut(press: KeyPressLike): boolean {
  if (BROWSER_KEYS.has(press.key)) return true;
  const primary = press.ctrlKey || press.metaKey;
  if (press.altKey && !primary && !press.shiftKey && press.key.toLowerCase() === "d") return true;
  if (!primary) return false;
  if (press.altKey) return press.metaKey && (press.code === "KeyI" || press.code === "KeyJ" || press.code === "KeyC");
  if (press.shiftKey) return BROWSER_SHIFT_CODES.has(press.code) || BROWSER_SYMBOLS.has(press.key);
  return BROWSER_CODES.has(press.code) || BROWSER_SYMBOLS.has(press.key);
}

export function planPress(press: KeyPressLike, action: "down" | "up"): PressPlan {
  if (press.isComposing || press.key === "" || press.key.length > MAX_KEY || UNSENT_KEYS.has(press.key)) return { kind: "ignore" };
  if (isPaste(press)) return { kind: "paste" };
  if (isBrowserShortcut(press)) return { kind: "browser" };
  return {
    kind: "send",
    message: {
      type: "key",
      action,
      key: press.key,
      code: press.code.length > MAX_KEY ? "" : press.code,
      shift: press.shiftKey,
      control: press.ctrlKey,
      alt: press.altKey,
      meta: press.metaKey,
    },
  };
}

export function textMessages(text: string): TextMessage[] {
  const plain = text.replace(/\r\n?/g, "\n");
  const messages: TextMessage[] = [];
  let chunk = "";
  for (const character of plain) {
    if (chunk.length + character.length > MAX_TEXT) {
      messages.push({ type: "text", text: chunk });
      chunk = "";
    }
    chunk += character;
  }
  if (chunk !== "") messages.push({ type: "text", text: chunk });
  return messages;
}

export function keyPress(key: string, code: string): KeyMessage[] {
  const down: KeyMessage = { type: "key", action: "down", key, code, shift: false, control: false, alt: false, meta: false };
  return [down, { ...down, action: "up" }];
}

export function planTyped(input: TypedInput): InputMessage[] {
  switch (input.inputType) {
    case "insertText":
    case "insertReplacementText":
      return textMessages(input.data ?? "");
    case "insertLineBreak":
    case "insertParagraph":
      return keyPress("Enter", "Enter");
    case "deleteContentBackward":
    case "deleteWordBackward":
    case "deleteSoftLineBackward":
      return keyPress("Backspace", "Backspace");
    case "deleteContentForward":
    case "deleteWordForward":
      return keyPress("Delete", "Delete");
    default:
      return [];
  }
}

export function bytesOf(message: ClientMessage): number {
  return new TextEncoder().encode(JSON.stringify(message)).length;
}

export function touches(message: InputMessage): boolean {
  if (message.type === "pointer") return message.action === "down" || message.action === "wheel";
  if (message.type === "key") return message.action === "down";
  return true;
}

export function isEscapeTwice(press: KeyPressLike, lastEscapeAt: number | null, now: number): boolean {
  if (press.key !== "Escape" || press.shiftKey || press.ctrlKey || press.altKey || press.metaKey) return false;
  return lastEscapeAt !== null && now - lastEscapeAt >= 0 && now - lastEscapeAt <= ESCAPE_TWICE_MS;
}

export class TouchGesture {
  private dragging = false;
  private lastX: number;
  private lastY: number;

  constructor(
    private readonly startX: number,
    private readonly startY: number,
    readonly at: PagePoint,
    private readonly scale: number,
  ) {
    this.lastX = startX;
    this.lastY = startY;
  }

  get dragged(): boolean {
    return this.dragging;
  }

  move(clientX: number, clientY: number): PointerMessage | null {
    if (!this.dragging && Math.hypot(clientX - this.startX, clientY - this.startY) < TAP_SLOP_PX) return null;
    this.dragging = true;
    if (!(this.scale > 0)) return null;
    const deltaX = (this.lastX - clientX) / this.scale;
    const deltaY = (this.lastY - clientY) / this.scale;
    this.lastX = clientX;
    this.lastY = clientY;
    return wheelAt(this.at, deltaX, deltaY);
  }

  end(): PointerMessage[] {
    return this.dragging ? [] : clickMessages(this.at);
  }
}

export function collapse(queue: InputMessage[], message: InputMessage): void {
  const last = queue[queue.length - 1];
  if (message.type === "pointer" && last?.type === "pointer" && message.action === last.action) {
    if (message.action === "move") {
      queue[queue.length - 1] = message;
      return;
    }
    if (message.action === "wheel" && message.x === last.x && message.y === last.y) {
      queue[queue.length - 1] = {
        ...message,
        deltaX: clamp(last.deltaX + message.deltaX, -MAX_WHEEL, MAX_WHEEL),
        deltaY: clamp(last.deltaY + message.deltaY, -MAX_WHEEL, MAX_WHEEL),
      };
      return;
    }
  }
  queue.push(message);
}

export type ServerMessage = { type: "status"; status: LiveStatus } | { type: "refused"; request: string; reason: string };

const STATES = new Set<string>(["asleep", "waking", "ready", "restoring", "failed"]);

function textOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function parseServerMessage(raw: string): ServerMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const message = data as Record<string, unknown>;
  if (message.type === "refused") {
    return { type: "refused", request: textOrNull(message.request) ?? "", reason: textOrNull(message.reason) || "The live page refused the request" };
  }
  if (message.type !== "status" || typeof message.state !== "string" || !STATES.has(message.state)) return null;
  const snapshotId = typeof message.snapshotId === "number" && Number.isInteger(message.snapshotId) ? message.snapshotId : null;
  const status: LiveStatus = {
    state: message.state as LiveStatus["state"],
    snapshotId,
    offScript: message.offScript === true,
    url: textOrNull(message.url),
    warning: textOrNull(message.warning),
    error: textOrNull(message.error),
  };
  const embed = message.embed as { port?: unknown } | null | undefined;
  if (embed && typeof embed.port === "number" && Number.isInteger(embed.port) && embed.port > 0 && embed.port < 65536) status.embed = { port: embed.port };
  const problem = textOrNull(message.embedProblem);
  if (problem) status.embedProblem = problem;
  return { type: "status", status };
}
