import type { PlayerController, PlayerStatus } from "./controller.js";

export type KeyTarget = "text" | "control" | "page";

export type PlayerAction = "toggle" | "play" | "proceed" | "nextBeat" | "previousBeat" | "nextPoint" | "previousPoint";

export interface KeyPress {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  repeat: boolean;
}

export function actionForKey(press: KeyPress, target: KeyTarget, status: PlayerStatus): PlayerAction | null {
  if (press.repeat || press.altKey || press.ctrlKey || press.metaKey || target === "text") return null;
  const waiting = status === "waiting";
  switch (press.key) {
    case " ":
      return target === "control" ? null : "toggle";
    case "k":
    case "K":
      return "toggle";
    case "Enter":
      if (target === "control") return null;
      return waiting ? "proceed" : "play";
    case "ArrowRight":
      return press.shiftKey || waiting ? "nextPoint" : "nextBeat";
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
    case "proceed":
      return player.proceed();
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
