import type { Acted, Pace, Step, ViewerPress } from "../../../src/embed/protocol.js";
import type { PageCommand } from "../../../src/live/frames.js";
import type { LiveStatus } from "../../../src/live/status.js";
import type { Position } from "../../../src/player/frame.js";
import { VIEWPORT } from "../../../src/presentation.js";
import {
  centerOf,
  COPY_PRESS_MS,
  copyMoveMs,
  EMBED_OFF,
  frameKeepsFocus,
  passesKeyOn,
  inStep,
  onFrameFailure,
  listPlace,
  optionIndex,
  optionPoint,
  placeIn,
  planFrame,
  reviveDelay,
  stepMismatch,
  targetIndex,
  typedTail,
  viewerTakesPage,
  withinLimit,
  type Aim,
  type CopyCursor,
  type DrawnList,
  type EmbedState,
  type FrameAt,
  type FrameStep,
  type StepTiming,
} from "../../../src/live-stage/embed.js";
import { FrameDriver, frameOrigin, listState, type FrameEvent, type SelectState } from "./driver";
import { askToggle } from "../player/toggle";

const LOAD_LIMIT_MS = 10_000;
const PUT_BACK_LIMIT_MS = 45_000;
const STEP_LIMIT_MS = 20_000;
const WAIT_LIMIT_MS = 30_000;
const RETRY_PAUSE_MS = 1500;
const PING_LIMIT_MS = 1000;
const TYPED_KEPT_MS = 900;
const START_PLACE = "/";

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
  otherWay(): void;
  key(press: ViewerPress): void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function messageOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/[.\s]+$/, "");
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
  private broken: number | null = null;
  private doing: number | null = null;
  private stepFocus: Element | null = null;
  private playing = false;
  private timing: StepTiming | null = null;
  private typing = "";
  private typedTimer: ReturnType<typeof setTimeout> | null = null;
  private aim: Aim | null = null;
  private aiming: number | null = null;
  private rest: Position | null = null;
  private working = false;
  private copying = false;
  private copy: CopyCursor | null = null;
  private list: DrawnList | null = null;
  private listTimer: ReturnType<typeof setTimeout> | null = null;
  private strikes = 0;
  private sessionFailed = false;
  private failure: "trouble" | "unembeddable" | null = null;
  private revived = 0;
  private reviveTimer: ReturnType<typeof setTimeout> | null = null;
  private clickRevived = false;
  private pauseUntil = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private waitTimer: ReturnType<typeof setTimeout> | null = null;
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
    const kept = this.state.frame === "none" || this.state.frame === "failed";
    this.set({ ...this.state, frame: kept ? this.state.frame : "off", control: false, place: null });
    this.pump();
  };

  get ready(): boolean {
    return this.state.frame === "ready";
  }

  get usable(): boolean {
    return this.state.frame !== "failed" && this.state.frame !== "none" && this.steps.length > 0;
  }

  setShow(steps: FrameStep[] | null): void {
    this.steps = steps ?? [];
    this.order = this.steps.map((step) => step.snapshotId);
    this.at = null;
    this.pump();
  }

  update(status: LiveStatus | null): void {
    this.sessionFailed = status?.state === "failed";
    if (this.sessionFailed && this.state.waiting) {
      this.disarmWait();
      this.set({ ...this.state, waiting: false });
      this.host.otherWay();
    }
    const running = status?.state === "ready" || status?.state === "restoring";
    if (running && !status?.embed) {
      this.up = false;
      if (status?.embedProblem) this.giveUp(status.embedProblem, "unembeddable");
      else this.switchedOff();
      return;
    }
    const origin = running ? frameOrigin(status?.embed) : this.driver.origin;
    if (origin !== null && !this.state.offered) this.set({ ...this.state, offered: true });
    const waking = running && !this.up;
    const moved = this.driver.setOrigin(origin);
    if (moved) {
      this.loads++;
      this.at = null;
    }
    if ((waking || moved) && (this.state.frame === "none" || this.state.frame === "failed")) this.revive();
    else if (moved && this.state.frame !== "failed" && this.state.frame !== "none") this.set({ ...this.state, frame: "off", place: null });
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
    if (this.state.frame !== "ready" || this.state.control || (this.at !== before && this.doing !== before) || step.beat.action === "goto" || step.beat.action === "press") return;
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
    this.set({ ...this.state, frame: this.state.frame === "none" ? "none" : "off", control: false, place: null, note: null, problem: null });
    this.failure = null;
  }

  takeControl(): boolean {
    if (this.state.control || this.state.waiting) return true;
    if (this.sessionFailed) return false;
    if (this.state.frame === "failed" && this.failure === "trouble" && !this.clickRevived && this.steps.length > 0) {
      this.clickRevived = true;
      this.revive();
    }
    if (!this.usable) return false;
    if (!this.up) this.host.wake();
    this.host.leave();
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
      return true;
    }
    this.pump();
    return true;
  }

  giveBack(): void {
    if (!this.state.control && !this.state.waiting && this.state.ended === null) return;
    this.disarmWait();
    this.set({ ...this.state, control: false, waiting: false, ended: null });
    this.host.back();
    this.pump();
  }

  release(): void {
    if (!this.state.control && !this.state.waiting && this.state.ended === null) return;
    this.disarmWait();
    this.set({ ...this.state, control: false, waiting: false, ended: null });
    this.pump();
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

  private switchedOff(): void {
    if (this.state.frame === "none") return;
    const wanted = this.state.waiting;
    this.loads++;
    this.at = null;
    this.disarmWait();
    this.driver.unload();
    this.set({ ...this.state, frame: "none", control: false, waiting: false, problem: null, ended: null, offered: false });
    if (wanted) this.host.otherWay();
  }

  private revive(): void {
    if (this.reviveTimer) clearTimeout(this.reviveTimer);
    this.reviveTimer = null;
    this.failure = null;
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
      if (this.state.frame !== "failed" || this.failure !== "trouble") return;
      this.revived++;
      this.revive();
    }, delay);
  }

  private giveUp(problem: string, why: "unembeddable" | "trouble"): void {
    const wanted = this.state.waiting;
    this.failure = why;
    if (why === "trouble") this.scheduleRevive();
    this.loads++;
    this.at = null;
    this.disarmWait();
    if (this.state.frame !== "failed") this.driver.unload();
    this.set({
      ...this.state,
      frame: "failed",
      control: false,
      waiting: false,
      problem,
      ended: wanted ? `${why === "unembeddable" ? "The product cannot be shown live here" : "The real page could not be brought to this moment"}: ${problem.replace(/[.\s]+$/, "")}. ${why === "trouble" && !this.clickRevived ? "Click the page to try again." : "Click the page to open it the other way."}` : this.state.ended,
    });
  }

  private armWait(): void {
    this.disarmWait();
    this.waitTimer = setTimeout(() => {
      this.waitTimer = null;
      if (!this.state.waiting) return;
      this.set({ ...this.state, waiting: false, ended: `The real page was not brought to this moment within ${Math.round(WAIT_LIMIT_MS / 1000)} s. Click the page to try again.` });
    }, WAIT_LIMIT_MS);
  }

  private disarmWait(): void {
    if (this.waitTimer) clearTimeout(this.waitTimer);
    this.waitTimer = null;
  }

  private trouble(error: unknown): void {
    const reason = messageOf(error);
    if (onFrameFailure(null, this.strikes) === "fallback") {
      this.giveUp(reason, "trouble");
      return;
    }
    this.strikes++;
    this.loads++;
    this.at = null;
    this.pauseUntil = Date.now() + RETRY_PAUSE_MS;
    this.set({ ...this.state, frame: "loading", note: null });
  }

  private seen(): FrameAt {
    return { at: this.at, target: this.target, dirty: this.dirty, broken: this.broken, doing: this.doing };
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
      if (!this.frame || !this.up || this.state.control || !this.usable || this.pauseUntil > Date.now()) return;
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
    this.broken = null;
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
    const first = this.steps[0];
    const opens = first?.beat.action === "goto";
    const page = await this.driver.load(freshPlace(opens && first ? placeIn(first.beat.value) : START_PLACE), LOAD_LIMIT_MS);
    if (ticket !== this.loads) return;
    this.at = opens ? 0 : -1;
    this.set({ ...this.state, frame: "ready", place: page.place, note });
  }

  private async step(index: number): Promise<void> {
    const step = this.steps[index];
    if (!step) return;
    const ticket = this.loads;
    const shown = this.playing && index === this.target;
    this.doing = index;
    this.typing = "";
    this.set(this.state);
    const focused = document.activeElement;
    this.stepFocus = focused;
    try {
      let done;
      try {
        done = await withinLimit(this.driver.perform(step.beat, !shown, STEP_LIMIT_MS, shown ? this.timing : null), STEP_LIMIT_MS + LOAD_LIMIT_MS, `The step "${step.beat.text}"`);
      } catch (error) {
        if (ticket !== this.loads) return;
        if (onFrameFailure(codeOf(error), this.strikes) !== "step") throw new FrameTrouble(`The step "${step.beat.text}" did not finish on the real page: ${messageOf(error)}`);
        this.broken = index;
        this.set({ ...this.state, note: `The show's step "${step.beat.text}" could not be done on the real page: ${messageOf(error)}.` });
        return;
      }
      if (ticket !== this.loads) return;
      const outline = step.beat.action === "fill" ? await this.driver.look().then((seen) => seen.aria, () => null) : null;
      if (ticket !== this.loads) return;
      const wrong = stepMismatch(step, { place: done.page.place, outline });
      if (wrong !== null) {
        this.broken = index;
        this.set({ ...this.state, place: done.page.place, note: `The show's step "${step.beat.text}" did not work on the real page: ${wrong}.` });
        return;
      }
      this.at = index;
      const aimed = this.aim?.snapshotId === step.snapshotId ? this.aim : null;
      if (aimed?.options && aimed.wanted !== null && aimed.wanted !== undefined) this.rest = optionPoint(listPlace(aimed, aimed.options.length, VIEWPORT), aimed.wanted);
      else if (aimed) this.rest = centerOf(aimed);
      else if (done.box) this.rest = centerOf(done.box);
      this.set({ ...this.state, place: done.page.place });
    } finally {
      if (this.doing === index) this.doing = null;
      this.giveFocusBack(focused);
      this.fadeTyped();
    }
  }

  private async copyAct(step: Step, pace: Pace): Promise<Acted> {
    this.dirty = true;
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
      if (step.action !== "goto" && step.action !== "press") {
        const found = await this.driver.locate(step);
        const select = step.action === "click" || step.action === "select" ? await this.driver.selectState(step, found) : null;
        const to = centerOf(found.box);
        const from = this.rest ?? { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };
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
      const point = optionPoint(listPlace(select.box, select.options.length, VIEWPORT), wanted);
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
      this.clickRevived = false;
    }
    if (this.state.waiting && settled && (inStep(this.seen()) || this.broken !== null)) {
      this.disarmWait();
      this.set({ ...this.state, waiting: false, control: true, ended: null });
      return;
    }
    this.set(this.state);
  }

  private readonly onEvent = (event: FrameEvent): void => {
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
            if (ticket === this.loads) this.giveUp(messageOf(error), "trouble");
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
      if (viewerTakesPage(this.state, "show", event.input)) {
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
      this.set({ ...this.state, place: event.page.place });
    } else if (event.kind === "moved" && this.state.frame === "ready") {
      this.set({ ...this.state, place: event.page.place });
    }
  };

  private set(next: EmbedState): void {
    const state: EmbedState = {
      ...next,
      inStep: next.frame === "ready" && inStep(this.seen()),
      broken: this.broken !== null,
      typed: this.typing === "" ? null : typedTail(this.typing),
      aim: this.aim,
      rest: this.rest,
      copy: this.copy,
      list: this.list,
    };
    const before = this.state;
    const keys = Object.keys(state) as (keyof EmbedState)[];
    if (keys.every((key) => state[key] === before[key])) return;
    this.state = state;
    for (const listener of [...this.listeners]) listener();
  }
}
