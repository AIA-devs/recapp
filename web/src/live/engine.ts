import type { LiveStatus } from "../../../src/live/status.js";
import { restoreTarget, type ShowStep } from "../../../src/live-stage/target.js";
import type { PlayerController } from "../../../src/player/controller.js";
import { frameAt, type Show } from "../../../src/player/frame.js";
import type { ReturnPoint } from "../../../src/player/returnPoint.js";
import { actingTarget, aimingAt, centreMs, stepTiming, type FrameStep, type SideView } from "../../../src/live-stage/embed.js";
import { needFromPage, needFromRecording, NO_SIGN_IN, signedInSince, signInAddress, type SignInState } from "../../../src/live-stage/signin.js";
import { PROTOCOL } from "../../../src/embed/protocol.js";
import { SIGN_IN_MARK, type SignIn } from "../../../src/signin.js";
import { joinFrame } from "../static/frame";
import { STATIC_BASE } from "../static/mode";
import { FrameChannel } from "./channel";
import { frameOrigin } from "./driver";
import { EmbeddedFrame } from "./embedded";

const POLL_MS = 2000;
const LOST_AFTER = 2;
const KEEP_MS = 60_000;

interface Attached {
  player: PlayerController;
  show: Show;
  steps: ShowStep[];
  returnPoint: ReturnPoint;
}

function visible(): boolean {
  return document.visibilityState === "visible";
}

function socketUrl(path: string): string {
  const scheme = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${scheme}//${window.location.host}${path}`;
}

