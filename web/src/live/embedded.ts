import type { Acted, Pace, Step, ViewerPress } from "../../../src/embed/protocol.js";
import type { PageCommand } from "../../../src/live/frames.js";
import type { LiveStatus } from "../../../src/live/status.js";
import type { Position } from "../../../src/player/frame.js";
import { DESKTOP, sameSize, type Size } from "../../../src/viewport.js";
import {
  centerOf,
  COPY_PRESS_MS,
  copyMoveMs,
  copyResizesTo,
  EMBED_OFF,
  frameKeepsFocus,
  frameTarget,
  passesKeyOn,
  inStep,
  onFrameFailure,
  listPlace,
  openingOf,
  optionIndex,
  optionPoint,
  planFrame,
  recordedPlace,
  resizesTo,
  reviveDelay,
  START_PLACE,
  stepMismatch,
  stepSize,
  targetIndex,
  turnsPage,
  typedTail,
  viewerTakesPage,
  withinLimit,
  type Aim,
  type CopyCursor,
  type DrawnList,
  type EmbedState,
  type FrameAt,
  type FrameStep,
  type SideView,
  type StepTiming,
} from "../../../src/live-stage/embed.js";
import { FrameDriver, frameBase, frameOrigin, listState, type FrameEvent, type SelectState } from "./driver";
import { askToggle } from "../player/toggle";

const LOAD_LIMIT_MS = 10_000;
const PUT_BACK_LIMIT_MS = 45_000;
const STEP_LIMIT_MS = 20_000;
const PLACE_LIMIT_MS = 2000;
const WAIT_LIMIT_MS = 30_000;
const RETRY_PAUSE_MS = 1500;
const PING_LIMIT_MS = 1000;
const TYPED_KEPT_MS = 900;
const WAKE_GRACE_MS = 4000;
const LAYOUT_LIMIT_MS = 250;

function freshPlace(place: string): string {
  const url = new URL(place, "http://product.invalid");
  url.searchParams.set("__recapp_fresh", "1");
  return url.pathname + url.search + url.hash;
}
const LIST_OPEN_MS = 2500;
const LIST_HOLD_MS = 350;

export interface EmbedHost {
  leave(): void;
  back(): void;
  wake(): void;
  putBack(): Promise<string | null>;
  key(press: ViewerPress): void;
  outside(url: string): void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function laidOut(): Promise<void> {
  const frames = new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  return Promise.race([frames, sleep(LAYOUT_LIMIT_MS)]);
}

function messageOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/[.\s]+$/, "");
}

function sentence(text: string): string {
  return `${text.replace(/[.\s]+$/, "")}.`;
}

function codeOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
}

class FrameTrouble extends Error {}

export class EmbeddedFrame {
  private state: EmbedState = EMBED_OFF;
  private readonly driver: FrameDriver;
  private frame: HTMLIFrameElement | null = null;
  private readonly listeners = new Set<() => void>();
  private loads = 0;
  private up = false;
  private steps: FrameStep[] = [];
  private order: number[] = [];
  private at: number | null = null;
  private target: number | null = null;
  private dirty = false;
  private readonly retried = new Set<number>();
  private doing: number | null = null;
  private stepFocus: Element | null = null;
  private checking = false;
  private copied = false;
  private moved = false;
  private playing = false;
  private turning = false;
  private timing: StepTiming | null = null;
  private typing = "";
  private typedTimer: ReturnType<typeof setTimeout> | null = null;
  private aim: Aim | null = null;
  private aiming: number | null = null;
  private rest: Position | null = null;
  private size: Readonly<Size> = DESKTOP;
  private working = false;
  private copying = false;
  private copy: CopyCursor | null = null;
  private list: DrawnList | null = null;
  private listTimer: ReturnType<typeof setTimeout> | null = null;
  private strikes = 0;
  private sessionFailed = false;
  private sessionError: string | null = null;
  private wokenAt = 0;
  private troubled = false;
  private revived = 0;
  private reviveTimer: ReturnType<typeof setTimeout> | null = null;
  private pauseUntil = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private waitTimer: ReturnType<typeof setTimeout> | null = null;
  private view: SideView | null = null;
  private readonly stopEvents: () => void;

