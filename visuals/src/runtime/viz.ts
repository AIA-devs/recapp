import type { CalloutFrame, Motion, TitleFrame } from "../core/frame.js";
import type { Program, ProgramScene, StepInfo } from "../core/program.js";
import { programFrom, programOf } from "../scenes.js";
import type { Deck, Scene } from "../core/validate.js";
import type { Measure, Obstacles, Rect, SceneView, TemplateFrame, ViewAt } from "../core/template.js";
import { actionProgress, leaveEnd, schedule, type StepTimeline } from "../core/timeline.js";
import { canvasMeasure, drawnMeasure, widthStore, type DrawnMeasure } from "../render/measure.js";
import { make, round, setAttr, setOpacity, translate, SVG_NS } from "../render/svg.js";
import { themeCss } from "../render/theme.js";
import { TEMPLATES } from "../templates/index.js";
import { CAMERA, fitView, interpolateView, toScreen, viewTransform, type CameraView, type Viewport } from "./camera.js";
import { Hud, type Placement, type PlacedNote } from "./hud.js";
import { pinPlacements, type PinnedNote } from "./pins.js";
import { HUD, titleInset } from "../render/hud-layout.js";
import type { Resolved, SelectedElement, SelectionPayload } from "../core/selection.js";
import type { Place } from "../core/place.js";
import { SIGN_CSS } from "../render/signs.js";
import { Input } from "./input.js";
import { Viewer, type PointOptions } from "./viewer.js";

export type Theme = "light" | "dark" | "auto";
export type MotionSetting = "full" | "reduced" | "auto";

export interface VizOptions {
  theme?: Theme;
  step?: number;
  interactive?: boolean;
  motion?: MotionSetting;
}

export interface StepEvent {
  index: number;
  sceneId: string | null;
  step: number;
}

export interface VizEvents {
  step: StepEvent;
  error: Error;
  select: SelectionPayload | null;
  place: Place | null;
  interact: { kind: "select" | "pan" | "zoom" | "open" };
}

export type StepResult = { completed: boolean };

export interface Viz {
  readonly ready: Promise<void>;
  readonly steps: readonly StepInfo[];
  readonly step: number;
  readonly paused: boolean;
  setStep(n: number, options?: { animate?: boolean }): Promise<StepResult>;
  next(): Promise<StepResult>;
  prev(): Promise<StepResult>;
  seek(n: number, ms: number): void;
  pause(): void;
  resume(): void;
  setRate(rate: number): void;
  retime(n: number, times: Readonly<Record<string, number | null>>): void;
  setTheme(theme: Theme): void;
  setMotion(motion: MotionSetting): void;
  select(ids: readonly string[]): Resolved;
  clearSelection(): void;
  getSelection(): SelectionPayload | null;
  getPlace(): Place | null;
  open(id: string | null): Resolved;
  point(ids: readonly string[], options?: PointOptions): Resolved;
  clearPoint(): void;
  fit(ids?: readonly string[]): Resolved;
  on<E extends keyof VizEvents>(event: E, handler: (payload: VizEvents[E]) => void): () => void;
  destroy(): void;
}

export interface MediaWatch {
  matches(): boolean;
  subscribe(listener: () => void): () => void;
}

export interface Host {
  now(): number;
  requestFrame(callback: (time: number) => void): number;
  cancelFrame(handle: number): void;
  measure: Measure;
  observeSize(element: HTMLElement, listener: (width: number, height: number) => void): () => void;
  media(query: string): MediaWatch | null;
}

export function browserHost(doc: Document): Host {
  const win = doc.defaultView;
  return {
    now: () => (win?.performance ? win.performance.now() : Date.now()),
    requestFrame: (callback) => (win ? win.requestAnimationFrame(callback) : (setTimeout(() => callback(Date.now()), 16) as unknown as number)),
    cancelFrame: (handle) => {
      if (win) win.cancelAnimationFrame(handle);
      else clearTimeout(handle);
    },
    measure: canvasMeasure(doc),
    observeSize: (element, listener) => {
      const read = () => {
        const rect = element.getBoundingClientRect();
        listener(rect.width, rect.height);
      };
      const Observer = win?.ResizeObserver;
      if (Observer) {
        const observer = new Observer((entries) => {
          const entry = entries[entries.length - 1];
          if (entry) listener(entry.contentRect.width, entry.contentRect.height);
        });
        observer.observe(element);
        read();
        return () => observer.disconnect();
      }
      read();
      win?.addEventListener("resize", read);
      return () => win?.removeEventListener("resize", read);
    },
    media: (query) => {
      const list = win?.matchMedia?.(query);
      if (!list) return null;
      return {
        matches: () => list.matches,
        subscribe: (listener) => {
          list.addEventListener("change", listener);
          return () => list.removeEventListener("change", listener);
        },
      };
    },
  };
}

