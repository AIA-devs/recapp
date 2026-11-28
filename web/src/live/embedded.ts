import type { Acted, Pace, Step } from "../../../src/embed/protocol.js";
import type { PageCommand } from "../../../src/live/frames.js";
import { VIEWPORT } from "../../../src/presentation.js";
import type { LiveStatus } from "../../../src/live/status.js";
import type { Position } from "../../../src/player/frame.js";
import { centerOf, COPY_PRESS_MS, copyMoveMs, EMBED_OFF, stepMismatch, inStep, placeIn, planFrame, shownLive, targetIndex, typedTail, type Aim, type CopyCursor, type EmbedState, type FrameAt, type FrameStep } from "../../../src/live-stage/embed.js";
import { FrameDriver, frameOrigin, type FrameEvent } from "./driver";

const LOAD_LIMIT_MS = 10_000;
const TYPED_KEPT_MS = 900;
const START_PLACE = "/";
const NOT_EMBEDDABLE = "RECAPP could not put this product in a frame";

export interface EmbedHost {
  leave(): void;
  back(): void;
  wake(): void;
  putBack(): Promise<string | null>;
}

function messageOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/[.\s]+$/, "");
}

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
  private playing = false;
  private typing = "";
  private typedTimer: ReturnType<typeof setTimeout> | null = null;
  private aim: Aim | null = null;
  private aiming: number | null = null;
  private rest: Position | null = null;
  private working = false;
  private unembeddable = false;
  private copying = false;
  private copy: CopyCursor | null = null;
  private readonly stopEvents: () => void;

  constructor(private readonly host: EmbedHost) {
    this.driver = new FrameDriver();
    this.stopEvents = this.driver.on(this.onEvent);
  }

  get frameDriver(): FrameDriver {
    return this.driver;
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
    this.set({ ...this.state, frame: "off", control: false, waiting: false, place: null });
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
    this.order = this.steps.map((step) => step.snapshotId);
    this.at = null;
    this.pump();
  }

  update(status: LiveStatus | null): void {
    const running = status?.state === "ready" || status?.state === "restoring";
    const origin = running ? frameOrigin(status?.embed) : this.driver.origin;
    if (running && origin === null) {
      const problem = status?.embedProblem || NOT_EMBEDDABLE;
      if (this.state.frame !== "failed" || this.state.problem !== problem) {
        this.loads++;
        this.at = null;
        this.unembeddable = true;
        this.set({ ...this.state, frame: "failed", control: false, waiting: false, problem });
      }
      return;
    }
    if (running && this.state.frame === "failed" && this.unembeddable) {
      this.unembeddable = false;
      this.set({ ...this.state, frame: "off", problem: null });
    }
    if (this.driver.setOrigin(origin)) {
      this.loads++;
      this.at = null;
      if (this.state.frame !== "failed") this.set({ ...this.state, frame: "off", place: null });
    }
    const up = running && origin !== null;
    if (up === this.up) {
      this.pump();
      return;
    }
    this.up = up;
    if (!up) {
      this.loads++;
      this.at = null;
      this.publish();
      if (this.state.frame !== "off" && this.state.frame !== "failed") {
        this.driver.unload();
        this.set({ ...this.state, frame: "off", place: null });
      }
    }
    this.pump();
  }

  follow(target: number | null, playing: boolean): void {
    this.playing = playing;
    const index = targetIndex(this.order, target);
    if (index === this.target) return;
    this.target = index;
    this.publish();
    this.pump();
  }

  aimAt(snapshotId: number): void {
    const index = targetIndex(this.order, snapshotId);
    const step = index === null ? null : this.steps[index];
    if (!step || this.aiming === snapshotId || this.aim?.snapshotId === snapshotId) return;
    const before = (index ?? 0) - 1;
    if (this.state.frame !== "ready" || this.state.control || (this.at !== before && this.doing !== before) || step.beat.action === "goto" || step.beat.action === "press") return;
    this.aiming = snapshotId;
    const ticket = this.loads;
    void this.driver
      .locate(step.beat)
      .then(
        (found) => {
          if (ticket !== this.loads) return;
          this.aim = { snapshotId, ...found.box };
          this.set(this.state);
        },
        () => {},
      )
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

  private async copyAct(step: Step, pace: Pace): Promise<Acted> {
    this.dirty = true;
    if (!this.state.control) {
      this.set({ ...this.state, control: true, waiting: false });
      this.host.leave();
    }
    this.copying = true;
    this.typing = "";
    const focused = document.activeElement;
    try {
      if (step.action !== "goto" && step.action !== "press") {
        const found = await this.driver.locate(step);
        const to = centerOf(found.box);
        const from = this.rest ?? { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };
        const moveMs = copyMoveMs(from, to);
        const startedAt = performance.now();
        const ringAt = step.action === "click" || step.action === "select" ? startedAt + moveMs : null;
        this.copy = { from, to, startedAt, moveMs, ringAt };
        this.rest = to;
        this.set(this.state);
        await new Promise((resolve) => setTimeout(resolve, moveMs + (ringAt === null ? 0 : COPY_PRESS_MS)));
      }
      const done = await this.driver.perform(step, pace === "fast");
      if (done.box) this.rest = centerOf(done.box);
      this.set({ ...this.state, place: done.page.place });
      return { box: done.box, quiet: done.settled, navigating: false, chosen: done.chosen, url: done.page.place, title: done.page.title };
    } finally {
      this.copying = false;
      if (focused !== this.frame && this.frame && document.activeElement === this.frame) {
        if (focused instanceof HTMLElement && focused !== document.body && focused.isConnected) focused.focus({ preventScroll: true });
        else this.frame.blur();
      }
      this.fadeTyped();
    }
  }

  takeControl(): boolean {
    if (!this.usable || this.state.control || this.state.waiting) return this.state.control || this.state.waiting;
    if (!this.up) this.host.wake();
    this.host.leave();
    if (inStep(this.seen()) && this.state.frame === "ready") this.set({ ...this.state, control: true });
    else this.set({ ...this.state, waiting: true });
    this.pump();
    return true;
  }

  giveBack(): void {
    if (!this.state.control && !this.state.waiting) return;
    this.set({ ...this.state, control: false, waiting: false });
    this.host.back();
    this.pump();
  }

  release(): void {
    if (!this.state.control && !this.state.waiting) return;
    this.set({ ...this.state, control: false, waiting: false });
    this.pump();
  }

  destroy(): void {
    this.loads++;
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.stopEvents();
    this.driver.destroy();
    this.listeners.clear();
    this.frame = null;
  }

  private seen(): FrameAt {
    return { at: this.at, target: this.target, dirty: this.dirty, broken: this.broken, doing: this.doing };
  }

  private pump(): void {
    if (this.working) return;
    this.working = true;
    void this.run().finally(() => {
      this.working = false;
      this.publish();
    });
  }

  private async run(): Promise<void> {
    for (;;) {
      if (!this.frame || !this.up || this.state.control || this.state.frame === "failed" || this.steps.length === 0) return;
      const plan = planFrame(this.seen());
      if (plan.kind === "none") return;
      if (plan.kind === "fresh") await this.fresh();
      else await this.step(plan.index);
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
      note = await this.host.putBack();
    } catch (error) {
      note = `The product's data was not put back before this replay: ${messageOf(error)}.`;
    }
    if (ticket !== this.loads || !this.up) return;
    const first = this.steps[0];
    const opens = first?.beat.action === "goto";
    try {
      const page = await this.driver.load(opens && first ? placeIn(first.beat.value) : START_PLACE, LOAD_LIMIT_MS);
      if (ticket !== this.loads) return;
      this.at = opens ? 0 : -1;
      this.set({ ...this.state, frame: "ready", place: page.place, note });
    } catch (error) {
      if (ticket !== this.loads) return;
      this.set({ ...this.state, frame: "failed", control: false, waiting: false, problem: messageOf(error) });
    }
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
    try {
      const done = await this.driver.perform(step.beat, !shown);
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
      if (aimed) this.rest = centerOf(aimed);
      else if (done.box) this.rest = centerOf(done.box);
      this.set({ ...this.state, place: done.page.place });
    } catch (error) {
      if (ticket !== this.loads) return;
      this.broken = index;
      this.set({ ...this.state, note: `The show's step "${step.beat.text}" could not be done on the real page: ${messageOf(error)}.` });
    } finally {
      if (this.doing === index) this.doing = null;
      this.giveFocusBack(focused);
      this.fadeTyped();
    }
  }

  private giveFocusBack(focused: Element | null): void {
    const frame = this.frame;
    if (!frame || document.activeElement !== frame || focused === frame || this.state.control) return;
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
    if (this.state.waiting && settled && (inStep(this.seen()) || this.broken !== null)) {
      this.set({ ...this.state, waiting: false, control: true });
      return;
    }
    this.set(this.state);
  }

  private readonly onEvent = (event: FrameEvent): void => {
    if (event.kind === "lost") {
      this.dirty = true;
      const place = this.state.place ?? START_PLACE;
      const ticket = ++this.loads;
      void this.driver.load(place, LOAD_LIMIT_MS).then(
        (page) => {
          if (ticket === this.loads) this.set({ ...this.state, place: page.place, note: "The page went to an address outside the product, so it was brought back." });
        },
        (error: unknown) => {
          if (ticket === this.loads) this.set({ ...this.state, frame: "failed", control: false, waiting: false, problem: messageOf(error) });
        },
      );
      return;
    }
    if (event.kind === "typed" && (this.doing !== null || this.copying)) {
      if (event.key === "Backspace") this.typing = [...this.typing].slice(0, -1).join("");
      else if ([...event.key].length === 1) this.typing += event.key;
      this.set(this.state);
      return;
    }
    if (event.kind === "viewer" && event.input !== "wheel") {
      if (!this.state.control && shownLive(this.state, "show")) {
        this.dirty = true;
        this.set({ ...this.state, control: true });
        this.host.leave();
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
    const state = { ...next, inStep: next.frame === "ready" && inStep(this.seen()), broken: this.broken !== null, typed: this.typing === "" ? null : typedTail(this.typing), aim: this.aim, rest: this.rest, copy: this.copy };
    const before = this.state;
    if (
      state.frame === before.frame &&
      state.control === before.control &&
      state.problem === before.problem &&
      state.place === before.place &&
      state.inStep === before.inStep &&
      state.waiting === before.waiting &&
      state.note === before.note &&
      state.broken === before.broken &&
      state.typed === before.typed &&
      state.aim === before.aim &&
      state.rest === before.rest &&
      state.copy === before.copy
    ) {
      return;
    }
    this.state = state;
    for (const listener of [...this.listeners]) listener();
  }
}