  constructor(private readonly host: EmbedHost) {
    this.driver = new FrameDriver();
    this.stopEvents = this.driver.on(this.onEvent);
    window.addEventListener("blur", this.onBlur);
  }

  readonly getState = (): EmbedState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly attach = (frame: HTMLIFrameElement | null): void => {
    if (frame === this.frame) return;
    this.frame = frame;
    this.driver.attach(frame);
    this.loads++;
    this.at = null;
    this.set({ ...this.state, frame: this.state.frame === "failed" ? "failed" : "off", control: false, place: null });
    this.pump();
  };

  get ready(): boolean {
    return this.state.frame === "ready";
  }

  get usable(): boolean {
    return this.state.frame !== "failed" && this.steps.length > 0;
  }

  setShow(steps: FrameStep[] | null): void {
    this.steps = steps ?? [];
    this.retried.clear();
    this.order = this.steps.map((step) => step.snapshotId);
    this.at = null;
    this.pump();
  }

  update(status: LiveStatus | null): void {
    const failed = status?.state === "failed";
    if (failed && Date.now() - this.wokenAt < WAKE_GRACE_MS) return;
    this.sessionFailed = failed;
    this.sessionError = failed ? (status?.error ?? null) : null;
    if (failed) this.stop(this.whyNot());
    const running = status?.state === "ready";
    const origin = running ? frameOrigin(status?.embed) : this.driver.origin;
    const base = running ? frameBase(status?.embed) : this.driver.base;
    if (origin !== null && !this.state.offered) this.set({ ...this.state, offered: true });
    const waking = running && !this.up;
    const held = this.state.control ? this.state.place : null;
    const moved = this.driver.setOrigin(origin, base);
    if (moved) {
      this.loads++;
      this.at = null;
    }
    if ((waking || moved) && this.state.frame === "failed") this.revive();
    else if (moved && this.state.frame !== "failed") this.set({ ...this.state, frame: "off", place: null });
    const up = running && origin !== null;
    if (up !== this.up) {
      this.up = up;
      if (!up) {
        this.loads++;
        this.at = null;
        if (this.state.frame === "ready" || this.state.frame === "loading") {
          this.driver.unload();
          this.set({ ...this.state, frame: "off", place: null });
        }
      }
    }
    if (moved && up && this.state.control) this.loadAgain(held);
    this.pump();
  }

  follow(target: number | null, playing: boolean, timing: StepTiming | null = null): void {
    this.playing = playing;
    this.timing = timing;
    const index = targetIndex(this.order, target);
    if (index === this.target) return;
    this.target = index;
    this.publish();
    this.pump();
  }

  aimAt(snapshotId: number, centreMs = 0): void {
    const index = targetIndex(this.order, snapshotId);
    const step = index === null ? null : this.steps[index];
    if (!step || this.aiming === snapshotId || this.aim?.snapshotId === snapshotId) return;
    const before = (index ?? 0) - 1;
    if (this.state.frame !== "ready" || this.state.control || (this.at !== before && this.doing !== before) || step.beat.action === "goto" || step.beat.action === "press" || step.beat.action === "viewport") return;
    this.aiming = snapshotId;
    const ticket = this.loads;
    void this.driver
      .locate(step.beat, centreMs)
      .then(async (found) => {
        const select = step.beat.action === "select" ? await this.driver.selectState(step.beat, found) : null;
        if (ticket !== this.loads) return;
        this.aim = select ? { snapshotId, ...found.box, options: select.options, current: select.current, wanted: optionIndex(select.options, step.beat.value) } : { snapshotId, ...found.box };
        this.set(this.state);
      })
      .catch(() => {})
      .finally(() => {
        if (this.aiming === snapshotId) this.aiming = null;
      });
  }

