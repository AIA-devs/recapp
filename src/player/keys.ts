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
      return target === "control" ? null : "toggle";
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