const THEMES: readonly Theme[] = ["light", "dark", "auto"];
const MOTIONS: readonly MotionSetting[] = ["full", "reduced", "auto"];
const EVENTS = ["step", "error", "select", "place", "interact"] as const;
const EMPTY = schedule([]);
let instances = 0;

interface Pending {
  resolve: (result: StepResult) => void;
  kind: "run" | "draw";
}

interface Placed {
  view: SceneView;
  scene: ProgramScene;
  snapshot: SVGGElement | null;
}

const DEFAULT_ASPECT = 16 / 9;

interface Note {
  frame: CalloutFrame;
  placed: Placed;
  at: ViewAt;
  camera: CameraView;
  target: CameraView;
  viewport: Viewport;
}

class VizImpl implements Viz {
  readonly ready: Promise<void>;
  private resolveReady: (() => void) | null = null;
  private readonly program: Program;
  private readonly root: HTMLDivElement;
  private readonly svg: SVGSVGElement;
  private readonly measure: DrawnMeasure;
  private readonly stage: SVGGElement;
  private readonly hud: Hud;
  private layerTransform = "";
  private readonly views = new Map<number, Placed>();
  private readonly prefix: string;
  private readonly listeners = new Map<string, Set<(payload: never) => void>>();
  private readonly retimings = new Map<number, Map<string, number>>();
  private readonly cleanups: (() => void)[] = [];
  private readonly placements = new Map<string, Map<string, Placement>>();
  private readonly titleInsets = new Map<number, number>();
  private current: number;
  private t = 0;
  private running = true;
  private rate = 1;
  private runWithin: number | null = null;
  private timeline: StepTimeline = EMPTY;
  private activeRetiming = new Map<string, number>();
  private pending: Pending | null = null;
  private width = 0;
  private height = 0;
  private frameHandle = 0;
  private lastTime: number | null = null;
  private destroyed = false;
  private themeSetting: Theme;
  private motionSetting: MotionSetting;
  private motion: Motion = "full";
  private stepsCache: StepInfo[] | null = null;
  private drawn = false;
  private themeWatch: MediaWatch | null;
  private motionWatch: MediaWatch | null;
  private readonly viewer: Viewer;
  private readonly input: Input | null;