  async runCopy(command: PageCommand): Promise<object> {
    if (this.state.frame !== "ready" || !this.driver.ready) throw new Error("The viewer's page is not ready");
    if (command.command === "look") return this.driver.look();
    if (command.command === "serialize") return this.driver.serialize();
    return this.copyAct(command.step, command.pace);
  }

  lost(): void {
    if (!this.up && this.state.frame !== "ready" && this.state.frame !== "loading") return;
    this.up = false;
    this.loads++;
    this.at = null;
    this.driver.setOrigin(null);
    this.driver.unload();
    this.set({ ...this.state, frame: "off", control: false, place: null, note: null, problem: null });
    this.troubled = false;
  }

  takeControl(view: SideView | null = null): void {
    if (this.state.control || this.state.waiting) return;
    this.view = view;
    this.host.leave();
    if (this.sessionFailed || !this.usable) {
      this.stop(this.whyNot());
      return;
    }
    if (!this.up) this.host.wake();
    this.set({ ...this.state, waiting: true, ended: null });
    this.armWait();
    if (this.state.frame === "ready" && inStep(this.seen()) && !this.working) {
      const ticket = this.loads;
      void this.driver.ping(PING_LIMIT_MS).then(
        () => {
          if (ticket === this.loads && this.state.waiting) this.publish();
        },
        (error: unknown) => {
          if (ticket !== this.loads || !this.state.waiting) return;
          this.trouble(new Error(`The page in the frame did not answer: ${messageOf(error)}`));
          this.pump();
        },
      );
      return;
    }
    this.pump();
  }

  retry(): void {
    if (this.state.control || this.state.waiting) return;
    const wanted = !this.playing;
    if (wanted) this.host.leave();
    this.revived = 0;
    if (this.sessionFailed || !this.up) {
      this.wokenAt = Date.now();
      this.sessionFailed = false;
      this.sessionError = null;
      this.host.wake();
    }
    this.revive();
    if (this.steps.length === 0) {
      this.stop(this.whyNot());
      return;
    }
    if (wanted) {
      this.set({ ...this.state, waiting: true, ended: null });
      this.armWait();
    }
    this.pump();
  }

  signedIn(): void {
    if (this.state.control) this.loadAgain(this.state.place);
    else this.revive();
  }

  private loadAgain(place: string | null): void {
    const ticket = ++this.loads;
    this.dirty = true;
    void this.driver.load(place ?? START_PLACE, LOAD_LIMIT_MS).then(
      (page) => {
        if (ticket === this.loads) this.set({ ...this.state, frame: "ready", place: page.place, note: null });
      },
      (error: unknown) => {
        if (ticket === this.loads) this.giveUp(messageOf(error));
      },
    );
  }

  giveBack(): void {
    if (!this.state.control && !this.state.waiting && this.state.ended === null) return;
    this.view = null;
    this.disarmWait();
    this.set({ ...this.state, control: false, waiting: false, ended: null });
    this.host.back();
    this.resume();
  }

  release(): void {
    if (!this.state.control && !this.state.waiting && (this.state.ended === null || this.state.frame === "failed" || this.sessionFailed)) return;
    this.view = null;
    this.disarmWait();
    this.set({ ...this.state, control: false, waiting: false, ended: null });
    this.resume();
  }

  destroy(): void {
    this.loads++;
    for (const timer of [this.typedTimer, this.retryTimer, this.waitTimer, this.reviveTimer, this.listTimer]) if (timer) clearTimeout(timer);
    this.stopEvents();
    window.removeEventListener("blur", this.onBlur);
    this.driver.destroy();
    this.listeners.clear();
    this.frame = null;
  }

  private stop(reason: string): void {
    this.view = null;
    this.disarmWait();
    this.set({ ...this.state, control: false, waiting: false, ended: reason });
  }

