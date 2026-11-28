import type { PlayerController } from "../../../src/player/controller.js";

export interface ReturnPoint {
  readonly time: number | null;
  leave(time: number): void;
  back(): void;
}

export function playerReturnPoint(player: PlayerController): ReturnPoint {
  let time: number | null = null;
  return {
    get time() {
      return time;
    },
    leave(at) {
      time = at;
      player.pause();
    },
    back() {
      const at = time;
      time = null;
      if (at === null) player.play();
      else player.playFrom(at);
    },
  };
}