const JUMP_MS = 1500;
const SIGN_IN_WINDOW = "recapp-signin";
const NO_WINDOW = "The browser did not let RECAPP open a window for the sign-in. Allow pop-ups for this page and press Sign in again.";

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class LiveEngine {
  private status: LiveStatus | null = null;
  private readonly listeners = new Set<() => void>();
  private attached: Attached | null = null;
  private started = false;
  private destroyed = false;
  private hidden = false;
  private polling: ReturnType<typeof setTimeout> | null = null;
  private pollAbort: AbortController | null = null;
  readonly embed: EmbeddedFrame;
  private keeping: ReturnType<typeof setInterval> | null = null;
  private channel: FrameChannel | null = null;
  private misses = 0;
  private leaveFrame: (() => void) | null = null;
  private signing: SignInState = NO_SIGN_IN;
  private readonly signListeners = new Set<() => void>();
  private signWindow: Window | null = null;
  private signedInBefore: string | null = null;

  constructor(
    readonly recapId: string,
    recorded: SignIn | null = null,
  ) {
    this.signing = { ...NO_SIGN_IN, need: needFromRecording(recorded) };
    this.embed = new EmbeddedFrame({
      leave: () => {
        const attached = this.attached;
        if (attached) attached.returnPoint.leave(attached.player.getState().time);
      },
      back: () => this.back(),
      wake: () => this.wake(),
      putBack: () => this.putBack(),
      key: (press) => document.dispatchEvent(new KeyboardEvent("keydown", { ...press, bubbles: true, cancelable: true })),
      outside: (url) => {
        const need = STATIC_BASE === null ? needFromPage(url) : null;
        if (need && this.signing.phase === "idle" && this.signing.need?.from !== "recording") this.setSigning({ need, hidden: false });
      },
    });
    this.embed.subscribe(() => {
      this.syncKeep();
      this.syncChannel();
    });
    document.addEventListener("visibilitychange", this.sync);
    window.addEventListener("pagehide", this.hide);
    window.addEventListener("pageshow", this.sync);
  }

  readonly getStatus = (): LiveStatus | null => this.status;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSignIn = (): SignInState => this.signing;

  readonly subscribeSignIn = (listener: () => void): (() => void) => {
    this.signListeners.add(listener);
    return () => {
      this.signListeners.delete(listener);
    };
  };

  signIn(): void {
    if (this.destroyed || this.signing.phase === "opening" || this.signing.phase === "recording") return;
    const opened = window.open("about:blank", SIGN_IN_WINDOW);
    this.signWindow = opened;
    if (!opened) {
      this.setSigning({ phase: "failed", error: NO_WINDOW });
      return;
    }
    this.setSigning({ phase: "opening", error: null });
    const before = this.status?.signedIn?.at ?? null;
    void fetch(this.url("/signin"), { method: "POST", cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { status?: LiveStatus; declared?: string | null; error?: string };
        if (!response.ok || !body.status) throw new Error(body.error ?? `RECAPP answered ${response.status}`);
        const origin = frameOrigin(body.status.embed);
        if (origin === null) throw new Error(body.status.error ?? "The product is not running, so there is nothing to sign in to");
        if (opened.closed) throw new Error("The window for the sign-in was closed before the product opened in it.");
        opened.location.href = signInAddress(origin, this.embed.getState().place, SIGN_IN_MARK);
        this.signedInBefore = before;
        this.setSigning({ phase: "waiting", address: origin, own: origin === (body.declared ?? null) });
        this.setStatus(body.status);
      })
      .catch((error: unknown) => {
        if (!opened.closed) opened.close();
        this.signWindow = null;
        this.setSigning({ phase: "failed", error: messageOf(error) });
      });
  }

  confirmSignedIn(): void {
    const opened = this.signWindow;
    const origin = this.signing.address;
    if (this.signing.phase !== "waiting") return;
    if (!opened || opened.closed || origin === null) {
      this.setSigning({ phase: "failed", error: "The window for the sign-in is closed, so RECAPP could not take the sign-in from it. Press Sign in and leave the window open until this page goes on." });
      return;
    }
    opened.postMessage({ recapp: PROTOCOL, signIn: "done" }, origin);
  }

  hideSignIn(): void {
    if (this.signing.phase === "failed") this.setSigning({ phase: "idle", error: null, hidden: true });
    else if (this.signing.phase === "idle") this.setSigning({ hidden: true });
  }

  private setSigning(change: Partial<SignInState>): void {
    this.signing = { ...this.signing, ...change };
    for (const listener of [...this.signListeners]) listener();
  }

  private signedIn(): void {
    const opened = this.signWindow;
    this.signWindow = null;
    if (opened && !opened.closed) opened.close();
    if (this.signing.need?.from !== "recording") {
      this.setSigning({ need: null, phase: "idle", error: null });
      this.embed.signedIn();
      return;
    }
    this.setSigning({ phase: "recording", error: null });
    void fetch(`/api/recaps/${encodeURIComponent(this.recapId)}/record`, { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: "{}" })
      .then(async (response) => {
        if (response.ok) return window.location.reload();
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `RECAPP answered ${response.status}`);
      })
      .catch((error: unknown) => this.setSigning({ phase: "failed", error: `You are signed in, but the show could not be recorded again: ${messageOf(error)}` }));
  }

  get steps(): readonly ShowStep[] {
    return this.attached?.steps ?? [];
  }

  start(): void {
    if (this.started || this.destroyed) return;
    this.started = true;
    if (STATIC_BASE !== null) this.leaveFrame = joinFrame(this.embed);
    this.wake();
    this.sync();
  }

  attach(player: PlayerController, show: Show, steps: ShowStep[], returnPoint: ReturnPoint, beats: FrameStep[] | null = null): () => void {
    const attached: Attached = { player, show, steps, returnPoint };
    this.attached = attached;
    this.embed.setShow(beats);
    let last = player.getState().time;
    const stop = player.subscribe(() => {
      const { status, time } = player.getState();
      const jumped = Math.abs(time - last) > JUMP_MS;
      last = time;
      if (status === "playing" || jumped) this.embed.release();
      this.followShow();
    });
    this.embed.update(this.status);
    this.followShow();
    return () => {
      stop();
      if (this.attached === attached) this.attached = null;
    };
  }

  showLive(): void {
    this.embed.takeControl();
  }

  showSnapshots(): void {
    this.embed.release();
  }

  takeControl(view: SideView | null = null): void {
    this.embed.takeControl(view);
  }

  retry(): void {
    this.embed.retry();
  }

  giveBack(): void {
    this.embed.giveBack();
  }

  destroy(): void {
    this.destroyed = true;
    document.removeEventListener("visibilitychange", this.sync);
    window.removeEventListener("pagehide", this.hide);
    window.removeEventListener("pageshow", this.sync);
    this.stopPolling();
    this.listeners.clear();
    this.signListeners.clear();
    this.embed.destroy();
    this.channel?.close();
    this.channel = null;
    this.leaveFrame?.();
    this.leaveFrame = null;
    if (this.keeping !== null) clearInterval(this.keeping);
    this.keeping = null;
    this.attached = null;
  }

  private syncChannel(): void {
    const wanted = STATIC_BASE === null && this.started && !this.destroyed && !this.hidden && this.embed.usable;
    if (wanted && !this.channel) this.channel = new FrameChannel(socketUrl(this.url("/frame")), this.url("/paged"), (command) => this.embed.runCopy(command));
    else if (!wanted && this.channel) {
      this.channel.close();
      this.channel = null;
    }
    this.channel?.setReady(this.embed.getState().frame === "ready");
  }

  private wake(): void {
    if (this.destroyed) return;
    void fetch(this.url("/wake"), { method: "POST", cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<LiveStatus>) : null))
      .then((status) => {
        if (status) this.setStatus(status);
      })
      .catch(() => null);
  }

  private back(): void {
    const attached = this.attached;
    if (!attached) return;
    if (attached.returnPoint.get() !== null) attached.returnPoint.back();
    else attached.player.play();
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
    const segment = attached.show.timeline.segments[frame.segmentIndex];
    const own = segment?.kind === "do" ? (segment.snapshotId ?? null) : null;
    const action = attached.show.points[frame.pointIndex]?.beats[frame.beatIndex]?.action ?? "";
    const moment = { pace: frame.pace, elapsed: frame.elapsed, own, action };
    const target = actingTarget(moment, restoreTarget(frame.picture, attached.steps));
    this.embed.follow(target, state.status === "playing", frame.pace ? stepTiming(frame.pace) : null);
    const aiming = aimingAt(moment);
    if (aiming !== null) this.embed.aimAt(aiming, frame.pace ? centreMs(frame.pace, frame.elapsed) : 0);
  }

  private setStatus(status: LiveStatus): void {
    if (this.destroyed) return;
    this.status = status;
    this.embed.update(status);
    for (const listener of [...this.listeners]) listener();
    if (this.signing.phase === "waiting" && signedInSince(this.signedInBefore, status.signedIn)) this.signedIn();
  }

  private url(path: string): string {
    return `/api/recaps/${encodeURIComponent(this.recapId)}/live${path}`;
  }

  private readonly hide = (): void => {
    this.hidden = true;
    this.stopPolling();
    this.syncChannel();
  };

  private readonly sync = (event?: Event): void => {
    if (this.destroyed) return;
    if (event?.type === "pageshow") this.hidden = false;
    if (this.hidden) return;
    if (this.started && visible()) this.startPolling();
    else this.stopPolling();
    this.syncChannel();
  };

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
      this.setStatus(status);
      if (back && status.state === "asleep" && this.embed.usable) this.wake();
    } else if (++this.misses === LOST_AFTER) {
      this.embed.lost();
    }
    if (abort.signal.aborted || this.destroyed) return;
    if (visible()) this.polling = setTimeout(() => void this.poll(), POLL_MS);
  }
}