  private whyNot(): string {
    if (this.sessionFailed) return sentence(this.sessionError ?? "The live product stopped without saying why");
    if (this.state.frame === "failed") return sentence(`The real page could not be brought to this moment: ${this.state.problem ?? "it did not say why"}`);
    if (this.steps.length === 0) return "The show has no steps that can be played on the real page.";
    return "The real page could not be brought to this moment.";
  }

  private revive(): void {
    if (this.reviveTimer) clearTimeout(this.reviveTimer);
    this.reviveTimer = null;
    this.troubled = false;
    this.strikes = 0;
    this.pauseUntil = 0;
    this.loads++;
    this.at = null;
    this.set({ ...this.state, frame: "off", problem: null, ended: null, note: null });
    this.pump();
  }

  private scheduleRevive(): void {
    if (this.reviveTimer) return;
    const delay = reviveDelay(this.revived);
    if (delay === null) return;
    this.reviveTimer = setTimeout(() => {
      this.reviveTimer = null;
      if (this.state.frame !== "failed" || !this.troubled) return;
      this.revived++;
      this.revive();
    }, delay);
  }

  private giveUp(problem: string): void {
    this.troubled = true;
    this.scheduleRevive();
    this.loads++;
    this.at = null;
    this.disarmWait();
    if (this.state.frame !== "failed") this.driver.unload();
    this.set({ ...this.state, frame: "failed", control: false, waiting: false, problem });
    this.stop(this.whyNot());
  }

  private armWait(): void {
    this.disarmWait();
    this.waitTimer = setTimeout(() => {
      this.waitTimer = null;
      if (!this.state.waiting) return;
      this.stop(`The real page was not brought to this moment within ${Math.round(WAIT_LIMIT_MS / 1000)} s.`);
    }, WAIT_LIMIT_MS);
  }

  private disarmWait(): void {
    if (this.waitTimer) clearTimeout(this.waitTimer);
    this.waitTimer = null;
  }

  private trouble(error: unknown): void {
    const reason = messageOf(error);
    if (onFrameFailure(null, this.strikes) === "stop") {
      this.giveUp(reason);
      return;
    }
    this.strikes++;
    this.loads++;
    this.at = null;
    this.pauseUntil = Date.now() + RETRY_PAUSE_MS;
    this.set({ ...this.state, frame: "loading", note: null });
  }

  private seen(): FrameAt {
    return { at: this.at, target: frameTarget(this.target, this.state.waiting || this.state.control), dirty: this.dirty, doing: this.doing };
  }

