import type { LiveStatus } from "../../../src/live/status.js";
import { INITIAL_STAGE, stepStage, type PlayerCommand, type ShowMoment, type StageEvent, type StageState } from "../../../src/live-stage/machine.js";
import { bytesOf, type ClientMessage, type InputMessage } from "../../../src/live-stage/messages.js";
import { Follower } from "../../../src/live-stage/follow.js";
import { Pacer } from "../../../src/live-stage/pacer.js";
import { restoreTarget, type ShowStep } from "../../../src/live-stage/target.js";
import type { PlayerController } from "../../../src/player/controller.js";
import { frameAt, type Show } from "../../../src/player/frame.js";
import type { ReturnPoint } from "../../../src/player/returnPoint.js";
import { actingTarget, aimingAt, centreMs, stepTiming, type FrameStep } from "../../../src/live-stage/embed.js";
import { FrameChannel } from "./channel";
import { EmbeddedFrame } from "./embedded";
import { LiveStream, streamUrl } from "./stream";

const NOWHERE: ShowMoment = { time: 0, playing: false, target: null, exact: false };
const POLL_MS = 2000;
const LOST_AFTER = 2;
export const GOING_LIMIT_MS = 120_000;
const KEEP_MS = 60_000;

interface Attached {
  player: PlayerController;
  show: Show;
  steps: ShowStep[];
  returnPoint: ReturnPoint;
}

interface Frame {
  seq: number;
  blob: Blob;
}

function visible(): boolean {
  return document.visibilityState === "visible";
}

export class LiveEngine {
  private state: StageState = INITIAL_STAGE;
  private stream: LiveStream | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly frameListeners = new Set<() => void>();
  private attached: Attached | null = null;
  private started = false;
  private destroyed = false;
  private hidden = false;
  private polling: ReturnType<typeof setTimeout> | null = null;
  private pollAbort: AbortController | null = null;
  private outbox: ClientMessage[] = [];
  private pacer = new Pacer(performance.now());
  private sending: ReturnType<typeof setTimeout> | null = null;
  private deadline: { progress: number; timer: ReturnType<typeof setTimeout> } | null = null;
  private seq = 0;
  private latest: Frame | null = null;
  private drawFrom = 0;
  private looks = new Map<number, boolean>();
  private readonly follower = new Follower();
  readonly embed: EmbeddedFrame;
  private keeping: ReturnType<typeof setInterval> | null = null;
  private channel: FrameChannel | null = null;
  private misses = 0;

  constructor(readonly recapId: string) {
    this.embed = new EmbeddedFrame({
      leave: () => {
        const attached = this.attached;
        if (attached) this.command({ type: "leave", time: attached.player.getState().time });
      },
      back: () => this.command({ type: "back" }),
      wake: () => void fetch(this.url("/wake"), { method: "POST", cache: "no-store" }).catch(() => null),
      putBack: () => this.putBack(),
      otherWay: () => this.dispatch({ type: "open" }),
      key: (press) => document.dispatchEvent(new KeyboardEvent("keydown", { ...press, bubbles: true, cancelable: true })),
    });
    this.embed.subscribe(() => {
      this.syncKeep();
      this.syncChannel();
    });
    document.addEventListener("visibilitychange", this.sync);
    window.addEventListener("pagehide", this.hide);
    window.addEventListener("pageshow", this.sync);
  }

  readonly getState = (): StageState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  get steps(): readonly ShowStep[] {
    return this.attached?.steps ?? [];
  }

  get frame(): Blob | null {
    return this.latest && this.latest.seq >= this.drawFrom ? this.latest.blob : null;
  }

  get streaming(): boolean {
    return this.stream !== null;
  }

  onFrame(listener: () => void): () => void {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  start(): void {
    if (this.started || this.destroyed) return;
    this.started = true;
    void fetch(this.url("/wake"), { method: "POST", cache: "no-store" }).catch(() => null);
    this.sync();
  }

  attach(player: PlayerController, show: Show, steps: ShowStep[], returnPoint: ReturnPoint, beats: FrameStep[] | null = null): () => void {
    const attached: Attached = { player, show, steps, returnPoint };
    this.attached = attached;
    this.embed.setShow(beats);
    const stop = player.subscribe(() => {
      const state = player.getState();
      if (state.status === "playing") this.embed.release();
      this.dispatch({ type: "show", time: state.time, playing: state.status === "playing" });
      this.followShow();
    });
    this.embed.update(this.state.status);
    this.followShow();
    return () => {
      stop();
      if (this.attached === attached) this.attached = null;
    };
  }

  private embedded(): boolean {
    return this.embed.usable;
  }

  private syncChannel(): void {
    const wanted = this.started && !this.destroyed && !this.hidden && this.embed.usable;
    if (wanted && !this.channel) this.channel = new FrameChannel(`${streamUrl(this.recapId)}?role=frame`, this.url("/paged"), (command) => this.embed.runCopy(command));
    else if (!wanted && this.channel) {
      this.channel.close();
      this.channel = null;
    }
    this.channel?.setReady(this.embed.getState().frame === "ready");
  }

  showLive(): void {
    if (this.embed.usable && this.embed.getState().frame !== "off") {
      this.embed.takeControl();
      return;
    }
    this.dispatch({ type: "showLive" });
  }

  private async putBack(): Promise<string | null> {
    const response = await fetch(this.url("/reset"), { method: "POST", cache: "no-store" });
    const body = (await response.json().catch(() => ({}))) as { note?: unknown; error?: unknown };
    if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : `RECAPP answered ${response.status}`);
    return typeof body.note === "string" ? body.note : null;
  }