  constructor(
    private readonly host: Host,
    container: HTMLElement,
    input: unknown,
    options: VizOptions,
    program?: Program,
  ) {
    this.program = program ?? programFrom(input);
    const step = options.step ?? 0;
    if (!Number.isInteger(step) || step < -1 || step >= this.program.length) {
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(step)}.`);
    }
    this.themeSetting = checkTheme(options.theme ?? "auto");
    this.motionSetting = checkMotion(options.motion ?? "auto");
    this.current = step;
    this.ready = new Promise((resolve) => {
      this.resolveReady = resolve;
    });
    const doc = container.ownerDocument;
    this.prefix = `rv${String(++instances)}`;
    this.root = doc.createElement("div");
    this.root.className = "rv-root";
    const style = doc.createElement("style");
    style.textContent = [themeCss(this.prefix), SIGN_CSS, ...[...TEMPLATES.values()].map((template) => template.css)].join("\n");
    this.root.appendChild(style);
    this.svg = doc.createElementNS(SVG_NS, "svg");
    this.svg.setAttribute("class", "rv-svg");
    this.svg.setAttribute("role", "img");
    this.svg.setAttribute("aria-label", this.program.title);
    this.root.appendChild(this.svg);
    this.measure = drawnMeasure(doc, host.measure, widthStore(doc, container));
    this.root.appendChild(this.measure.element);
    this.stage = make(doc, "g", { class: "rv-stage" }, this.svg);
    this.hud = new Hud(doc, this.svg, this.measure, this.prefix);
    const signs = make(doc, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(signs, this.hud.root.firstChild);
    const tips = make(doc, "g", { class: "rv-viewer-hud" }, this.hud.root);
    const interactive = options.interactive ?? true;
    this.viewer = new Viewer(
      this.program,
      () => this.current,
      () => host.now(),
      () => this.motion,
      {
        placeNote: (text, anchor, view, at, camera, viewport, size) => this.placeNote(text, anchor, view, at, camera, viewport, size),
        emitSelect: (payload) => this.emit("select", payload),
        emitPlace: (place) => this.emit("place", place),
        emitInteract: (kind) => this.emit("interact", { kind }),
        emitError: (error) => this.emit("error", error),
        invalidate: () => this.invalidate(),
      },
      interactive,
      doc,
      signs,
      tips,
      this.measure,
      this.prefix,
    );
    this.input = interactive ? new Input(this.root, this.viewer, () => host.now()) : null;
    this.themeWatch = host.media("(prefers-color-scheme: dark)");
    this.motionWatch = host.media("(prefers-reduced-motion: reduce)");
    if (this.themeWatch) this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme()));
    if (this.motionWatch) this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion()));
    this.applyTheme();
    this.motion = this.resolveMotion();
    this.root.setAttribute("data-motion", this.motion);
    container.appendChild(this.root);
    this.cleanups.push(host.observeSize(container, (w, h) => this.resize(w, h)));
    for (const scene of this.program.scenes) this.createView(scene);
    this.enterStep(step, false);
  }

  private aspect(): number {
    return this.width > 0 && this.height > 0 ? this.width / this.height : DEFAULT_ASPECT;
  }

  private createView(scene: ProgramScene): void {
    const doc = this.root.ownerDocument;
    const old = this.views.get(scene.index);
    const view = scene.engine.createView({ document: doc, measure: this.measure, idPrefix: `${this.prefix}s${String(scene.index)}`, aspect: this.aspect() });
    setAttr(view.element, "visibility", "hidden");
    if (old) {
      old.view.element.replaceWith(view.element);
      old.view.destroy();
    } else this.stage.appendChild(view.element);
    this.views.set(scene.index, { view, scene, snapshot: null });
    this.placements.clear();
  }

  private guard(): void {
    if (this.destroyed) throw new Error("This visual was destroyed.");
  }

  get step(): number {
    return this.current;
  }

  get paused(): boolean {
    return !this.running;
  }

  get steps(): readonly StepInfo[] {
    if (!this.stepsCache) this.stepsCache = this.program.flat.map((entry) => this.program.stepInfo(entry.index, this.retimings.get(entry.index)));
    return this.stepsCache;
  }

  private resolveMotion(): Motion {
    if (this.motionSetting === "auto") return this.motionWatch?.matches() ? "reduced" : "full";
    return this.motionSetting;
  }

  private applyTheme(): void {
    const theme = this.themeSetting === "auto" ? (this.themeWatch?.matches() ? "dark" : "light") : this.themeSetting;
    this.root.setAttribute("data-theme", theme);
    this.invalidate();
  }

  private applyMotion(): void {
    const motion = this.resolveMotion();
    if (motion === this.motion) return;
    this.motion = motion;
    this.root.setAttribute("data-motion", motion);
    if (this.current >= 0) {
      const oldEnd = this.timeline.runEnd;
      this.timeline = this.program.timeline(this.current, this.activeRetiming, motion);
      if (this.t >= oldEnd) this.t = this.timeline.runEnd + (this.t - oldEnd);
    }
    this.invalidate();
  }

  private enterStep(n: number, animate: boolean): void {
    this.runWithin = null;
    this.current = n;
    this.activeRetiming = new Map(this.retimings.get(n) ?? []);
    this.timeline = n >= 0 ? this.program.timeline(n, this.activeRetiming, this.motion) : EMPTY;
    this.t = animate ? 0 : this.timeline.runEnd;
    this.lastTime = null;
  }

  private refreshRetiming(): void {
    const next = this.retimings.get(this.current) ?? new Map<string, number>();
    const same = next.size === this.activeRetiming.size && [...next].every(([id, start]) => this.activeRetiming.get(id) === start);
    if (same || this.current < 0) return;
    this.activeRetiming = new Map(next);
    this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion);
  }

  private emit<E extends keyof VizEvents>(event: E, payload: VizEvents[E]): void {
    const handlers = this.listeners.get(event);
    if (!handlers || handlers.size === 0) {
      if (event === "error") console.error(payload);
      return;
    }
    for (const handler of [...handlers]) {
      try {
        (handler as (value: VizEvents[E]) => void)(payload);
      } catch (error) {
        if (event !== "error") this.emit("error", error instanceof Error ? error : new Error(String(error)));
        else console.error(error);
      }
    }
  }

  private settle(completed: boolean): void {
    const pending = this.pending;
    this.pending = null;
    pending?.resolve({ completed });
  }

  private checkStep(n: number): void {
    if (typeof n !== "number" || !Number.isInteger(n) || n < -1 || n >= this.program.length) {
      throw new RangeError(`Step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(n)}.`);
    }
  }

  private emitStep(n: number): void {
    const scene = this.program.sceneOf(n);
    this.emit("step", { index: n, sceneId: scene.scene.id ?? null, step: n >= 0 ? this.program.at(n).step : -1 });
  }

  setStep(n: number, options: { animate?: boolean } = {}): Promise<StepResult> {
    this.guard();
    this.checkStep(n);
    if (n === this.current) {
      this.viewer.returnToStep();
      return Promise.resolve({ completed: true });
    }
    const animate = n >= 0 && (options.animate ?? n === this.current + 1);
    const sceneChanged = this.sceneChanges(n);
    this.settle(false);
    this.viewer.discard();
    this.enterStep(n, animate);
    this.running = true;
    const promise = new Promise<StepResult>((resolve) => {
      this.pending = { resolve, kind: animate ? "run" : "draw" };
    });
    if (!this.hasSize()) this.settle(true);
    this.invalidate();
    this.emitStep(n);
    this.viewer.afterStep(sceneChanged);
    return promise;
  }

  private sceneChanges(n: number): boolean {
    return this.program.sceneOf(n).index !== this.program.sceneOf(this.current).index;
  }

  next(): Promise<StepResult> {
    this.guard();
    if (this.current + 1 >= this.program.length) return Promise.resolve({ completed: true });
    return this.setStep(this.current + 1);
  }

  prev(): Promise<StepResult> {
    this.guard();
    if (this.current <= -1) return Promise.resolve({ completed: true });
    return this.setStep(this.current - 1, { animate: false });
  }

  seek(n: number, ms: number): void {
    this.guard();
    this.checkStep(n);
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(ms)}.`);
    const changed = n !== this.current;
    const sceneChanged = changed && this.sceneChanges(n);
    this.runWithin = null;
    this.settle(false);
    if (changed) this.viewer.discard();
    if (changed) this.enterStep(n, true);
    else this.refreshRetiming();
    this.t = n >= 0 ? ms : 0;
    this.running = false;
    this.lastTime = null;
    if (changed) this.emitStep(n);
    if (changed) this.viewer.afterStep(sceneChanged);
    this.drawNow();
  }

  pause(): void {
    this.guard();
    this.running = false;
    this.lastTime = null;
    if (this.layerTransform) this.drawNow();
  }

  resume(): void {
    this.guard();
    this.running = true;
    this.lastTime = null;
    this.invalidate();
  }

  setRate(rate: number): void {
    this.guard();
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0.1 || rate > 10) throw new RangeError(`The rate must be a finite number from 0.1 to 10; got ${String(rate)}.`);
    this.rate = rate;
  }

  retime(n: number, times: Readonly<Record<string, number | null>>): void {
    this.guard();
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n >= this.program.length) throw new RangeError(`Step must be an integer from 0 to ${String(this.program.length - 1)}; got ${String(n)}.`);
    if (typeof times !== "object" || times === null) throw new RangeError("Times must be an object that maps action ids to starts.");
    const known = new Set(this.program.timeline(n).actions.map((action) => action.id));
    for (const [id, start] of Object.entries(times)) {
      if (!known.has(id)) throw new RangeError(`Step ${String(n)} has no action ${JSON.stringify(id)}.`);
      if (start !== null && (typeof start !== "number" || !Number.isFinite(start) || start < 0)) throw new RangeError(`The start of ${JSON.stringify(id)} must be a finite number of at least 0, or null; got ${String(start)}.`);
    }
    const map = new Map(this.retimings.get(n) ?? []);
    for (const [id, start] of Object.entries(times)) {
      if (start === null) map.delete(id);
      else map.set(id, start);
    }
    if (map.size === 0) this.retimings.delete(n);
    else this.retimings.set(n, map);
    this.stepsCache = null;
  }

  setTheme(theme: Theme): void {
    this.guard();
    this.themeSetting = checkTheme(theme);
    this.applyTheme();
  }

  setMotion(motion: MotionSetting): void {
    this.guard();
    this.motionSetting = checkMotion(motion);
    this.applyMotion();
  }

  select(ids: readonly string[]): Resolved {
    this.guard();
    return this.viewer.select(checkIds(ids));
  }

  clearSelection(): void {
    this.guard();
    this.viewer.select([]);
  }

  getSelection(): SelectionPayload | null {
    this.guard();
    return this.viewer.payload();
  }

  getPlace(): Place | null {
    this.guard();
    return this.viewer.openPlace();
  }

  open(id: string | null): Resolved {
    this.guard();
    return this.viewer.openFromCode(id);
  }

  point(ids: readonly string[], options: PointOptions = {}): Resolved {
    this.guard();
    if (typeof options !== "object" || options === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point(checkIds(ids), options);
  }

  clearPoint(): void {
    this.guard();
    this.viewer.clearPoint();
  }

  fit(ids?: readonly string[]): Resolved {
    this.guard();
    return this.viewer.fit(ids === undefined ? undefined : checkIds(ids));
  }

  setSelectHandler(handler: ((element: SelectedElement) => void) | null): void {
    this.viewer.onSelect = handler;
  }

  on<E extends keyof VizEvents>(event: E, handler: (payload: VizEvents[E]) => void): () => void {
    this.guard();
    if (!(EVENTS as readonly string[]).includes(event)) throw new RangeError(`Unknown event ${JSON.stringify(event)}. Events: ${EVENTS.join(", ")}.`);
    if (typeof handler !== "function") throw new TypeError("The handler must be a function.");
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as (payload: never) => void);
    return () => {
      set.delete(handler as (payload: never) => void);
    };
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.frameHandle) this.host.cancelFrame(this.frameHandle);
    this.frameHandle = 0;
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.input?.destroy();
    this.viewer.destroy();
    for (const placed of this.views.values()) placed.view.destroy();
    this.views.clear();
    this.root.remove();
    this.settle(false);
    this.listeners.clear();
    this.resolveReady?.();
    this.resolveReady = null;
  }

  private hasSize(): boolean {
    return this.width > 0 && this.height > 0;
  }

  private resize(width: number, height: number): void {
    if (this.destroyed) return;
    const had = this.hasSize();
    const w = Math.max(0, width);
    const h = Math.max(0, height);
    if (had && w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`);
    this.placements.clear();
    this.titleInsets.clear();
    if (had && !this.hasSize()) this.settle(true);
    if (this.hasSize()) {
      let relaid = false;
      for (const placed of [...this.views.values()]) {
        if (placed.view.fits(this.aspect())) continue;
        this.createView(placed.scene);
        relaid = true;
      }
      if (relaid) this.viewer.relayout();
    }
    if (!had && this.hasSize() && this.running && this.t < this.timeline.runEnd) this.t = this.timeline.runEnd;
    this.invalidate();
  }

  private invalidate(): void {
    if (this.destroyed || this.frameHandle || !this.hasSize()) return;
    this.frameHandle = this.host.requestFrame((time) => this.tick(time));
  }

  private tick(time: number): void {
    this.frameHandle = 0;
    if (this.destroyed) return;
    if (this.running && this.lastTime !== null) this.advance(Math.max(0, time - this.lastTime));
    this.lastTime = this.running ? time : null;
    const loops = this.drawNow();
    const pending = this.pending;
    if (pending && (pending.kind === "draw" || this.t >= this.timeline.runEnd)) this.settle(true);
    // The clock runs until the run is over and what leaves from step N−1 has left, then stops unless
    // something loops, so the picture on the clock is the picture of seek(n, t) at every t.
    const moving = (this.running && (this.t < Math.max(this.timeline.runEnd, leaveEnd(this.motion)) || loops)) || this.viewer.busy();
    if (moving) this.invalidate();
  }

  private advance(wall: number): void {
    let dt = wall;
    const end = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < end) {
      const fast = Math.max(this.rate, end / this.runWithin);
      const toEnd = (end - this.t) / fast;
      if (dt <= toEnd) {
        this.t += dt * fast;
        return;
      }
      this.t = end;
      dt -= toEnd;
    }
    this.t += dt * this.rate;
  }

  clock(): number {
    return this.t;
  }

  goTo(n: number, animate: boolean, within: number | null): void {
    const before = this.current;
    void this.setStep(n, { animate });
    if (this.current === n && n !== before && within !== null) this.runWithin = within;
  }

  private viewport(scene: ProgramScene): Viewport {
    let top = this.titleInsets.get(scene.index);
    if (top === undefined) {
      top = titleInset(scene.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), this.width, this.measure);
      if (scene.scene.illustrative === true) top = Math.max(top, HUD.titleY + 19 + HUD.titleGap - CAMERA.pad / 2);
      this.titleInsets.set(scene.index, Math.max(0, top));
    }
    return { width: this.width, height: this.height, top: this.titleInsets.get(scene.index) ?? 0, pad: CAMERA.pad };
  }

  private drawNow(): boolean {
    if (!this.hasSize() || this.destroyed) return false;
    try {
      const loops = this.render();
      if (!this.drawn) {
        this.drawn = true;
        this.resolveReady?.();
        this.resolveReady = null;
      }
      return loops;
    } catch (error) {
      this.emit("error", error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }

  private render(): boolean {
    const n = this.current;
    const scene = this.program.sceneOf(n);
    const placed = this.views.get(scene.index);
    if (!placed) return false;
    const local = n >= 0 ? this.program.at(n).step : -1;
    const frame = this.viewer.frame(scene, local, this.t, this.timeline, this.motion);
    const viewport = this.viewport(scene);
    const camera = this.cameraFor(placed.view, frame, local, viewport);
    const at: ViewAt = { step: local, frame };
    const shown = this.viewer.camera(camera.view, placed.view, at, viewport);
    const steering = this.viewer.steering();
    const fade = steering ? 1 : frame.common.camera.fade;
    const sceneAction = this.timeline.byId.get("scene");
    const crossing = n > 0 && sceneAction !== undefined && this.t < sceneAction.start + sceneAction.duration;
    const sceneP = crossing ? actionProgress(sceneAction, this.t) : 1;
    const titles: TitleFrame[] = [...frame.common.titles];
    const notes: Note[] = [];
    const before = crossing ? this.program.sceneOf(n - 1) : null;
    for (const [index, entry] of this.views) {
      if (index !== scene.index && index !== before?.index) setAttr(entry.view.element, "visibility", "hidden");
    }
    if (before && before.index !== scene.index) {
      const beforePlaced = this.views.get(before.index);
      if (beforePlaced) {
        const oldStep = this.program.at(n - 1).step;
        const old = before.engine.leaving(oldStep, this.t, this.motion);
        const oldViewport = this.viewport(before);
        const oldCamera = fitView(beforePlaced.view.bounds(old.common.camera.to, { step: oldStep, frame: old }), oldViewport);
        this.place(beforePlaced, oldCamera, 1, oldViewport);
        setAttr(beforePlaced.view.element, "visibility", null);
        setOpacity(beforePlaced.view.element, 1 - sceneP);
        beforePlaced.view.draw(old, { zoom: oldCamera.zoom, fromZoom: oldCamera.zoom, toZoom: oldCamera.zoom, p: 1 });
        titles.push(...old.common.titles.map((title) => ({ ...title, opacity: title.opacity * (1 - sceneP) })));
        for (const note of old.common.callouts) notes.push({ frame: { ...note, opacity: note.opacity * (1 - sceneP) }, placed: beforePlaced, at: { step: oldStep, frame: old }, camera: oldCamera, target: oldCamera, viewport: oldViewport });
      }
    }
    const p = frame.common.camera.p;
    const composited = !steering && this.running && !crossing && frame.common.camera.fade >= 1 && p > 0 && p < 1;
    const drawn = steering ? shown : composited ? camera.from : camera.view;
    this.place(placed, drawn, fade, viewport);
    this.composite(composited ? { from: camera.from, view: camera.view, viewport } : null);
    setAttr(placed.view.element, "visibility", null);
    setOpacity(placed.view.element, sceneP);
    placed.view.draw(frame, steering ? { zoom: shown.zoom, fromZoom: shown.zoom, toZoom: shown.zoom, p: 1 } : { zoom: drawn.zoom, fromZoom: camera.from.zoom, toZoom: camera.to.zoom, p });
    this.crossFade(placed, camera.from, fade, viewport);
    this.hud.drawTitles(titles, this.width);
    this.hud.drawExample(scene.scene.illustrative === true, this.width);
    for (const note of frame.common.callouts) {
      const target = note.step === local ? camera.to : camera.from;
      notes.push({ frame: note, placed, at, camera: shown, target, viewport });
    }
    this.drawNotes(notes);
    this.viewer.draw(placed.view, at, shown, viewport, !steering ? p >= 1 : !this.viewer.busy());
    return frame.loops === true;
  }

  private cameraFor(view: SceneView, frame: TemplateFrame, local: number, viewport: Viewport): { view: CameraView; from: CameraView; to: CameraView } {
    const c = frame.common.camera;
    const from = fitView(view.bounds(c.from, { step: local - 1, frame }), viewport);
    const to = fitView(view.bounds(c.to, { step: local, frame }), viewport);
    return { view: interpolateView(from, to, c.p, viewport), from, to };
  }

  private place(placed: Placed, camera: CameraView, fade: number, viewport: Viewport): void {
    const t = viewTransform(camera, viewport);
    setAttr(placed.view.world, "transform", translate(t.x, t.y, t.scale));
    setOpacity(placed.view.world, Math.min(1, Math.max(0, fade)));
    if (fade >= 1 && placed.snapshot) {
      placed.snapshot.remove();
      placed.snapshot = null;
    }
  }

  // While the camera moves in playback, the scene stays drawn at the camera the move starts from and the
  // svg is moved as a whole by a CSS transform on its own compositing layer, so the browser only composites
  // the move instead of painting the picture again in every frame. The HUD inside the svg gets the inverse
  // transform, so titles and callouts stay where they are on screen. When the move ends, or the visual is
  // paused or sought, the scene is drawn at the real camera and the layer is dropped, so the picture is
  // rasterised sharp again.
  private composite(move: { from: CameraView; view: CameraView; viewport: Viewport } | null): void {
    let transform = "";
    let inverse: string | null = null;
    if (move) {
      const f = viewTransform(move.from, move.viewport);
      const c = viewTransform(move.view, move.viewport);
      const r = c.scale / f.scale;
      const dx = c.x - r * f.x;
      const dy = c.y - r * f.y;
      transform = `translate(${round(dx)}px, ${round(dy)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`;
      inverse = translate(-dx / r, -dy / r, 1 / r);
    }
    setAttr(this.hud.root, "transform", inverse);
    if (transform === this.layerTransform) return;
    this.layerTransform = transform;
    if (transform) {
      this.svg.style.transform = transform;
      this.svg.style.willChange = "transform";
    } else {
      this.svg.style.removeProperty("transform");
      this.svg.style.removeProperty("will-change");
      if (this.svg.style.length === 0) this.svg.removeAttribute("style");
    }
  }

  private crossFade(placed: Placed, from: CameraView, fade: number, viewport: Viewport): void {
    if (fade >= 1) return;
    const copy = placed.view.content.cloneNode(true) as SVGGElement;
    const f = viewTransform(from, viewport);
    const holder = make(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: translate(f.x, f.y, f.scale) });
    setOpacity(holder, 1 - fade);
    holder.appendChild(copy);
    if (placed.snapshot) placed.snapshot.replaceWith(holder);
    else placed.view.element.insertBefore(holder, placed.view.world);
    placed.snapshot = holder;
  }

  private placementsFor(placed: Placed, step: number, stepTarget: CameraView, viewport: Viewport, inView?: CalloutFrame["view"]): Map<string, Placement> {
    const key = `${String(placed.scene.index)}|${String(step)}|${String(this.width)}x${String(this.height)}|${inView?.key ?? ""}`;
    const known = this.placements.get(key);
    if (known) return known;
    const out = new Map<string, Placement>();
    this.placements.set(key, out);
    const definition = step >= 0 ? (placed.scene.scene.steps[step] as { callout?: { at: string; text: string }[]; focus?: string[] } | undefined) : undefined;
    const callouts = definition?.callout ?? [];
    if (callouts.length === 0) return out;
    const view = placed.view;
    const at: ViewAt = { step, frame: (inView?.frame ?? null) as ViewAt["frame"] };
    const target = inView ? fitView(view.bounds({ kind: "all" }, at), viewport) : stepTarget;
    const screenRect = (r: Rect): Rect => {
      const a = toScreen(target, viewport, r.x, r.y);
      return { x: a.x, y: a.y, width: r.width * target.zoom, height: r.height * target.zoom };
    };
    const raw = view.obstacles(step, at);
    const obstacles: Obstacles = {
      rects: raw.rects.map(screenRect),
      lines: raw.lines.map((line) => line.map((p) => toScreen(target, viewport, p.x, p.y))),
    };
    if ((this.titleInsets.get(placed.scene.index) ?? 0) > 0) obstacles.rects.push({ x: 0, y: 0, width: Math.min(this.width, HUD.titleMax + 40), height: HUD.titleY + 44 });
    const bounds = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    const taken: PlacedNote[] = [];
    const focused = (definition?.focus ?? []).flatMap((id) => {
      const rect = view.anchor(id, at);
      return rect ? [screenRect(rect)] : [];
    });
    const note = (anchor: Rect, placement: Placement): PlacedNote => ({ bubble: { x: anchor.x + anchor.width / 2 + placement.dx, y: anchor.y + anchor.height / 2 + placement.dy, width: placement.width, height: placement.height }, leader: this.hud.leader(anchor, placement) });
    const pins = pinPlacements(
      this.hud,
      callouts.map((callout): PinnedNote | null => {
        const anchor = this.noteAnchor(view, callout.at, at, target.zoom);
        const pin = anchor ? view.calloutPin?.(callout.at, at) : null;
        if (!anchor || !pin) return null;
        const corner = toScreen(target, viewport, pin.x, pin.y);
        return { text: callout.text, anchor: screenRect(anchor), pin: { x: corner.x, y: corner.y, width: pin.width * target.zoom, stack: pin.stack, rows: pin.rows * target.zoom, ...(pin.within ? { within: { top: toScreen(target, viewport, 0, pin.within.top).y, bottom: toScreen(target, viewport, 0, pin.within.bottom).y } } : {}) } };
      }),
      bounds,
    );
    callouts.forEach((callout, i) => {
      const anchor = this.noteAnchor(view, callout.at, at, target.zoom);
      const pinned = pins.get(i);
      if (!anchor || !pinned) return;
      taken.push(note(screenRect(anchor), pinned));
      out.set(`callout:${String(step)}:${String(i)}`, pinned);
    });
    callouts.forEach((callout, i) => {
      const anchor = this.noteAnchor(view, callout.at, at, target.zoom);
      if (!anchor || pins.has(i)) return;
      const screenAnchor = screenRect(anchor);
      const placement = this.hud.place(callout.text, screenAnchor, obstacles, taken, bounds, focused, undefined, view.calloutSide?.(callout.at) ?? null);
      taken.push(note(screenAnchor, placement));
      out.set(`callout:${String(step)}:${String(i)}`, placement);
    });
    return out;
  }

  private noteAnchor(view: SceneView, id: string, at: ViewAt, zoom: number): Rect | undefined {
    const rect = view.anchor(id, at);
    const room = (view.calloutRoom?.(id) ?? 0) / zoom;
    return rect && room > 0 ? { x: rect.x - room, y: rect.y - room, width: rect.width + 2 * room, height: rect.height + 2 * room } : rect;
  }

  private screenObstacles(view: SceneView, at: ViewAt, camera: CameraView, viewport: Viewport, scene: number): Obstacles {
    const raw = view.obstacles(at.step, at);
    const obstacles: Obstacles = {
      rects: raw.rects.map((r) => {
        const a = toScreen(camera, viewport, r.x, r.y);
        return { x: a.x, y: a.y, width: r.width * camera.zoom, height: r.height * camera.zoom };
      }),
      lines: raw.lines.map((line) => line.map((p) => toScreen(camera, viewport, p.x, p.y))),
    };
    if ((this.titleInsets.get(scene) ?? 0) > 0) obstacles.rects.push({ x: 0, y: 0, width: Math.min(this.width, HUD.titleMax + 40), height: HUD.titleY + 44 });
    return obstacles;
  }

  private placeNote(text: string, anchor: Rect, view: SceneView, at: ViewAt, camera: CameraView, viewport: Viewport, size?: { width: number; height: number }): Placement {
    const scene = this.program.sceneOf(this.current).index;
    const bounds = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(text, anchor, this.screenObstacles(view, at, camera, viewport, scene), [], bounds, [], size);
  }

  private drawNotes(notes: Note[]): void {
    const keep = new Set<string>();
    for (const note of notes) {
      const placement = this.placementsFor(note.placed, note.frame.step, note.target, note.viewport, note.frame.view).get(note.frame.key);
      const at: ViewAt = note.frame.view ? { step: note.at.step, frame: note.frame.view.frame as ViewAt["frame"] } : note.at;
      const anchor = this.noteAnchor(note.placed.view, note.frame.at, at, note.camera.zoom);
      if (!placement || !anchor) continue;
      const a = toScreen(note.camera, note.viewport, anchor.x, anchor.y);
      const edge = note.placed.view.calloutClip?.(note.frame.at, at) ?? null;
      this.hud.drawNote(note.frame, { x: a.x, y: a.y, width: anchor.width * note.camera.zoom, height: anchor.height * note.camera.zoom }, placement, edge === null ? null : toScreen(note.camera, note.viewport, 0, edge).y);
      keep.add(note.frame.key);
    }
    this.hud.retainNotes(keep);
  }
}

function checkIds(ids: unknown): readonly string[] {
  if (!Array.isArray(ids)) throw new TypeError("Give the ids as an array of strings.");
  return ids as readonly string[];
}

function checkTheme(theme: unknown): Theme {
  if (!(THEMES as readonly unknown[]).includes(theme)) throw new RangeError(`Unknown theme ${JSON.stringify(theme)}. Use "light", "dark" or "auto".`);
  return theme as Theme;
}

function checkMotion(motion: unknown): MotionSetting {
  if (!(MOTIONS as readonly unknown[]).includes(motion)) throw new RangeError(`Unknown motion ${JSON.stringify(motion)}. Use "full", "reduced" or "auto".`);
  return motion as MotionSetting;
}

export function clockOf(viz: Viz): number {
  if (!(viz instanceof VizImpl)) throw new TypeError("clockOf needs a visual made by this library.");
  return viz.clock();
}

export function setSelectHandler(viz: Viz, handler: ((element: SelectedElement) => void) | null): void {
  if (!(viz instanceof VizImpl)) throw new TypeError("onSelect needs a visual made by this library.");
  viz.setSelectHandler(handler);
}

export function goToWithin(viz: Viz, n: number, animate: boolean, within: number | null): void {
  if (!(viz instanceof VizImpl)) throw new TypeError("goTo needs a visual made by this library.");
  viz.goTo(n, animate, within);
}

export function createVizFromValue(host: Host, container: HTMLElement, value: Scene | Deck, options: VizOptions = {}): Viz {
  return new VizImpl(host, container, value, options, programOf(value));
}

/** A visual of a program made elsewhere, for instance with a template of the tests' own (ARCHITECTURE 4.1 row 13). */
export function createVizFromProgram(host: Host, container: HTMLElement, program: Program, options: VizOptions = {}): Viz {
  return new VizImpl(host, container, program.value, options, program);
}

export function createVizWithHost(host: Host, container: HTMLElement, input: unknown, options: VizOptions = {}): Viz {
  return new VizImpl(host, container, input, options);
}

export function createViz(container: HTMLElement, input: unknown, options: VizOptions = {}): Viz {
  if (!container || typeof container !== "object" || !container.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return createVizWithHost(browserHost(container.ownerDocument), container, input, options);
}