  private pump(): void {
    if (this.working) return;
    const wait = this.pauseUntil - Date.now();
    if (wait > 0) {
      if (!this.retryTimer) {
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          this.pump();
        }, wait);
      }
      return;
    }
    this.working = true;
    void this.run().finally(() => {
      this.working = false;
      this.publish();
      if (this.pauseUntil > Date.now()) this.pump();
    });
  }

  private async run(): Promise<void> {
    for (;;) {
      if (!this.frame || !this.up || this.state.control || this.checking || !this.usable || this.pauseUntil > Date.now()) return;
      const plan = planFrame(this.seen());
      if (plan.kind === "none") return;
      try {
        if (plan.kind === "fresh") await this.fresh();
        else await this.step(plan.index);
      } catch (error) {
        this.trouble(error);
        return;
      }
      this.publish();
    }
  }

  private async fresh(): Promise<void> {
    const ticket = ++this.loads;
    this.at = null;
    this.dirty = false;
    this.copied = false;
    this.moved = false;
    this.aim = null;
    this.rest = null;
    this.copy = null;
    this.set({ ...this.state, frame: "loading", problem: null, note: null });
    let note: string | null;
    try {
      note = await withinLimit(this.host.putBack(), PUT_BACK_LIMIT_MS, "Putting the product's data back");
    } catch (error) {
      note = `The product's data was not put back before this replay: ${messageOf(error)}.`;
    }
    if (ticket !== this.loads || !this.up) return;
    const opening = openingOf(this.steps, this.seen().target ?? -1);
    this.resize(stepSize(this.steps, opening.at));
    const page = await this.driver.load(freshPlace(opening.place), LOAD_LIMIT_MS);
    if (ticket !== this.loads) return;
    this.at = opening.at;
    this.set({ ...this.state, frame: "ready", place: page.place, note });
  }

  private async step(index: number): Promise<void> {
    const step = this.steps[index];
    if (!step) return;
    const ticket = this.loads;
    const shown = this.playing && index === this.target;
    this.doing = index;
    this.typing = "";
    this.turning = turnsPage(this.steps, index);
    this.set(this.state);
    const focused = document.activeElement;
    this.stepFocus = focused;
    try {
      const resized = resizesTo(step);
      if (resized && this.resize(resized)) {
        await laidOut();
        if (ticket !== this.loads) return;
      }
      let done;
      try {
        done = await withinLimit(this.driver.perform(step.beat, !shown, STEP_LIMIT_MS, shown ? this.timing : null), STEP_LIMIT_MS + LOAD_LIMIT_MS, `The step "${step.beat.text}"`);
      } catch (error) {
        if (ticket !== this.loads) return;
        if (onFrameFailure(codeOf(error), this.strikes) !== "step") throw new FrameTrouble(`The step "${step.beat.text}" did not finish on the real page: ${messageOf(error)}`);
        this.breaks(index, `The show's step "${step.beat.text}" could not be done on the real page: ${messageOf(error)}.`);
        return;
      }
      if (ticket !== this.loads) return;
      const wanted = recordedPlace(step.url);
      const page = wanted === null || done.page.place === wanted ? done.page : ((await this.driver.reach(wanted, PLACE_LIMIT_MS)) ?? done.page);
      if (ticket !== this.loads) return;
      const outline = step.beat.action === "fill" ? await this.driver.look().then((seen) => seen.aria, () => null) : null;
      if (ticket !== this.loads) return;
      const wrong = stepMismatch(step, { place: page.place, outline });
      if (wrong !== null) {
        this.breaks(index, `The show's step "${step.beat.text}" did not work on the real page: ${wrong}.`, page.place);
        return;
      }
      this.retried.delete(index);
      this.at = index;
      const aimed = this.aim?.snapshotId === step.snapshotId ? this.aim : null;
      if (aimed?.options && aimed.wanted !== null && aimed.wanted !== undefined) this.rest = optionPoint(listPlace(aimed, aimed.options.length, this.size), aimed.wanted);
      else if (aimed) this.rest = centerOf(aimed);
      else if (done.box) this.rest = centerOf(done.box);
      if (this.turning) {
        await laidOut();
        if (ticket !== this.loads) return;
        this.turning = false;
      }
      this.set({ ...this.state, place: page.place });
    } finally {
      if (this.doing === index) this.doing = null;
      if (this.turning) {
        this.turning = false;
        this.set(this.state);
      }
      this.giveFocusBack(focused);
      this.fadeTyped();
    }
  }

  private breaks(index: number, note: string, place: string | null = this.state.place): void {
    if (!this.retried.has(index)) {
      this.retried.add(index);
      this.dirty = true;
      return;
    }
    this.at = index;
    this.set({ ...this.state, place, note });
  }

  private resume(): void {
    if (!this.dirty || this.copied || this.moved || this.at === null || this.state.frame !== "ready" || !this.driver.ready) {
      this.pump();
      return;
    }
    const ticket = this.loads;
    const at = this.at;
    this.checking = true;
    void this.driver
      .touched()
      .then(
        (touched) => touched.before === null || touched.before === touched.now,
        () => false,
      )
      .then((same) => {
        this.checking = false;
        if (same && ticket === this.loads && at === this.at && !this.state.control) this.dirty = false;
        this.publish();
        this.pump();
      });
  }

  private async copyAct(step: Step, pace: Pace): Promise<Acted> {
    this.dirty = true;
    this.copied = true;
    this.view = null;
    if (!this.state.control) {
      this.disarmWait();
      this.set({ ...this.state, control: true, waiting: false, ended: null });
      this.host.leave();
    }
    this.copying = true;
    this.typing = "";
    this.closeList();
    const focused = document.activeElement;
    let shown = false;
    try {
      const resized = copyResizesTo(step);
      if (resized && this.resize(resized)) await laidOut();
      if (step.action !== "goto" && step.action !== "press" && step.action !== "viewport") {
        const found = await this.driver.locate(step);
        const select = step.action === "click" || step.action === "select" ? await this.driver.selectState(step, found) : null;
        const to = centerOf(found.box);
        const from = this.rest ?? { x: this.size.width / 2, y: this.size.height / 2 };
        const moveMs = copyMoveMs(from, to);
        const startedAt = performance.now();
        const ringAt = step.action === "click" || step.action === "select" ? startedAt + moveMs : null;
        this.copy = { from, to, startedAt, moveMs, ringAt };
        this.rest = to;
        this.set(this.state);
        await sleep(moveMs + (ringAt === null ? 0 : COPY_PRESS_MS));
        if (select) await this.showList(select, step, to);
        shown = select !== null;
      }
      const done = await this.driver.perform(step, pace === "fast", STEP_LIMIT_MS);
      if (done.box) this.rest = centerOf(done.box);
      this.set({ ...this.state, place: done.page.place });
      const unshown = !shown && done.limit?.kind === "native-list" ? (done.limit.list ?? done.list) : null;
      if (unshown && step.action === "click") void this.showList(listState(unshown), step, this.rest ?? centerOf(unshown.box));
      return { box: done.box, quiet: done.settled, navigating: false, chosen: done.chosen, list: done.list, limit: done.limit, url: done.page.place, title: done.page.title };
    } finally {
      this.copying = false;
      this.giveFocusBack(focused, true);
      this.fadeTyped();
    }
  }

  private async showList(select: SelectState, step: Step, from: Position): Promise<void> {
    this.list = { box: select.box, options: select.options, current: select.current, marked: select.current, disabled: select.disabled };
    this.set(this.state);
    if (step.action !== "select") {
      this.listTimer = setTimeout(() => this.closeList(), LIST_OPEN_MS);
      return;
    }
    const wanted = optionIndex(select.options, step.value);
    if (wanted !== null) {
      const point = optionPoint(listPlace(select.box, select.options.length, this.size), wanted);
      const moveMs = copyMoveMs(from, point);
      const startedAt = performance.now();
      this.copy = { from, to: point, startedAt, moveMs, ringAt: startedAt + moveMs };
      this.rest = point;
      this.set(this.state);
      await sleep(moveMs);
      this.list = { ...this.list, marked: wanted };
      this.set(this.state);
      await sleep(LIST_HOLD_MS);
    }
    this.closeList();
  }

  private closeList(): void {
    if (this.listTimer) clearTimeout(this.listTimer);
    this.listTimer = null;
    if (this.list === null) return;
    this.list = null;
    this.set(this.state);
  }

  private readonly onBlur = (): void => {
    setTimeout(this.keepFocusOutside, 0);
  };

  private readonly keepFocusOutside = (): void => {
    const frame = this.frame;
    if (!frame || document.activeElement !== frame || frameKeepsFocus(this.state)) return;
    const back = this.doing !== null ? this.stepFocus : null;
    if (back instanceof HTMLElement && back !== frame && back !== document.body && back.isConnected) back.focus({ preventScroll: true });
    else frame.blur();
  };

  private giveFocusBack(focused: Element | null, evenInControl = false): void {
    const frame = this.frame;
    if (!frame || document.activeElement !== frame || focused === frame || (this.state.control && !evenInControl)) return;
    if (focused instanceof HTMLElement && focused !== document.body && focused.isConnected) focused.focus({ preventScroll: true });
    else frame.blur();
  }

  private fadeTyped(): void {
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.typedTimer = setTimeout(() => {
      this.typedTimer = null;
      this.typing = "";
      this.set(this.state);
    }, TYPED_KEPT_MS);
  }

  private publish(): void {
    const settled = !this.working && this.state.frame === "ready";
    if (settled && inStep(this.seen())) {
      this.strikes = 0;
      this.revived = 0;
    }
    if (this.state.waiting && settled && inStep(this.seen())) {
      this.disarmWait();
      const view = this.view;
      this.view = null;
      this.set({ ...this.state, waiting: false, control: true, ended: null });
      if (view) {
        this.resize(view.size);
        this.loadAgain(view.place);
      }
      return;
    }
    this.set(this.state);
  }

  private readonly onEvent = (event: FrameEvent): void => {
    if (event.kind === "outside") {
      this.host.outside(event.url);
      return;
    }
    if (event.kind === "lost") {
      this.dirty = true;
      if (this.working) return;
      if (this.state.control) {
        const place = this.state.place ?? START_PLACE;
        const ticket = ++this.loads;
        void this.driver.load(place, LOAD_LIMIT_MS).then(
          (page) => {
            if (ticket === this.loads) this.set({ ...this.state, place: page.place, note: "The page showed something that is not the product, so it was brought back." });
          },
          (error: unknown) => {
            if (ticket === this.loads) this.giveUp(messageOf(error));
          },
        );
        return;
      }
      this.trouble(new Error("The page in the frame stopped being the product"));
      this.pump();
      return;
    }
    if (event.kind === "typed" && (this.doing !== null || this.copying)) {
      if (event.key === "Backspace") this.typing = [...this.typing].slice(0, -1).join("");
      else if ([...event.key].length === 1) this.typing += event.key;
      this.set(this.state);
      return;
    }
    if (event.kind === "viewer" && event.input === "space") {
      askToggle();
      return;
    }
    if (event.kind === "viewer" && event.input !== "wheel") {
      this.closeList();
      if (viewerTakesPage(this.state, event.input)) {
        this.dirty = true;
        this.set({ ...this.state, control: true, ended: null });
        if (this.frame && document.activeElement !== this.frame) this.frame.focus({ preventScroll: true });
        this.host.leave();
        return;
      }
      if (!frameKeepsFocus(this.state)) {
        this.keepFocusOutside();
        if (event.press && passesKeyOn(event.press)) this.host.key(event.press);
        return;
      }
      if (this.state.control) {
        this.dirty = true;
        this.set(this.state);
      }
    }
    if ((event.kind === "ready" || event.kind === "moved") && this.state.control) {
      this.dirty = true;
      this.moved = true;
      this.set({ ...this.state, place: event.page.place });
    } else if (event.kind === "moved" && this.state.frame === "ready") {
      this.set({ ...this.state, place: event.page.place });
    }
  };

  private resize(size: Size): boolean {
    if (sameSize(size, this.size)) return false;
    this.size = { width: size.width, height: size.height };
    this.rest = null;
    this.set(this.state);
    return true;
  }

  private set(next: EmbedState): void {
    const state: EmbedState = {
      ...next,
      inStep: next.frame === "ready" && inStep(this.seen()),
      turning: this.turning,
      typed: this.typing === "" ? null : typedTail(this.typing),
      aim: this.aim,
      rest: this.rest,
      copy: this.copy,
      list: this.list,
      size: this.size,
    };
    const before = this.state;
    const keys = Object.keys(state) as (keyof EmbedState)[];
    if (keys.every((key) => state[key] === before[key])) return;
    this.state = state;
    for (const listener of [...this.listeners]) listener();
  }
}
