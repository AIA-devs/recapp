import type { PlayerController } from "./controller.js";

export type KeyTarget = "text" | "control" | "page";

export type PlayerAction = "toggle" | "play" | "nextBeat" | "previousBeat" | "nextPoint" | "previousPoint";

export interface KeyPress {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  repeat: boolean;
}

export function actionForKey(press: KeyPress, target: KeyTarget): PlayerAction | null {
  if (press.repeat || press.altKey || press.ctrlKey || press.metaKey || target === "text") return null;
  switch (press.key) {
    case " ":
    case "k":
    case "K":
      return "toggle";
    case "Enter":
      return target === "control" ? null : "play";
    case "ArrowRight":
      return press.shiftKey ? "nextPoint" : "nextBeat";
    case "ArrowLeft":
      return press.shiftKey ? "previousPoint" : "previousBeat";
    default:
      return null;
  }
}

const NOT_TYPED = new Set(["button", "submit", "reset", "checkbox", "radio", "range", "color", "file", "image"]);

export function typedInto(tag: string, type: string | null, editable: boolean): boolean {
  if (editable) return true;
  const name = tag.toUpperCase();
  if (name === "TEXTAREA" || name === "SELECT") return true;
  return name === "INPUT" && !NOT_TYPED.has((type ?? "text").toLowerCase());
}

export function togglesOnSpace(press: KeyPress, typing: boolean): boolean {
  return press.key === " " && !typing && !press.altKey && !press.ctrlKey && !press.metaKey;
}

export function runAction(player: PlayerController, action: PlayerAction): void {
  switch (action) {
    case "toggle":
      return player.toggle();
    case "play":
      return player.play();
    case "nextBeat":
      return player.nextBeat();
    case "previousBeat":
      return player.previousBeat();
    case "nextPoint":
      return player.nextPoint();
    case "previousPoint":
      return player.previousPoint();
  }
}
