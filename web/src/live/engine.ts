import type { PlayerController } from "../../../src/player/controller.js";
import { frameAt, type Show } from "../../../src/player/frame.js";
import { INITIAL_STAGE, stepStage, type PlayerCommand, type ShowMoment, type StageEvent, type StageState } from "../../../src/live-stage/machine.js";
import type { InputMessage } from "../../../src/live-stage/messages.js";
import { restoreTarget } from "../../../src/live-stage/target.js";
import { LiveStream, streamUrl } from "./stream";

const NOWHERE: ShowMoment = { time: 0, playing: false, target: null };

export class LiveEngine {
  private state: StageState = INITIAL_STAGE;
  private readonly stream: LiveStream;
  private readonly listeners = new Set<() => void>();
  private readonly frameListeners = new Set<(frame: Blob) => void>();
  private player: PlayerController | null = null;
  private show: Show | null = null;
  private snapshotIds: number[] = [];
  private latest: Blob | null = null;

  constructor(readonly recapId: string) {
    this.stream = new LiveStream(streamUrl(recapId), {
      open: () => this.dispatch({ type: "connected" }),
      close: () => this.dispatch({ type: "disconnected" }),
      status: (status) => this.dispatch({ type: "status", status }),
      refused: (request, reason) => this.dispatch({ type: "refused", request, reason }),
      frame: (frame) => {
        this.latest = frame;
        for (const listener of [...this.frameListeners]) listener(frame);
      },
    });
  }

  readonly getState = (): StageState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  get frame(): Blob | null {
    return this.latest;
  }

  get snapshots(): readonly number[] {
    return this.snapshotIds;
  }

  onFrame(listener: (frame: Blob) => void): () => void {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  attach(player: PlayerController, show: Show): () => void {
    this.player = player;
    this.show = show;
    this.snapshotIds = [...show.snapshots.keys()];
    const stop = player.subscribe(() => {
      const state = player.getState();
      this.dispatch({ type: "show", time: state.time, playing: state.status === "playing" });
    });
    return () => {
      stop();
      if (this.player !== player) return;
      this.player = null;
      this.show = null;
    };
  }

  moment(): ShowMoment {
    const player = this.player;
    const show = this.show;
    if (!player || !show) return NOWHERE;
    const state = player.getState();
    return { time: state.time, playing: state.status === "playing", target: restoreTarget(frameAt(show, state.time).picture, this.snapshotIds) };
  }

  input(input: InputMessage[]): void {
    if (input.length > 0) this.dispatch({ type: "input", input });
  }

  dispatch(event: StageEvent): void {
    const before = this.state;
    const step = stepStage(before, event, event.type === "show" ? NOWHERE : this.moment());
    this.state = step.state;
    for (const message of step.send) this.stream.send(message);
    if (step.player) this.command(step.player);
    if (step.wake) void this.wake();
    if (this.state.mode === "returning") {
      const returned = stepStage(this.state, { type: "returned" }, NOWHERE);
      this.state = returned.state;
    }
    if (this.state !== before) for (const listener of [...this.listeners]) listener();
  }

  destroy(): void {
    this.stream.close();
    this.listeners.clear();
    this.frameListeners.clear();
    this.player = null;
    this.show = null;
  }

  private command(command: PlayerCommand): void {
    const player = this.player;
    if (!player) return;
    if (command.type === "pause") return player.pause();
    if (command.playing) player.playFrom(command.time);
    else player.seek(command.time);
  }

  private async wake(): Promise<void> {
    await fetch(`/api/recaps/${encodeURIComponent(this.recapId)}/live/wake`, { method: "POST", cache: "no-store" }).catch(() => null);
  }
}
