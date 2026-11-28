import type { LiveStatus } from "../../../src/live/status.js";
import { EMBED_OFF, type EmbedState } from "../../../src/live-stage/embed.js";
import { FrameDriver, type FrameEvent } from "./driver";

const LOAD_LIMIT_MS = 10_000;

export interface EmbedHost {
  leave(): void;
  back(): void;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class EmbeddedFrame {
  private state: EmbedState = EMBED_OFF;
  private readonly driver: FrameDriver;
  private frame: HTMLIFrameElement | null = null;
  private readonly listeners = new Set<() => void>();
  private loads = 0;
  private wanted: string | null = null;
  private up = false;
  private readonly stopEvents: () => void;

  constructor(
    origin: string,
    private readonly host: EmbedHost,
  ) {
    this.driver = new FrameDriver(origin);
    this.stopEvents = this.driver.on(this.onEvent);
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
    this.set({ ...this.state, frame: "off", control: false, place: null });
    this.sync();
  };

  get origin(): string {
    return this.driver.origin;
  }

  get ready(): boolean {
    return this.state.frame === "ready";
  }

  update(status: LiveStatus | null, place: string | null): void {
    this.up = status?.state === "ready" || status?.state === "restoring";
    if (place !== null) this.wanted = place;
    this.sync();
  }

  takeControl(): boolean {
    if (this.state.frame !== "ready" || this.state.control) return false;
    this.set({ ...this.state, control: true });
    this.host.leave();
    return true;
  }

  giveBack(): void {
    if (!this.state.control) return;
    this.set({ ...this.state, control: false });
    this.host.back();
  }

  release(): void {
    if (this.state.control) this.set({ ...this.state, control: false });
  }

  destroy(): void {
    this.loads++;
    this.stopEvents();
    this.driver.destroy();
    this.listeners.clear();
    this.frame = null;
  }

  private sync(): void {
    if (!this.frame) return;
    if (!this.up) {
      if (this.state.frame !== "off") {
        this.loads++;
        this.driver.unload();
        this.set({ ...EMBED_OFF });
      }
      return;
    }
    if (this.state.frame === "off" && this.wanted !== null) void this.load(this.wanted);
  }

  private async load(place: string): Promise<void> {
    const ticket = ++this.loads;
    this.set({ ...this.state, frame: "loading", problem: null });
    try {
      const page = await this.driver.load(place, LOAD_LIMIT_MS);
      if (ticket === this.loads) this.set({ ...this.state, frame: "ready", place: page.place, problem: null });
    } catch (error) {
      if (ticket === this.loads) this.set({ ...this.state, frame: "failed", control: false, problem: messageOf(error) });
    }
  }

  private readonly onEvent = (event: FrameEvent): void => {
    if (event.kind === "ready" && this.state.frame === "ready" && event.page.place !== this.state.place) this.set({ ...this.state, place: event.page.place });
  };

  private set(state: EmbedState): void {
    if (state.frame === this.state.frame && state.control === this.state.control && state.problem === this.state.problem && state.place === this.state.place) return;
    this.state = state;
    for (const listener of [...this.listeners]) listener();
  }
}