  private syncKeep(): void {
    const wanted = this.embed.ready && !this.destroyed;
    if (wanted && this.keeping === null) {
      this.keeping = setInterval(() => {
        const playing = this.attached?.player.getState().status === "playing";
        if (visible() && (this.embed.getState().control || playing)) void fetch(this.url("/keep"), { method: "POST", cache: "no-store" }).catch(() => null);
      }, KEEP_MS);
    } else if (!wanted && this.keeping !== null) {
      clearInterval(this.keeping);
      this.keeping = null;
    }
  }

  private followShow(): void {
    const attached = this.attached;
    if (!attached) return;
    const state = attached.player.getState();
    const frame = frameAt(attached.show, state.time);
    if (this.embedded()) {
      const segment = attached.show.timeline.segments[frame.segmentIndex];
      const own = segment?.kind === "do" ? (segment.snapshotId ?? null) : null;
      const action = attached.show.points[frame.pointIndex]?.beats[frame.beatIndex]?.action ?? "";
      const moment = { pace: frame.pace, elapsed: frame.elapsed, own, action };
      const target = actingTarget(moment, restoreTarget(frame.picture, attached.steps));
      this.embed.follow(target, state.status === "playing", frame.pace ? stepTiming(frame.pace) : null);
      const aiming = aimingAt(moment);
      if (aiming !== null) this.embed.aimAt(aiming, frame.pace ? centreMs(frame.pace, frame.elapsed) : 0);
      return;
    }
    const target = this.follower.next({
      mode: this.state.mode,
      playing: state.status === "playing",
      layout: frame.layout,
      target: restoreTarget(frame.picture, attached.steps),
      open: this.started && !this.hidden && !this.destroyed && visible(),
    });
    if (target === null) return;
    void fetch(this.url(`/follow?snapshot=${target}`), { method: "POST", cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<LiveStatus>) : null))
      .then((status) => {
        if (status && (this.state.mode === "show" || this.state.mode === "returning")) this.dispatch({ type: "status", status });
      })
      .catch(() => null);
  }

  setLooks(looks: Map<number, boolean>): void {
    this.looks = looks;
  }

  moment(): ShowMoment {
    const attached = this.attached;
    if (!attached) return NOWHERE;
    const state = attached.player.getState();
    const picture = frameAt(attached.show, state.time).picture;
    const exact = picture !== null && (!picture.before || this.looks.get(picture.snapshotId) === true);
    return { time: state.time, playing: state.status === "playing", target: restoreTarget(picture, attached.steps), exact };
  }

  input(input: InputMessage[]): void {
    if (input.length > 0) this.dispatch({ type: "input", input });
  }

  dispatch(event: StageEvent): void {
    if (this.destroyed) return;
    const before = this.state;
    const step = stepStage(before, event, event.type === "show" ? NOWHERE : this.moment());
    this.state = step.state;
    if (!before.restoring && this.state.restoring) this.drawFrom = this.seq + 1;
    for (const message of step.send) this.post(message);
    if (step.player) this.command(step.player);
    if (step.wake) void fetch(this.url("/wake"), { method: "POST", cache: "no-store" }).catch(() => null);
    if (this.state.mode === "returning") this.state = stepStage(this.state, { type: "returned" }, NOWHERE).state;
    if (this.state.mode === "going" || this.state.mode === "live") this.embed.release();
    if (this.state.status !== before.status) this.embed.update(this.state.status);
    if (this.state !== before) {
      this.sync();
      for (const listener of [...this.listeners]) listener();
      if (before.mode !== "live" && this.state.mode === "live") this.notifyFrame();
    }
  }

  destroy(): void {
    this.destroyed = true;
    document.removeEventListener("visibilitychange", this.sync);
    window.removeEventListener("pagehide", this.hide);
    window.removeEventListener("pageshow", this.sync);
    this.closeStream();
    this.stopPolling();
    if (this.deadline) clearTimeout(this.deadline.timer);
    this.deadline = null;
    this.listeners.clear();
    this.frameListeners.clear();
    this.embed.destroy();
    this.channel?.close();
    this.channel = null;
    if (this.keeping !== null) clearInterval(this.keeping);
    this.keeping = null;
    this.attached = null;
  }

  private url(path: string): string {
    return `/api/recaps/${encodeURIComponent(this.recapId)}/live${path}`;
  }

  private readonly hide = (): void => {
    this.hidden = true;
    this.closeStream();
    this.stopPolling();
    this.syncChannel();
  };

  private readonly sync = (event?: Event): void => {
    if (this.destroyed) return;
    if (event?.type === "pageshow") this.hidden = false;
    if (this.hidden) return;
    const mode = this.state.mode;
    const onStage = mode === "going" || mode === "live";
    if (this.started && onStage && !this.stream) this.openStream();
    if (!onStage && this.stream) this.closeStream();
    if (this.started && !onStage && visible()) this.startPolling();
    else this.stopPolling();
    this.armDeadline();
    this.syncChannel();
  };

  private openStream(): void {
    this.drawFrom = this.seq + 1;
    this.stream = new LiveStream(streamUrl(this.recapId), {
      open: () => this.dispatch({ type: "connected" }),
      close: () => {
        this.outbox = [];
        this.dispatch({ type: "disconnected" });
      },
      status: (status) => this.dispatch({ type: "status", status }),
      refused: (request, reason) => this.dispatch({ type: "refused", request, reason }),
      frame: (blob) => {
        this.latest = { seq: ++this.seq, blob };
        if (this.state.mode === "live" && this.latest.seq >= this.drawFrom) this.notifyFrame();
      },
    });
  }

  private closeStream(): void {
    const stream = this.stream;
    if (!stream) return;
    this.stream = null;
    stream.close();
    this.outbox = [];
    if (this.sending) clearTimeout(this.sending);
    this.sending = null;
    this.latest = null;
    if (this.state.connected) this.dispatch({ type: "disconnected" });
  }

  private startPolling(): void {
    if (this.polling !== null || this.pollAbort !== null) return;
    void this.poll();
  }

  private stopPolling(): void {
    if (this.polling !== null) clearTimeout(this.polling);
    this.polling = null;
    this.pollAbort?.abort();
    this.pollAbort = null;
  }

  private async poll(): Promise<void> {
    this.polling = null;
    const abort = new AbortController();
    this.pollAbort = abort;
    let status: LiveStatus | null = null;
    try {
      const response = await fetch(this.url(""), { cache: "no-store", signal: abort.signal });
      status = response.ok ? ((await response.json()) as LiveStatus) : null;
    } catch {
      if (abort.signal.aborted) return;
    } finally {
      if (this.pollAbort === abort) this.pollAbort = null;
    }
    if (abort.signal.aborted) return;
    if (status) {
      const back = this.misses >= LOST_AFTER;
      this.misses = 0;
      if (this.state.mode === "show" || this.state.mode === "returning") this.dispatch({ type: "status", status });
      if (back && status.state === "asleep" && this.embed.usable) void fetch(this.url("/wake"), { method: "POST", cache: "no-store" }).catch(() => null);
    } else if (++this.misses === LOST_AFTER) {
      this.embed.lost();
    }
    if (abort.signal.aborted || this.destroyed) return;
    const mode = this.state.mode;
    if (mode !== "going" && mode !== "live" && visible()) this.polling = setTimeout(() => void this.poll(), POLL_MS);
  }

  private armDeadline(): void {
    const { mode, phase, progress } = this.state;
    const waiting = mode === "going" && phase !== "stopped";
    if (this.deadline && (!waiting || this.deadline.progress !== progress)) {
      clearTimeout(this.deadline.timer);
      this.deadline = null;
    }
    if (waiting && !this.deadline) {
      this.deadline = { progress, timer: setTimeout(() => this.dispatch({ type: "timeout", progress }), GOING_LIMIT_MS) };
    }
  }

  private post(message: ClientMessage): void {
    if (!this.stream) return;
    this.outbox.push(message);
    if (this.sending === null) this.flush();
  }

  private readonly flush = (): void => {
    this.sending = null;
    while (this.outbox.length > 0 && this.stream) {
      const message = this.outbox[0];
      if (!message) break;
      const wait = this.pacer.take(bytesOf(message), performance.now());
      if (wait > 0) {
        this.sending = setTimeout(this.flush, wait);
        return;
      }
      this.outbox.shift();
      if (!this.stream.send(message)) {
        this.outbox = [];
        return;
      }
    }
  };

  private notifyFrame(): void {
    for (const listener of [...this.frameListeners]) listener();
  }

  takeControl(): boolean {
    return this.embed.takeControl();
  }

  giveBack(): void {
    this.embed.giveBack();
  }

  private command(command: PlayerCommand): void {
    const attached = this.attached;
    if (!attached) return;
    if (command.type === "leave") attached.returnPoint.leave(command.time);
    else if (attached.returnPoint.get() !== null) attached.returnPoint.back();
    else attached.player.play();
  }
}
